/**
 * src/tools/srt-maker-tool.js
 * 기존 srt_maker.html 개선 통합판:
 * - 가사 줄 단위 입력 + SPACE 싱크 찍기 + Backspace 되돌리기(Undo)
 * - 하단 플레이바 위 시작(빨강)/끝(민트) 마커 드래그 미세조정
 * - 파일 저장 없이 즉시 캔버스 자막(store.subtitles)과 실시간 연동
 */
import { store } from '../core/store.js';
import { eventBus } from '../core/event-bus.js';
import { audioEngine } from '../core/audio.js';
import { buildSRT, showToast } from '../core/utils.js';
import { analyzePoemText } from './poem-analyzer.js';

class SrtMakerTool {
  constructor() {
    this.isOpen = false;
    this.records = []; // [{ id, start, end, text }]
    this.currentLineIdx = 0;
    this.draggingInfo = null; // { index, type: 'start'|'end' }
  }

  init() {
    this.workspaceEl = document.getElementById('srtWorkspace');
    this.lyricInput = document.getElementById('srtLyricInput');
    this.outputPreview = document.getElementById('srtOutputPreview');
    this.markersLayer = document.getElementById('srtMarkersLayer');
    this.timelineTrack = document.getElementById('timelineTrack');

    document.getElementById('btnSrtClose')?.addEventListener('click', () => {
      this.close();
      eventBus.emit('srtMaker:requestExit');
    });
    document.getElementById('btnSrtSyncMark')?.addEventListener('click', () => this.markSync());
    document.getElementById('btnSrtUndo')?.addEventListener('click', () => this.undoSync());
    document.getElementById('btnSrtReset')?.addEventListener('click', () => this.reset());
    document.getElementById('btnSrtApply')?.addEventListener('click', () => this.applyToCanvas());
    document.getElementById('btnSrtDownload')?.addEventListener('click', () => this.downloadSrt());
    document.getElementById('btnSrtAnalyze')?.addEventListener('click', () => this.analyzeAndApplyMood());

    // 단축키: 작업실이 열려 있고 textarea 포커스가 아닐 때 SPACE(싱크) / Backspace(Undo)
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.markSync();
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        this.undoSync();
      }
    });

    // 마커 드래그 이벤트
    window.addEventListener('mousemove', (e) => this._onMarkerDrag(e));
    window.addEventListener('mouseup', () => {
      this.draggingInfo = null;
    });

    eventBus.on('subtitles:updated', (state) => {
      if (state.subtitles && state.subtitles.length > 0 && this.records.length === 0) {
        this.records = state.subtitles.map((s) => ({ ...s }));
        this.renderMarkers();
        this.updatePreview();
      }
    });

    eventBus.on('audio:loaded', () => this.renderMarkers());
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    this.isOpen = true;
    if (this.workspaceEl) this.workspaceEl.style.display = 'flex';
    document.getElementById('btnOpenSrtMaker')?.classList.add('active');
    this.renderMarkers();
  }

  close() {
    this.isOpen = false;
    if (this.workspaceEl) this.workspaceEl.style.display = 'none';
    document.getElementById('btnOpenSrtMaker')?.classList.remove('active');
  }

  _getLines() {
    if (!this.lyricInput) return [];
    return this.lyricInput.value
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  }

  markSync() {
    if (!store.getState().audioLoaded) {
      showToast('먼저 MP3 오디오를 불러와주세요.');
      return;
    }

    const lines = this._getLines();
    if (lines.length === 0) {
      showToast('가사를 먼저 입력해주세요.');
      return;
    }

    const now = audioEngine.getCurrentTime();

    // 마지막 줄 종료 시간 찍기
    if (this.currentLineIdx === lines.length) {
      if (this.records.length > 0) {
        this.records[this.records.length - 1].end = Math.max(
          this.records[this.records.length - 1].start + 0.3,
          now
        );
      }
      this.currentLineIdx++;
      audioEngine.pause();
      showToast('모든 가사 싱크가 완료되었습니다! "캔버스에 즉시 적용"을 누르세요.');
    } else if (this.currentLineIdx < lines.length) {
      // 이전 줄 종료 시간 자동 마감
      if (this.currentLineIdx > 0 && this.records[this.currentLineIdx - 1]) {
        this.records[this.currentLineIdx - 1].end = Math.max(
          this.records[this.currentLineIdx - 1].start + 0.2,
          now - 0.01
        );
      }

      this.records.push({
        id: this.currentLineIdx + 1,
        start: now,
        end: now + 2.5,
        text: lines[this.currentLineIdx],
      });
      this.currentLineIdx++;
    }

    this.updatePreview();
    this.renderMarkers();
    this.applyToCanvas(true);
  }

  undoSync() {
    if (this.records.length === 0) return;
    const removed = this.records.pop();
    this.currentLineIdx = Math.max(0, this.records.length);
    audioEngine.seek(Math.max(0, removed.start - 1.5));
    this.updatePreview();
    this.renderMarkers();
    this.applyToCanvas(true);
    showToast(`직전 싱크 취소됨 (${this.currentLineIdx}번 줄부터 다시 찍기)`);
  }

  reset() {
    this.records = [];
    this.currentLineIdx = 0;
    this.updatePreview();
    this.renderMarkers();
    store.setState({ subtitles: [] }, 'subtitles:updated');
    showToast('SRT 싱크가 초기화되었습니다.');
  }

  updatePreview() {
    if (!this.outputPreview) return;
    this.outputPreview.value = buildSRT(this.records);
    this.outputPreview.scrollTop = this.outputPreview.scrollHeight;
  }

  applyToCanvas(silent = false) {
    store.setState({ subtitles: this.records.map((r) => ({ ...r })) }, 'subtitles:updated');
    if (!silent) {
      showToast(`자막 ${this.records.length}개가 캔버스에 즉시 적용되었습니다.`);
    }
  }

  analyzeAndApplyMood() {
    const rawText = this.lyricInput ? this.lyricInput.value : '';
    const result = analyzePoemText(rawText);

    // 자막 오버레이 파라미터 자동 세팅
    store.setModeParam('lyric-overlay', 'fontFamily', result.fontFamily);
    store.setModeParam('lyric-overlay', 'kineticPreset', result.kineticPreset);

    // 추천 비주얼 모드 색상도 함께 세팅
    store.setModeParam(result.recommendedMode, 'accentColor', result.accentColor);
    store.setModeParam(result.recommendedMode, 'primaryColor', result.accentColor);
    store.setModeParam(result.recommendedMode, 'secondaryColor', result.secondaryColor);

    const kwTxt = result.matchedKeywords.length > 0 ? ` [${result.matchedKeywords.slice(0, 3).join(', ')}]` : '';
    showToast(`분석 완료: ${result.mood}${kwTxt} → 스타일 자동 적용!`);
  }

  downloadSrt() {
    if (this.records.length === 0) {
      showToast('저장할 SRT 내용이 없습니다.');
      return;
    }
    const blob = new Blob([buildSRT(this.records)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lyrics_${Date.now()}.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('.SRT 파일이 저장되었습니다.');
  }

  renderMarkers() {
    if (!this.markersLayer) return;
    this.markersLayer.innerHTML = '';
    const dur = audioEngine.getDuration();
    if (!dur || dur <= 0) return;

    this.records.forEach((rec, idx) => {
      const startMarker = document.createElement('div');
      startMarker.className = 'srt-marker';
      startMarker.style.left = `${(rec.start / dur) * 100}%`;
      startMarker.title = `#${idx + 1} 시작 (${rec.text})`;
      startMarker.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.draggingInfo = { index: idx, type: 'start' };
      });
      this.markersLayer.appendChild(startMarker);

      const endMarker = document.createElement('div');
      endMarker.className = 'srt-marker end-marker';
      endMarker.style.left = `${(rec.end / dur) * 100}%`;
      endMarker.title = `#${idx + 1} 종료`;
      endMarker.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.draggingInfo = { index: idx, type: 'end' };
      });
      this.markersLayer.appendChild(endMarker);
    });
  }

  _onMarkerDrag(e) {
    if (!this.draggingInfo || !this.timelineTrack) return;
    const dur = audioEngine.getDuration();
    if (!dur) return;

    const rect = this.timelineTrack.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const timeSec = ratio * dur;
    const { index, type } = this.draggingInfo;
    const rec = this.records[index];
    if (!rec) return;

    if (type === 'start') {
      rec.start = Math.min(rec.end - 0.1, timeSec);
    } else {
      rec.end = Math.max(rec.start + 0.1, timeSec);
    }

    this.updatePreview();
    this.renderMarkers();
    this.applyToCanvas(true);
  }
}

export const srtMakerTool = new SrtMakerTool();
