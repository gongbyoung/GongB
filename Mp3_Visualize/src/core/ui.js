/**
 * src/core/ui.js
 * 레지스트리 스키마 기반 동적 컨트롤 UI 생성 & 글로벌 플레이바/파형/비율 바인딩
 */
import { store } from './store.js';
import { eventBus } from './event-bus.js';
import { audioEngine } from './audio.js';
import { stageManager } from './stage.js';
import { getBaseRenderers, getOverlayRenderers, getRendererById } from '../renderer/registry.js';
import { srtMakerTool } from '../tools/srt-maker-tool.js';
import { formatPlayTime, showToast } from './utils.js';
import { getAllPresets, saveCurrentAsPreset, deleteUserPreset, applyPresetById } from './presets.js';

export function initUI() {
  renderModeButtons();
  renderOverlayToggles();
  renderPlaylist();
  initMasterPresets();
  renderModeControls(store.getState().activeBaseMode);
  bindGlobalControls();
  bindPlaybar();

  eventBus.on('mode:baseChanged', (state) => {
    renderModeControls(state.activeBaseMode);
    syncLeftModeButtons(state.activeBaseMode);
  });

  eventBus.on('preset:applied', (state) => {
    renderOverlayToggles();
    syncPostFxAndGlobalUI(state);
  });

  eventBus.on('playlist:updated', () => renderPlaylist());
  eventBus.on('audio:sourceChanged', () => renderPlaylist());

  // SRT 작업실에서 닫기 누르면 이전 비주얼 모드로 복귀
  eventBus.on('srtMaker:requestExit', () => {
    const firstBtn = document.querySelector('#baseModeList .sketch-btn');
    firstBtn?.click();
  });
}

function renderPlaylist() {
  const container = document.getElementById('playlistList');
  if (!container) return;

  const { playlist, currentTrackIndex, srtMap } = store.getState();
  container.innerHTML = '';

  if (!playlist || playlist.length === 0) {
    container.innerHTML = '<div style="font-size:11px; color:#64748b; padding:4px 2px;">LOAD MP3로 여러 곡 &amp; SRT를 한 번에 불러오세요.</div>';
    return;
  }

  playlist.forEach((trk, idx) => {
    const hasSrt = Boolean(srtMap?.[trk.baseName]?.length);
    const isActive = idx === currentTrackIndex;

    const row = document.createElement('div');
    row.style.cssText = `
      display:flex; align-items:center; justify-content:space-between; gap:6px;
      padding:6px 8px; margin-bottom:4px; border-radius:6px; cursor:pointer; font-size:11.5px;
      background:${isActive ? 'rgba(0, 240, 255, 0.14)' : 'rgba(255, 255, 255, 0.04)'};
      border:1px solid ${isActive ? 'rgba(0, 240, 255, 0.55)' : 'rgba(255, 255, 255, 0.08)'};
      color:${isActive ? '#e0f2fe' : '#cbd5e1'};
    `;
    const title = document.createElement('span');
    title.style.cssText = 'overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;';
    title.textContent = `${idx + 1}. ${trk.name}`;

    const badge = document.createElement('span');
    badge.style.cssText = `font-size:10px; padding:1px 5px; border-radius:4px; font-weight:700; ${
      hasSrt ? 'background:rgba(16,185,129,0.22); color:#34d399;' : 'background:rgba(148,163,184,0.12); color:#64748b;'
    }`;
    badge.textContent = hasSrt ? 'SRT' : 'NO SRT';

    row.appendChild(title);
    row.appendChild(badge);
    row.addEventListener('click', () => {
      audioEngine.playTrackAt(idx, true);
    });
    container.appendChild(row);
  });
}

