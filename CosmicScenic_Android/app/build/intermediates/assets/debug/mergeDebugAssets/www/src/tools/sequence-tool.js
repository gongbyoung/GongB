/**
 * src/tools/sequence-tool.js
 * 이미지 시퀀스(시작~종료 시간 구간, 화풍, 삭제) 관리 도구
 */
import { store } from '../core/store.js';
import { eventBus } from '../core/event-bus.js';
import { showToast } from '../core/utils.js';

class SequenceTool {
  init() {
    eventBus.on('sequence:updated', () => this.renderList());
    this.renderList();
  }

  addImagesFromFiles(files) {
    Array.from(files).forEach((file) => {
      const img = new Image();
      img.onload = () => this.addImageObject(img, file.name);
      img.src = URL.createObjectURL(file);
    });
  }

  addImageFromUrl(url, name = 'sample.jpg') {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.addImageObject(img, name);
        resolve(img);
      };
      img.src = url;
    });
  }

  addImageObject(img, name) {
    const seqs = [...store.getState().sequences];
    const lastEnd = seqs.length > 0 ? seqs[seqs.length - 1].end : 0;
    const defaultDur = 15;

    const newSeq = {
      id: `seq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      img,
      start: lastEnd,
      end: lastEnd + defaultDur,
      scale: 1.0,
      x: 0,
      y: 0,
      style: 'oil',
      // 렌더러가 생성하는 캐시 버퍼
      _buffers: null,
    };

    seqs.push(newSeq);
    store.setState({ sequences: seqs, selectedSeqId: newSeq.id }, 'sequence:updated');
    showToast(`이미지 시퀀스 추가됨: ${name}`);
  }

  removeSequence(id) {
    const filtered = store.getState().sequences.filter((s) => s.id !== id);
    store.setState({ sequences: filtered }, 'sequence:updated');
  }

  updateTimes(index, newStart, newEnd) {
    const seqs = [...store.getState().sequences];
    if (!seqs[index]) return;
    seqs[index].start = Math.max(0, Number(newStart) || 0);
    seqs[index].end = Math.max(seqs[index].start + 0.5, Number(newEnd) || seqs[index].start + 5);

    // 이후 시퀀스 시간 자동 연쇄 조정
    for (let i = index + 1; i < seqs.length; i++) {
      const dur = seqs[i].end - seqs[i].start;
      seqs[i].start = seqs[i - 1].end;
      seqs[i].end = seqs[i].start + dur;
    }

    store.setState({ sequences: seqs }, 'sequence:updated');
  }

  updateStyle(index, style) {
    const seqs = [...store.getState().sequences];
    if (!seqs[index]) return;
    seqs[index].style = style;
    seqs[index]._buffers = null; // 버퍼 재생성 유도
    store.setState({ sequences: seqs }, 'sequence:updated');
  }

  renderList() {
    const container = document.getElementById('sequenceList');
    if (!container) return;

    const { sequences, selectedSeqId } = store.getState();
    container.innerHTML = '';

    if (sequences.length === 0) {
      container.innerHTML = '<div style="font-size:11px; color:#64748b; padding:8px;">+ IMAGE 버튼으로 이미지를 추가하세요.</div>';
      return;
    }

    sequences.forEach((seq, idx) => {
      const item = document.createElement('div');
      item.className = `seq-item ${seq.id === selectedSeqId ? 'active' : ''}`;
      item.innerHTML = `
        <div class="seq-item-header">
          <span class="seq-item-name">${idx + 1}. ${seq.name}</span>
          <button class="seq-del-btn" title="삭제">✕</button>
        </div>
        <div class="seq-time-row">
          <input type="number" step="0.5" class="seq-time-input seq-start" value="${seq.start.toFixed(1)}">
          <span style="color:#64748b;">~</span>
          <input type="number" step="0.5" class="seq-time-input seq-end" value="${seq.end.toFixed(1)}">
          <span style="color:#64748b;">sec</span>
        </div>
        <select class="seq-style-select">
          <option value="oil" ${seq.style === 'oil' ? 'selected' : ''}>유채화 (Oil)</option>
          <option value="impression" ${seq.style === 'impression' ? 'selected' : ''}>인상파 (Impression)</option>
          <option value="watercolor" ${seq.style === 'watercolor' ? 'selected' : ''}>수채화 (Watercolor)</option>
          <option value="pastel" ${seq.style === 'pastel' ? 'selected' : ''}>파스텔 (Pastel)</option>
          <option value="pencil" ${seq.style === 'pencil' ? 'selected' : ''}>연필 스케치 (Pencil)</option>
          <option value="point" ${seq.style === 'point' ? 'selected' : ''}>점묘화 (Pointillism)</option>
          <option value="grayscale" ${seq.style === 'grayscale' ? 'selected' : ''}>모노크롬 (Grayscale)</option>
        </select>
      `;

      item.addEventListener('click', () => {
        store.setState({ selectedSeqId: seq.id }, 'sequence:updated');
      });

      item.querySelector('.seq-del-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeSequence(seq.id);
      });

      const startIn = item.querySelector('.seq-start');
      const endIn = item.querySelector('.seq-end');
      const styleSel = item.querySelector('.seq-style-select');

      [startIn, endIn].forEach((inp) => {
        inp.addEventListener('click', (e) => e.stopPropagation());
        inp.addEventListener('change', () => this.updateTimes(idx, startIn.value, endIn.value));
      });

      styleSel.addEventListener('click', (e) => e.stopPropagation());
      styleSel.addEventListener('change', (e) => this.updateStyle(idx, e.target.value));

      container.appendChild(item);
    });
  }
}

export const sequenceTool = new SequenceTool();
