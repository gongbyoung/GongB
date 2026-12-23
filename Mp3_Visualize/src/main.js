/**
 * src/main.js
 * COSMIC STUDIO — Unified Visualizer 진입점
 * - 모든 코어 모듈, 작업 도구(Sequence/SRT), 에셋 로더를 초기화하고 연결함
 */
import { store } from './core/store.js';
import { audioEngine } from './core/audio.js';
import { stageManager } from './core/stage.js';
import { initUI } from './core/ui.js';
import { exportManager } from './core/export.js';
import { sequenceTool } from './tools/sequence-tool.js';
import { srtMakerTool } from './tools/srt-maker-tool.js';
import { comfyPromptTool } from './tools/comfy-prompt-tool.js';
import { parseSRT, showToast } from './core/utils.js';

document.addEventListener('DOMContentLoaded', () => {
  initUI();
  sequenceTool.init();
  srtMakerTool.init();
  comfyPromptTool.init();
  stageManager.init();
  bindAssetLoaders();
  bindExportButtons();
});

function bindAssetLoaders() {
  const inputAudio = document.getElementById('inputAudio');
  const inputImage = document.getElementById('inputImage');
  const inputSRT = document.getElementById('inputSRT');
  const inputBrush = document.getElementById('inputBrush');
  const inputFont = document.getElementById('inputFont');

  document.getElementById('btnLoadAudio')?.addEventListener('click', () => inputAudio?.click());
  document.getElementById('btnAddImage')?.addEventListener('click', () => inputImage?.click());
  document.getElementById('btnLoadSRT')?.addEventListener('click', () => inputSRT?.click());
  document.getElementById('btnLoadBrush')?.addEventListener('click', () => inputBrush?.click());
  document.getElementById('btnLoadFont')?.addEventListener('click', () => inputFont?.click());

  const loadSrtFiles = async (srtFiles) => {
    const nextMap = { ...(store.getState().srtMap || {}) };
    for (const f of srtFiles) {
      const text = await f.text();
      const subs = parseSRT(text);
      const base = audioEngine.normalizeBaseName(f.name);
      nextMap[base] = subs;
    }
    store.setState({ srtMap: nextMap }, 'playlist:updated');

    const state = store.getState();
    const curName = state.audioName;
    if (curName) {
      const curBase = audioEngine.normalizeBaseName(curName);
      if (nextMap[curBase]) {
        store.setState({ subtitles: nextMap[curBase] }, 'subtitles:updated');
        return { matchedCurrent: true, count: srtFiles.length };
      }
      // 단일 곡만 로드된 상태(<= 1곡)에서 단일 SRT를 수동 선택한 경우에만 현재 곡에 예외 적용
      if (srtFiles.length === 1 && (state.playlist?.length || 0) <= 1) {
        const singleSubs = nextMap[audioEngine.normalizeBaseName(srtFiles[0].name)] || [];
        nextMap[curBase] = singleSubs;
        store.setState({ srtMap: nextMap, subtitles: singleSubs }, 'subtitles:updated');
        return { matchedCurrent: true, count: 1 };
      }
      // 여러 곡 플레이리스트에서는 이름이 맞지 않으면 현재 곡의 기존 자막을 비움 (오매칭 방지)
      store.setState({ subtitles: [] }, 'subtitles:updated');
    }
    return { matchedCurrent: false, count: srtFiles.length };
  };

  inputAudio?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const srtFiles = files.filter((f) => /\.(srt|lrc|txt)$/i.test(f.name));
    const audioFiles = files.filter((f) => !/\.(srt|lrc|txt)$/i.test(f.name));

    if (srtFiles.length > 0) {
      await loadSrtFiles(srtFiles);
    }
    if (audioFiles.length > 0) {
      await audioEngine.setPlaylist(audioFiles);
      showToast(`플레이리스트 ${audioFiles.length}곡 로드 완료${srtFiles.length ? ` (+SRT ${srtFiles.length}개)` : ''}`);
    }
    inputAudio.value = '';
  });

  inputImage?.addEventListener('change', (e) => {
    if (e.target.files?.length) {
      sequenceTool.addImagesFromFiles(e.target.files);
    }
  });

  inputSRT?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const res = await loadSrtFiles(files);
    showToast(
      res.count > 1
        ? `SRT ${res.count}개 로드 완료 (곡명 일치 시 자동 적용)`
        : `SRT 자막 로드 완료${res.matchedCurrent ? ' (현재 곡 적용됨)' : ''}`
    );
    inputSRT.value = '';
  });

  inputBrush?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      store.setState({ customBrushImg: img }, 'asset:brushLoaded');
      showToast(`커스텀 브러시 적용됨: ${file.name}`);
    };
    img.src = URL.createObjectURL(file);
  });

  inputFont?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fontName = `CustomFont_${Date.now()}`;
      const buf = await file.arrayBuffer();
      const face = new FontFace(fontName, buf);
      await face.load();
      document.fonts.add(face);
      store.setState({ customFontLoadedFamily: `"${fontName}"` }, 'asset:fontLoaded');
      showToast(`커스텀 폰트 적용됨: ${file.name}`);
    } catch (err) {
      console.error('폰트 로드 실패:', err);
      showToast('폰트 파일을 불러오지 못했습니다.');
    }
  });

  // 샘플 원클릭 테스트 로더 (assets/sample.mp3, sample.jpg, sample.srt)
  document.getElementById('btnSampleLoad')?.addEventListener('click', async () => {
    try {
      await audioEngine.loadFromUrl('assets/sample.mp3', 'sample.mp3');
      if (store.getState().sequences.length === 0) {
        await sequenceTool.addImageFromUrl('assets/sample.jpg', 'sample.jpg');
      }
      const srtResp = await fetch('assets/sample.srt');
      if (srtResp.ok) {
        const srtText = await srtResp.text();
        const subs = parseSRT(srtText);
        store.setState({ subtitles: subs }, 'subtitles:updated');
      }
      showToast('샘플(MP3 + 이미지 + SRT) 로드 완료! PLAY를 누르세요.');
    } catch (err) {
      console.error('샘플 로드 오류:', err);
      showToast('샘플 로드 중 오류가 발생했습니다. 로컬 서버로 실행했는지 확인하세요.');
    }
  });
}

function bindExportButtons() {
  document.getElementById('btnSnapshot')?.addEventListener('click', () => exportManager.savePngSnapshot());
  document.getElementById('recBtn')?.addEventListener('click', () => exportManager.toggleRecording());
}