function renderModeButtons() {
  const listEl = document.getElementById('baseModeList');
  if (!listEl) return;
  listEl.innerHTML = '';

  const activeId = store.getState().activeBaseMode;
  const modes = [
    ...getBaseRenderers().map((Cls) => ({ id: Cls.meta.id, name: Cls.meta.name })),
    { id: 'srt-maker', name: 'SRT Sync Maker' },
  ];

  modes.forEach(({ id, name }) => {
    const li = document.createElement('li');
    li.className = `sketch-btn ${id === activeId ? 'active' : ''}`;
    li.textContent = name;
    li.dataset.mode = id;
    li.addEventListener('click', () => {
      listEl.querySelectorAll('.sketch-btn').forEach((el) => el.classList.remove('active'));
      li.classList.add('active');

      if (id === 'srt-maker') {
        srtMakerTool.open();
        store.setState({ activeBaseMode: 'srt-maker' }, 'mode:baseChanged');
      } else {
        srtMakerTool.close();
        stageManager.switchBaseMode(id);
      }
    });
    listEl.appendChild(li);
  });
}

function renderOverlayToggles() {
  const container = document.getElementById('overlayList');
  if (!container) return;
  container.innerHTML = '';

  getOverlayRenderers().forEach((Cls) => {
    const { id, name } = Cls.meta;
    const activeOverlays = store.getState().activeOverlays;
    const checked = activeOverlays.includes(id);

    const row = document.createElement('label');
    row.className = 'overlay-toggle-row';
    row.innerHTML = `<span>${name}</span><input type="checkbox" ${checked ? 'checked' : ''}>`;

    const checkbox = row.querySelector('input');
    checkbox.addEventListener('change', () => {
      const current = new Set(store.getState().activeOverlays);
      if (checkbox.checked) current.add(id);
      else current.delete(id);
      const next = Array.from(current);
      store.setState({ activeOverlays: next }, 'overlay:changed');
      stageManager.syncOverlays(next);
      renderModeControls(store.getState().activeBaseMode);
    });

    container.appendChild(row);
  });
}

/** 현재 활성 베이스 모드 + 켜진 오버레이의 스키마를 읽어 우측 패널 자동 생성 */
export function renderModeControls(baseModeId) {
  const container = document.getElementById('modeControls');
  if (!container) return;
  container.innerHTML = '';

  const activeIds = [baseModeId, ...store.getState().activeOverlays];

  activeIds.forEach((modeId) => {
    const Cls = getRendererById(modeId);
    if (!Cls || !Cls.getControlsSchema) return;

    const schema = Cls.getControlsSchema();
    if (!schema || schema.length === 0) return;

    const saved = store.getModeParams(modeId);

    schema.forEach((ctrl) => {
      const val = saved[ctrl.key] !== undefined ? saved[ctrl.key] : ctrl.default;
      store.setModeParam(modeId, ctrl.key, val);

      const group = document.createElement('div');
      group.className = 'control-group';

      const label = document.createElement('label');
      label.textContent = `[${Cls.meta.name}] ${ctrl.label}`;
      group.appendChild(label);

      if (ctrl.type === 'range') {
        const row = document.createElement('div');
        row.className = 'slider-row';

        const range = document.createElement('input');
        range.type = 'range';
        range.min = ctrl.min;
        range.max = ctrl.max;
        range.step = ctrl.step || 1;
        range.value = val;

        const num = document.createElement('input');
        num.type = 'number';
        num.min = ctrl.min;
        num.max = ctrl.max;
        num.step = ctrl.step || 1;
        num.value = val;

        const sync = (v) => {
          const parsed = parseFloat(v);
          range.value = parsed;
          num.value = parsed;
          store.setModeParam(modeId, ctrl.key, parsed);
        };

        range.addEventListener('input', (e) => sync(e.target.value));
        num.addEventListener('change', (e) => sync(e.target.value));

        row.appendChild(range);
        row.appendChild(num);
        group.appendChild(row);
      } else if (ctrl.type === 'select') {
        const sel = document.createElement('select');
        ctrl.options.forEach((opt) => {
          const o = document.createElement('option');
          o.value = opt.value;
          o.textContent = opt.label;
          if (opt.value === val) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', (e) => {
          store.setModeParam(modeId, ctrl.key, e.target.value);
        });
        group.appendChild(sel);
      } else if (ctrl.type === 'color') {
        const picker = document.createElement('input');
        picker.type = 'color';
        picker.value = val;
        picker.style.cssText = 'width:100%; height:24px; border:none; background:none; cursor:pointer;';
        picker.addEventListener('input', (e) => {
          store.setModeParam(modeId, ctrl.key, e.target.value);
        });
        group.appendChild(picker);
      }

      container.appendChild(group);
    });
  });
}

