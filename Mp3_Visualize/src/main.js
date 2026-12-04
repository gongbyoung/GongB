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
import { parseSRT, showToast } from './core/utils.js';

document.addEventListener('DOMContentLoaded', () => {
  initUI();
  sequenceTool.init();
  srtMakerTool.init();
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

  inputAudio?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await audioEngine.loadFromFile(file);
    showToast(`오디오 로드 완료: ${file.name}`);
  });

  inputImage?.addEventListener('change', (e) => {
    if (e.target.files?.length) {
      sequenceTool.addImagesFromFiles(e.target.files);
    }
  });

  inputSRT?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const subs = parseSRT(ev.target.result);
      store.setState({ subtitles: subs }, 'subtitles:updated');
      showToast(`SRT 자막 ${subs.length}개 로드 완료`);
    };
    reader.readAsText(file, 'utf-8');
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