function bindGlobalControls() {
  // 화면 비율 (16:9 / 9:16)
  document.querySelectorAll('#aspectBtnRow button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#aspectBtnRow button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      store.setState({ aspectRatio: btn.dataset.aspect });
    });
  });

  // 영상 녹화 FPS (12 ~ 30fps)
  document.getElementById('globalExportFps')?.addEventListener('change', (e) => {
    const fps = Math.min(30, Math.max(12, parseInt(e.target.value, 10) || 24));
    store.setState({ exportFps: fps });
  });

  // 오디오 감도(Gain)
  const gainRange = document.getElementById('globalGain');
  const gainVal = document.getElementById('globalGainVal');
  const updateGain = (v) => {
    const num = parseFloat(v) || 1.0;
    if (gainRange) gainRange.value = num;
    if (gainVal) gainVal.value = num;
    store.setState({ audioGain: num });
  };
  gainRange?.addEventListener('input', (e) => updateGain(e.target.value));
  gainVal?.addEventListener('change', (e) => updateGain(e.target.value));

  // 배경색
  document.getElementById('globalBgColor')?.addEventListener('input', (e) => {
    store.setState({ bgColor: e.target.value });
  });

  // 시네마틱 PostFX Pro 컨트롤 바인딩
  const setPostFx = (key, val) => {
    const prev = store.getState().postFX || {};
    store.setState({ postFX: { ...prev, [key]: val } });
  };

  document.getElementById('pfxLut')?.addEventListener('change', (e) => setPostFx('lut', e.target.value));
  document.getElementById('pfxLetterbox')?.addEventListener('change', (e) => setPostFx('letterbox', e.target.value));

  [
    ['pfxBloom', 'pfxBloomVal', 'bloom'],
    ['pfxCam', 'pfxCamVal', 'cameraMotion'],
    ['pfxRgb', 'pfxRgbVal', 'rgbSplit'],
    ['pfxGrain', 'pfxGrainVal', 'filmGrain'],
  ].forEach(([rangeId, numId, key]) => {
    const rEl = document.getElementById(rangeId);
    const nEl = document.getElementById(numId);
    const update = (v) => {
      const num = parseFloat(v);
      if (Number.isNaN(num)) return;
      if (rEl) rEl.value = num;
      if (nEl) nEl.value = num;
      setPostFx(key, num);
    };
    rEl?.addEventListener('input', (e) => update(e.target.value));
    nEl?.addEventListener('change', (e) => update(e.target.value));
  });
}

function syncLeftModeButtons(activeId) {
  document.querySelectorAll('#baseModeList .sketch-btn').forEach((el) => {
    el.classList.toggle('active', el.dataset.mode === activeId);
  });
}

function syncPostFxAndGlobalUI(state) {
  const g = state.audioGain ?? 1.5;
  const gR = document.getElementById('globalGain');
  const gV = document.getElementById('globalGainVal');
  if (gR) gR.value = g;
  if (gV) gV.value = g;

  const pfx = state.postFX || {};
  const lutEl = document.getElementById('pfxLut');
  const lbEl = document.getElementById('pfxLetterbox');
  if (lutEl && pfx.lut) lutEl.value = pfx.lut;
  if (lbEl && pfx.letterbox) lbEl.value = pfx.letterbox;

  [
    ['pfxBloom', 'pfxBloomVal', pfx.bloom],
    ['pfxCam', 'pfxCamVal', pfx.cameraMotion],
    ['pfxRgb', 'pfxRgbVal', pfx.rgbSplit],
    ['pfxGrain', 'pfxGrainVal', pfx.filmGrain],
  ].forEach(([rId, nId, val]) => {
    if (val === undefined) return;
    const rEl = document.getElementById(rId);
    const nEl = document.getElementById(nId);
    if (rEl) rEl.value = val;
    if (nEl) nEl.value = val;
  });
}

function initMasterPresets() {
  const sel = document.getElementById('masterPresetSelect');
  const nameInput = document.getElementById('presetNameInput');
  const btnSave = document.getElementById('btnPresetSave');
  const btnDel = document.getElementById('btnPresetDelete');
  if (!sel) return;

  const refreshOptions = (selectedId = '') => {
    const presets = getAllPresets();
    sel.innerHTML = '<option value="">-- 무드 프리셋 선택 (원클릭 적용) --</option>';
    presets.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      if (p.id === selectedId) opt.selected = true;
      sel.appendChild(opt);
    });
  };

  refreshOptions();

  sel.addEventListener('change', (e) => {
    const id = e.target.value;
    if (id) applyPresetById(id);
  });

  const handleSave = () => {
    const rawName = (nameInput?.value || '').trim();
    const fallbackName = `내 프리셋 ${getAllPresets().filter((p) => p.isUser).length + 1}`;
    const saved = saveCurrentAsPreset(rawName || fallbackName);
    if (saved) {
      if (nameInput) nameInput.value = '';
      refreshOptions(saved.id);
    }
  };

  btnSave?.addEventListener('click', handleSave);
  nameInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
  });

  btnDel?.addEventListener('click', () => {
    const id = sel.value;
    if (!id || !id.startsWith('user_')) {
      showToast('기본 프리셋은 삭제할 수 없습니다. [내 프리셋]을 선택한 뒤 삭제하세요.');
      return;
    }
    deleteUserPreset(id);
    refreshOptions('');
  });
}

function bindPlaybar() {
  const btnPlay = document.getElementById('btnPlayPause');
  const currEl = document.getElementById('currTime');
  const totalEl = document.getElementById('totalTime');
  const fillEl = document.getElementById('timelineFill');
  const trackEl = document.getElementById('timelineTrack');
  const waveCanvas = document.getElementById('waveformCanvas');

  btnPlay?.addEventListener('click', async () => {
    btnPlay.blur(); // Spacebar 충돌 방지
    await audioEngine.togglePlay();
  });

  eventBus.on('audio:playState', (state) => {
    if (btnPlay) btnPlay.textContent = state.isPlaying ? '⏸ PAUSE' : '▶ PLAY';
  });

  eventBus.on('audio:loaded', (state) => {
    if (totalEl) totalEl.textContent = formatPlayTime(state.duration);
  });

  eventBus.on('audio:waveformReady', (state) => {
    if (totalEl) totalEl.textContent = formatPlayTime(state.duration);
    drawWaveform(waveCanvas, state.waveformPeaks);
  });

  const updateProgressUI = (timeSec, durSec) => {
    if (currEl) currEl.textContent = formatPlayTime(timeSec);
    if (fillEl && durSec > 0) {
      fillEl.style.width = `${Math.min(100, (timeSec / durSec) * 100)}%`;
    }
  };

  eventBus.on('audio:tick', (audio) => updateProgressUI(audio.currentTime, audio.duration));
  eventBus.on('audio:seek', (state) => updateProgressUI(state.currentTime, state.duration));

  trackEl?.addEventListener('click', (e) => {
    if (e.target.classList.contains('srt-marker')) return;
    const rect = trackEl.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audioEngine.seek(ratio * audioEngine.getDuration());
  });
}

function drawWaveform(canvas, peaks) {
  if (!canvas || !peaks) return;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width || 800;
  canvas.height = rect.height || 30;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const barW = canvas.width / peaks.length;
  ctx.fillStyle = '#38bdf8';
  for (let i = 0; i < peaks.length; i++) {
    const h = Math.max(2, peaks[i] * canvas.height * 0.9);
    ctx.fillRect(i * barW, (canvas.height - h) / 2, Math.max(1, barW - 1), h);
  }
}
