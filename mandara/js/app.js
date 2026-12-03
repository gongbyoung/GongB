/**
 * [메인 컨트롤러] js/app.js
 */
document.addEventListener('DOMContentLoaded', async () => {
  const {
    AudioAnalyzer,
    LyricsAnalyzer,
    FormAndColorPlanner,
    ZImagePromptBuilder,
    MandalaShapeConfig,
    MusicMandalaMapper,
    MandalaGenerator,
    VideoPlayerRecorder
  } = window.MandalaApp;

  const canvas = document.getElementById('mandalaCanvas');
  const studioCanvas = document.getElementById('studioPreviewCanvas');

  const audioAnalyzer = new AudioAnalyzer();
  const lyricsAnalyzer = new LyricsAnalyzer();
  const planner = new FormAndColorPlanner();
  const promptBuilder = new ZImagePromptBuilder();
  const shapeConfig = new MandalaShapeConfig();
  const musicMapper = new MusicMandalaMapper();
  const mandalaGenerator = new MandalaGenerator(canvas);

  await planner.loadManifest('img/shape_manifest.json');

  const shapeSelect = document.getElementById('shapeSelect');
  const patternSelect = document.getElementById('patternSelect');

  const refreshAssetDropdowns = () => {
    const curShape = shapeSelect.value;
    shapeSelect.innerHTML = '<option value="auto">✨ 가사·파일명 키워드 자동 매칭</option>';
    (planner.manifest.shapes || []).forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      const tagStr = (s.moodTags && s.moodTags.length) ? ` [${s.moodTags.slice(0, 3).join(',')}]` : '';
      opt.textContent = `${s.name}${tagStr}`;
      shapeSelect.appendChild(opt);
    });
    if (curShape && Array.from(shapeSelect.options).some(o => o.value === curShape)) {
      shapeSelect.value = curShape;
    }

    const curPat = patternSelect.value;
    patternSelect.innerHTML = '<option value="auto">✨ 자동 패턴 매칭</option><option value="none">패턴 없음</option>';
    (planner.manifest.patterns || []).forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      const tagStr = (p.moodTags && p.moodTags.length) ? ` [${p.moodTags.slice(0, 3).join(',')}]` : '';
      opt.textContent = `${p.name}${tagStr}`;
      patternSelect.appendChild(opt);
    });
    if (curPat && Array.from(patternSelect.options).some(o => o.value === curPat)) {
      patternSelect.value = curPat;
    }

    const badge = document.getElementById('studioAssetCountBadge');
    if (badge) {
      badge.textContent = `등록된 에셋: Shape ${planner.manifest.shapes.length}개 / 패턴 ${planner.manifest.patterns.length}개`;
    }
  };
  refreshAssetDropdowns();

  const formatTime = (sec) => {
    if (!isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = Math.floor(sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const modeLabels = {
    single: '◉ 하나 만들기',
    expand: '✺ 무한 생성',
    vanish: '◎ 무한 소멸'
  };

  const formatLabels = {
    srt: 'SRT 표준 자막 (번호·타임코드 자동 제외)',
    lrc: 'LRC 시간 태그 가사',
    plain: '순수 글 전체 수용 모드'
  };

  let lastSceneId = '';

  const playerRecorder = new VideoPlayerRecorder({
    canvas,
    studioCanvas,
    audioAnalyzer,
    lyricsAnalyzer,
    planner,
    promptBuilder,
    shapeConfig,
    musicMapper,
    mandalaGenerator,
    onFrameUpdate: ({ currentTime, duration, audioMetrics, lyricData, plan }) => {
      document.getElementById('currentTimeLabel').textContent = formatTime(currentTime);
      document.getElementById('durationLabel').textContent = formatTime(duration);
      const slider = document.getElementById('timelineSlider');
      if (duration > 0 && document.activeElement !== slider) {
        slider.max = duration;
        slider.value = currentTime;
      }

      document.getElementById('hudBass').textContent = `${Math.round(audioMetrics.bass * 100)}%`;
      document.getElementById('hudMid').textContent = `${Math.round(audioMetrics.mid * 100)}%`;
      document.getElementById('hudTreble').textContent = `${Math.round(audioMetrics.treble * 100)}%`;

      if (lyricData && lyricData.activeCharObj && lyricData.activeCharObj.decomposed) {
        const d = lyricData.activeCharObj.decomposed;
        const charInfoEl = document.getElementById('previewActiveCharJamo');
        if (charInfoEl) {
          charInfoEl.textContent = d.isHangul ? `"${d.char}" → [${d.jamoList.join(', ')}]` : `"${d.char}"`;
        }
      }

      if (plan && lyricData && lyricData.scene) {
        const sc = lyricData.scene;
        document.getElementById('hudFlowMode').textContent = modeLabels[plan.effectiveMode] || plan.effectiveMode;
        document.getElementById('hudSceneId').textContent = sc.sceneId;

        if (lastSceneId !== sc.sceneId) {
          lastSceneId = sc.sceneId;
          document.getElementById('previewTimeSpan').textContent = `${formatTime(sc.startTime)} ~ ${formatTime(sc.endTime)}`;
          document.getElementById('previewCurrentLyric').textContent = sc.lyricText;
          document.getElementById('previewConsonants').textContent = `${(sc.jamoProfile.orderedConsonants || []).join(', ')}`;
          document.getElementById('previewMatchedAsset').textContent =
            `${plan.selectedShape ? plan.selectedShape.name : '-'} + ${plan.selectedPattern ? plan.selectedPattern.name : '없음'}`;
          document.getElementById('sceneOverrideChk').checked = Boolean(sc.manualOverride && sc.manualOverride.flowMode);
          document.getElementById('generatedPromptPreview').value = promptBuilder.buildScenePrompt(sc, plan, shapeConfig);
        }
      }
    },
    onRecordStateChange: (isRec, statusMsg) => {
      const btn = document.getElementById('recordMp4Btn');
      const badge = document.getElementById('recordingIndicator');
      const statusText = document.getElementById('exportStatusText');
      if (isRec) {
        btn.textContent = '⏹ 녹화 중지';
        btn.classList.add('recording');
        badge.classList.remove('hidden');
      } else {
        btn.textContent = '⏺ FHD MP4 렌더링';
        btn.classList.remove('recording');
        badge.classList.add('hidden');
      }
      statusText.textContent = statusMsg;
    }
  });

  const sampleSrt = `1
00:00:00,500 --> 00:00:05,500
고요한 달빛 아래 수묵처럼 번지는 밤

2
00:00:05,800 --> 00:00:11,500
하얀 우단과 발가벗은 마른 나무와

3
00:00:12,000 --> 00:00:18,000
붉은 불꽃처럼 뜨겁게 타오르는 심장 소리

4
00:00:18,500 --> 00:00:24,500
빗방울 떨어지는 창가에서 그리움을 노래해

5
00:00:25,000 --> 00:00:30,000
밤하늘 별빛 속으로 멀어지며 사라지네`;

  const sampleLrc = `[00:00.00] 고요한 달빛 아래 수묵처럼 번지는 밤
[00:06.00] 봄바람 꽃잎 흩날리며 사랑이 피어나네
[00:12.00] 붉은 불꽃처럼 뜨겁게 타오르는 심장 소리
[00:18.00] 빗방울 떨어지는 창가에서 그리움을 노래해
[00:24.00] 밤하늘 별빛 속으로 멀어지며 사라지네`;

  const lyricsInput = document.getElementById('lyricsInput');
  const parseAndRefreshLyrics = () => {
    lyricsAnalyzer.parseLyricsToScenes(lyricsInput.value, audioAnalyzer.duration || 30);
    document.getElementById('detectedFormatBadge').textContent =
      `감지된 형식: ${formatLabels[lyricsAnalyzer.detectedFormat] || lyricsAnalyzer.detectedFormat} (${lyricsAnalyzer.scenes.length}컷)`;
    lastSceneId = '';
  };

  lyricsInput.value = sampleSrt;
  parseAndRefreshLyrics();

  const updateGradientBar = () => {
    const stops = shapeConfig.gradientGraph.stops;
    const cssStops = stops.map(s => `${s.color} ${Math.round(s.pos * 100)}%`).join(', ');
    document.getElementById('gradientPreviewBar').style.background = `linear-gradient(90deg, ${cssStops})`;
  };
  updateGradientBar();
  playerRecorder.startRenderLoop();

  document.getElementById('audioFileInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    document.getElementById('synthPresetSelect').value = 'none';
    document.getElementById('trackTitle').textContent = '오디오 분석 중...';
    await audioAnalyzer.loadAudioFile(file);
    document.getElementById('trackTitle').textContent = file.name;
    document.getElementById('playPauseBtn').textContent = '▶';
    parseAndRefreshLyrics();
  });

  document.getElementById('synthPresetSelect').addEventListener('change', (e) => {
    const preset = e.target.value;
    audioAnalyzer.loadSynthPreset(preset);
    if (preset === 'none') {
      document.getElementById('trackTitle').textContent = '오디오를 불러오거나 내장 음원을 선택하세요';
    } else {
      document.getElementById('trackTitle').textContent = e.target.options[e.target.selectedIndex].text;
      parseAndRefreshLyrics();
      audioAnalyzer.play();
      document.getElementById('playPauseBtn').textContent = '❚❚';
    }
  });

  document.getElementById('playPauseBtn').addEventListener('click', () => {
    if (audioAnalyzer.duration <= 0) {
      document.getElementById('synthPresetSelect').value = 'piano';
      audioAnalyzer.loadSynthPreset('piano');
      document.getElementById('trackTitle').textContent = '🎹 몽환적 피아노 아르페지오';
      parseAndRefreshLyrics();
    }
    if (audioAnalyzer.isPlaying) {
      audioAnalyzer.pause();
      document.getElementById('playPauseBtn').textContent = '▶';
    } else {
      audioAnalyzer.play();
      document.getElementById('playPauseBtn').textContent = '❚❚';
    }
  });

  document.getElementById('stopBtn').addEventListener('click', () => {
    audioAnalyzer.stop();
    document.getElementById('playPauseBtn').textContent = '▶';
  });

  document.getElementById('timelineSlider').addEventListener('input', (e) => {
    audioAnalyzer.seek(parseFloat(e.target.value));
  });

  document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const ratio = btn.dataset.ratio;
      playerRecorder.setAspectRatio(ratio);
      document.getElementById('hudResolution').textContent =
        ratio === '9:16' ? '1080×1920 (FHD 세로)' : '1920×1080 (FHD 가로)';
    });
  });

  document.getElementById('recordMp4Btn').addEventListener('click', () => {
    playerRecorder.startRecording(document.getElementById('recordFromStartChk').checked);
    if (audioAnalyzer.isPlaying) document.getElementById('playPauseBtn').textContent = '❚❚';
  });

  document.getElementById('exportJsonBtn').addEventListener('click', () => {
    const pkg = promptBuilder.exportProjectPackage(
      {
        version: '7.0',
        resolution: shapeConfig.getCanvasDimensions(),
        title: document.getElementById('trackTitle').textContent,
        aspectRatio: shapeConfig.aspectRatio,
        fps: playerRecorder.fps,
        duration: audioAnalyzer.duration
      },
      shapeConfig,
      lyricsAnalyzer.scenes,
      planner,
      shapeConfig
    );
    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mandala_fhd_project_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('importJsonInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.globalConfig) Object.assign(shapeConfig, data.globalConfig);
      if (data.scenes && Array.isArray(data.scenes)) {
        const srtText = data.scenes.map((s, idx) => {
          const fmt = (sec) => {
            const h = Math.floor(sec / 3600).toString().padStart(2, '0');
            const m = Math.floor((sec % 3600) / 60).toString().padStart(2, '0');
            const ss = Math.floor(sec % 60).toString().padStart(2, '0');
            const ms = Math.round((sec % 1) * 1000).toString().padStart(3, '0');
            return `${h}:${m}:${ss},${ms}`;
          };
          return `${idx + 1}\n${fmt(s.startTime)} --> ${fmt(s.endTime)}\n${s.lyricText}`;
        }).join('\n\n');
        lyricsInput.value = srtText;
        parseAndRefreshLyrics();
      }
      updateGradientBar();
      document.getElementById('exportStatusText').textContent = 'JSON 프로젝트 설정 불러오기 완료!';
    } catch (err) {
      alert('유효한 JSON 프로젝트 파일이 아닙니다.');
    }
  });

  const studioPanel = document.getElementById('tab-shape-pattern');
  let lastNormalTabId = 'tab-lyrics';

  const openStudioFullscreen = () => {
    studioPanel.classList.remove('hidden');
    playerRecorder.isStudioOpen = true;
  };

  const closeStudioFullscreen = () => {
    studioPanel.classList.add('hidden');
    playerRecorder.isStudioOpen = false;
    document.querySelectorAll('.dock-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === lastNormalTabId);
    });
    document.querySelectorAll('.side-panels .dock-panel').forEach(p => {
      p.classList.toggle('active', p.id === lastNormalTabId);
    });
  };

  document.querySelectorAll('.dock-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.dataset.tab;
      document.querySelectorAll('.dock-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      if (targetId === 'tab-shape-pattern') {
        openStudioFullscreen();
      } else {
        lastNormalTabId = targetId;
        studioPanel.classList.add('hidden');
        playerRecorder.isStudioOpen = false;
        document.querySelectorAll('.side-panels .dock-panel').forEach(p => p.classList.remove('active'));
        document.getElementById(targetId).classList.add('active');
      }
    });
  });

  document.getElementById('backToStageBtn').addEventListener('click', closeStudioFullscreen);
  document.getElementById('saveStudioPresetBtn').addEventListener('click', () => {
    if (shapeConfig.saveToLocalStorage()) {
      alert('3D 조형·자모·패턴 설정이 브라우저에 저장되었습니다!');
    }
  });

  const folderUploadEl = document.getElementById('imgFolderUpload');
  if (folderUploadEl && typeof planner.importFolderFiles === 'function') {
    folderUploadEl.addEventListener('change', async (e) => {
      if (!e.target.files || !e.target.files.length) return;
      const { addedShapes, addedPatterns } = await planner.importFolderFiles(e.target.files);
      refreshAssetDropdowns();
      lastSceneId = '';
      alert(`폴더 스캔 완료!\n추가된 Shape: ${addedShapes}개\n추가된 패턴: ${addedPatterns}개`);
    });
  }

  const manifestBtnEl = document.getElementById('downloadManifestBtn');
  if (manifestBtnEl && typeof planner.exportManifestJson === 'function') {
    manifestBtnEl.addEventListener('click', () => {
      const manifestObj = planner.exportManifestJson();
      const blob = new Blob([JSON.stringify(manifestObj, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'shape_manifest.json';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  document.querySelectorAll('#lyricsInputModeGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#lyricsInputModeGroup .seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      lyricsAnalyzer.inputMode = btn.dataset.mode;
      parseAndRefreshLyrics();
    });
  });

  lyricsInput.addEventListener('input', parseAndRefreshLyrics);
  document.getElementById('loadSampleSrtBtn').addEventListener('click', () => {
    lyricsInput.value = sampleSrt;
    parseAndRefreshLyrics();
  });
  document.getElementById('loadSampleLyricsBtn').addEventListener('click', () => {
    lyricsInput.value = sampleLrc;
    parseAndRefreshLyrics();
  });

  document.getElementById('showSubtitleChk').addEventListener('change', e => shapeConfig.showSubtitle = e.target.checked);
  document.getElementById('subtitleModeSelect').addEventListener('change', e => shapeConfig.subtitleMode = e.target.value);
  document.getElementById('subtitleSizeRange').addEventListener('input', e => {
    shapeConfig.subtitleSize = parseInt(e.target.value, 10);
    document.getElementById('subtitleSizeVal').textContent = e.target.value;
  });
  document.getElementById('safeMarginZoneSelect').addEventListener('change', e => shapeConfig.safeMarginZone = e.target.value);

  document.getElementById('jamoSyncTargetSelect').addEventListener('change', e => shapeConfig.jamoSyncTarget = e.target.value);
  document.getElementById('jamoArtStyleSelect').addEventListener('change', e => shapeConfig.jamoArtStyle = e.target.value);
  document.getElementById('jamoDeformRange').addEventListener('input', e => {
    shapeConfig.jamoDeformAmount = parseInt(e.target.value, 10) / 100;
    document.getElementById('jamoDeformVal').textContent = e.target.value;
  });
  document.getElementById('jamoShadowBlurRange').addEventListener('input', e => {
    shapeConfig.jamoShadowBlur = parseInt(e.target.value, 10);
    document.getElementById('jamoShadowBlurVal').textContent = e.target.value;
  });
  document.getElementById('jamoWeightRange').addEventListener('input', e => {
    shapeConfig.jamoWeight = parseInt(e.target.value, 10) / 100;
    document.getElementById('jamoWeightVal').textContent = e.target.value;
  });
  document.getElementById('jamoScaleRange').addEventListener('input', e => {
    shapeConfig.jamoScale = parseFloat(e.target.value);
    document.getElementById('jamoScaleVal').textContent = e.target.value;
  });
  document.getElementById('jamoStrokeRange').addEventListener('input', e => {
    shapeConfig.jamoStrokeWidth = parseFloat(e.target.value);
    document.getElementById('jamoStrokeVal').textContent = e.target.value;
  });
  document.getElementById('jamoDoubleOffsetRange').addEventListener('input', e => {
    shapeConfig.jamoDoubleOffset = parseInt(e.target.value, 10);
    document.getElementById('jamoDoubleOffsetVal').textContent = e.target.value;
  });

  document.getElementById('jamoLayoutSelect').addEventListener('change', e => shapeConfig.jamoLayout = e.target.value);
  document.getElementById('jamoSelfSpinRange').addEventListener('input', e => {
    shapeConfig.jamoSelfSpinSpeed = parseFloat(e.target.value);
    document.getElementById('jamoSelfSpinVal').textContent = e.target.value;
  });
  document.getElementById('jamoRotationModeSelect').addEventListener('change', e => shapeConfig.jamoRotationMode = e.target.value);
  document.getElementById('jamoJitterRange').addEventListener('input', e => {
    shapeConfig.jamoJitter = parseInt(e.target.value, 10) / 100;
    document.getElementById('jamoJitterVal').textContent = e.target.value;
  });
  document.getElementById('jamoInnerHollowRange').addEventListener('input', e => {
    shapeConfig.jamoInnerHollow = parseInt(e.target.value, 10) / 100;
    document.getElementById('jamoInnerHollowVal').textContent = e.target.value;
  });
  document.getElementById('jamoCountRange').addEventListener('input', e => {
    shapeConfig.jamoCount = parseInt(e.target.value, 10);
    document.getElementById('jamoCountVal').textContent = e.target.value;
  });
  document.getElementById('randomizeJamoSeedBtn').addEventListener('click', () => {
    shapeConfig.jamoRandomSeed = Math.floor(Math.random() * 1000) + 1;
  });

  shapeSelect.addEventListener('change', e => { shapeConfig.shapeSelection = e.target.value; lastSceneId = ''; });
  patternSelect.addEventListener('change', e => { shapeConfig.patternSelection = e.target.value; lastSceneId = ''; });

  document.getElementById('customShapeUpload').addEventListener('change', e => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        const item = planner.addCustomAsset('shape', file.name, reader.result);
        refreshAssetDropdowns();
        shapeSelect.value = item.id;
        shapeConfig.shapeSelection = item.id;
        lastSceneId = '';
      };
      reader.readAsDataURL(file);
    });
  });

  document.getElementById('shapeBlendModeSelect').addEventListener('change', e => shapeConfig.shapeBlendMode = e.target.value);
  document.getElementById('shapeWeightRange').addEventListener('input', e => {
    shapeConfig.shapeWeight = parseInt(e.target.value, 10) / 100;
    document.getElementById('shapeWeightVal').textContent = e.target.value;
  });
  document.getElementById('shapeScaleRange').addEventListener('input', e => {
    shapeConfig.shapeScale = parseFloat(e.target.value);
    document.getElementById('shapeScaleVal').textContent = e.target.value;
  });
  document.getElementById('shapeGammaRange').addEventListener('input', e => {
    shapeConfig.shapeGamma = parseFloat(e.target.value);
    document.getElementById('shapeGammaVal').textContent = e.target.value;
  });
  document.getElementById('shapeContrastRange').addEventListener('input', e => {
    shapeConfig.shapeContrast = parseInt(e.target.value, 10) / 100;
    document.getElementById('shapeContrastVal').textContent = e.target.value;
  });

  document.getElementById('patternTileModeSelect').addEventListener('change', e => shapeConfig.patternTileMode = e.target.value);
  document.getElementById('patternOpacityRange').addEventListener('input', e => {
    shapeConfig.patternOpacity = parseInt(e.target.value, 10) / 100;
    document.getElementById('patternOpacityVal').textContent = e.target.value;
  });
  document.getElementById('patternGammaRange').addEventListener('input', e => {
    shapeConfig.patternGamma = parseFloat(e.target.value);
    document.getElementById('patternGammaVal').textContent = e.target.value;
  });
  document.getElementById('patternScaleRange').addEventListener('input', e => {
    shapeConfig.patternScale = parseFloat(e.target.value);
    document.getElementById('patternScaleVal').textContent = e.target.value;
  });

  // 3D 입체 셰이딩 & 성전 만다라 컨트롤 바인딩
  document.getElementById('skeletonStyleSelect').addEventListener('change', e => shapeConfig.skeletonStyle = e.target.value);
  document.getElementById('depth3DRange').addEventListener('input', e => {
    shapeConfig.depth3D = parseInt(e.target.value, 10) / 100;
    document.getElementById('depth3DVal').textContent = shapeConfig.depth3D.toFixed(2);
  });
  document.getElementById('tilt3DRange').addEventListener('input', e => {
    shapeConfig.tilt3D = parseInt(e.target.value, 10) / 100;
    document.getElementById('tilt3DVal').textContent = shapeConfig.tilt3D.toFixed(2);
  });
  document.getElementById('skeletonOpacityRange').addEventListener('input', e => {
    shapeConfig.skeletonOpacity = parseInt(e.target.value, 10) / 100;
    document.getElementById('skeletonOpacityVal').textContent = e.target.value;
  });

  document.getElementById('symmetryRange').addEventListener('input', e => {
    shapeConfig.symmetry = parseInt(e.target.value, 10);
    document.getElementById('symmetryVal').textContent = e.target.value;
  });
  document.getElementById('layersRange').addEventListener('input', e => {
    shapeConfig.layers = parseInt(e.target.value, 10);
    document.getElementById('layersVal').textContent = e.target.value;
  });
  document.getElementById('petalCurveRange').addEventListener('input', e => {
    shapeConfig.petalCurvature = parseFloat(e.target.value);
    document.getElementById('petalCurveVal').textContent = e.target.value;
  });
  document.getElementById('safeMarginRatioRange').addEventListener('input', e => {
    shapeConfig.safeMarginRatio = parseInt(e.target.value, 10) / 100;
    document.getElementById('safeMarginRatioVal').textContent = e.target.value;
  });
  document.getElementById('showSafeZoneGuideChk').addEventListener('change', e => shapeConfig.showSafeZoneGuide = e.target.checked);

  document.querySelectorAll('#flowModePolicyGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#flowModePolicyGroup .seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const policy = btn.dataset.policy;
      shapeConfig.flowModePolicy = policy;
      const lyricData = lyricsAnalyzer.getSceneAtTime(audioAnalyzer.getCurrentTime());
      if (document.getElementById('sceneOverrideChk').checked && lyricData && lyricData.scene) {
        lyricData.scene.manualOverride = policy === 'auto' ? null : { flowMode: policy };
      }
      lastSceneId = '';
    });
  });

  document.getElementById('sceneOverrideChk').addEventListener('change', e => {
    const lyricData = lyricsAnalyzer.getSceneAtTime(audioAnalyzer.getCurrentTime());
    if (!lyricData || !lyricData.scene) return;
    lyricData.scene.manualOverride = (e.target.checked && shapeConfig.flowModePolicy !== 'auto')
      ? { flowMode: shapeConfig.flowModePolicy }
      : null;
    lastSceneId = '';
  });

  document.getElementById('flowSpeedRange').addEventListener('input', e => {
    shapeConfig.flowSpeed = parseFloat(e.target.value);
    document.getElementById('flowSpeedVal').textContent = e.target.value;
  });
  document.getElementById('spawnIntervalRange').addEventListener('input', e => {
    shapeConfig.spawnInterval = parseFloat(e.target.value);
    document.getElementById('spawnIntervalVal').textContent = e.target.value;
  });
  document.getElementById('spiralTwistRange').addEventListener('input', e => {
    shapeConfig.spiralTwist = parseFloat(e.target.value);
    document.getElementById('spiralTwistVal').textContent = e.target.value;
  });

  document.getElementById('colorThemePresetSelect').addEventListener('change', e => {
    const val = e.target.value;
    shapeConfig.colorThemePreset = val;
    if (val !== 'auto' && planner.colorPresets[val]) {
      shapeConfig.gradientGraph.stops = JSON.parse(JSON.stringify(planner.colorPresets[val].stops));
      shapeConfig.gradientGraph.stops.forEach((st, idx) => {
        document.getElementById(`gradColor${idx}`).value = st.color;
        document.getElementById(`gradPos${idx}`).value = Math.round(st.pos * 100);
      });
      updateGradientBar();
    }
    lastSceneId = '';
  });

  for (let i = 0; i < 4; i++) {
    document.getElementById(`gradColor${i}`).addEventListener('input', e => {
      shapeConfig.colorThemePreset = 'custom';
      shapeConfig.gradientGraph.stops[i].color = e.target.value;
      updateGradientBar();
    });
    document.getElementById(`gradPos${i}`).addEventListener('input', e => {
      shapeConfig.colorThemePreset = 'custom';
      shapeConfig.gradientGraph.stops[i].pos = parseInt(e.target.value, 10) / 100;
      updateGradientBar();
    });
  }

  document.getElementById('gradientTypeSelect').addEventListener('change', e => shapeConfig.gradientGraph.type = e.target.value);
  document.getElementById('gradientCurveSelect').addEventListener('change', e => shapeConfig.gradientGraph.curve = e.target.value);

  document.getElementById('noiseGrainRange').addEventListener('input', e => {
    shapeConfig.noiseLayers.filmGrain = parseInt(e.target.value, 10) / 100;
    document.getElementById('noiseGrainVal').textContent = e.target.value;
  });
  document.getElementById('noiseOrganicRange').addEventListener('input', e => {
    shapeConfig.noiseLayers.organicFlow = parseInt(e.target.value, 10) / 100;
    document.getElementById('noiseOrganicVal').textContent = e.target.value;
  });
  document.getElementById('noisePaperRange').addEventListener('input', e => {
    shapeConfig.noiseLayers.paperFiber = parseInt(e.target.value, 10) / 100;
    document.getElementById('noisePaperVal').textContent = e.target.value;
  });
  document.getElementById('noiseScaleRange').addEventListener('input', e => {
    shapeConfig.noiseLayers.scale = parseFloat(e.target.value);
    document.getElementById('noiseScaleVal').textContent = e.target.value;
  });
  document.getElementById('noiseSpeedRange').addEventListener('input', e => {
    shapeConfig.noiseLayers.speed = parseFloat(e.target.value);
    document.getElementById('noiseSpeedVal').textContent = e.target.value;
  });
  document.getElementById('inkTrailRange').addEventListener('input', e => {
    shapeConfig.inkTrailAlpha = parseInt(e.target.value, 10) / 100;
    document.getElementById('inkTrailVal').textContent = e.target.value;
  });
  document.getElementById('audioColorShiftRange').addEventListener('input', e => {
    shapeConfig.audioColorShift = parseInt(e.target.value, 10) / 100;
    document.getElementById('audioColorShiftVal').textContent = e.target.value;
  });
  document.getElementById('autoSubtitleContrastChk').addEventListener('change', e => shapeConfig.autoSubtitleContrast = e.target.checked);

  document.getElementById('bassGainRange').addEventListener('input', e => {
    musicMapper.syncConfig.bassGain = parseFloat(e.target.value);
    document.getElementById('bassGainVal').textContent = e.target.value;
  });
  document.getElementById('bassThreshRange').addEventListener('input', e => {
    musicMapper.syncConfig.bassThreshold = parseFloat(e.target.value);
    document.getElementById('bassThreshVal').textContent = e.target.value;
  });
  document.getElementById('midGainRange').addEventListener('input', e => {
    musicMapper.syncConfig.midGain = parseFloat(e.target.value);
    document.getElementById('midGainVal').textContent = e.target.value;
  });
  document.getElementById('midSmoothRange').addEventListener('input', e => {
    musicMapper.syncConfig.midSmoothing = parseFloat(e.target.value);
    document.getElementById('midSmoothVal').textContent = e.target.value;
  });
  document.getElementById('trebleGainRange').addEventListener('input', e => {
    musicMapper.syncConfig.trebleGain = parseFloat(e.target.value);
    document.getElementById('trebleGainVal').textContent = e.target.value;
  });
  document.getElementById('trebleParticleRange').addEventListener('input', e => {
    musicMapper.syncConfig.trebleParticleGain = parseFloat(e.target.value);
    document.getElementById('trebleParticleVal').textContent = e.target.value;
  });
  document.getElementById('beatGainRange').addEventListener('input', e => {
    musicMapper.syncConfig.beatGain = parseFloat(e.target.value);
    document.getElementById('beatGainVal').textContent = e.target.value;
  });
  document.getElementById('beatSpawnLayerChk').addEventListener('change', e => musicMapper.syncConfig.beatSpawnLayer = e.target.checked);
  document.getElementById('beatCharPulseChk').addEventListener('change', e => musicMapper.syncConfig.beatCharPulse = e.target.checked);

  document.getElementById('styleLockPositiveInput').addEventListener('input', e => { promptBuilder.positiveLock = e.target.value; lastSceneId = ''; });
  document.getElementById('styleLockNegativeInput').addEventListener('input', e => { promptBuilder.negativeLock = e.target.value; lastSceneId = ''; });
  document.getElementById('seedBaseInput').addEventListener('input', e => { promptBuilder.seedBase = parseInt(e.target.value, 10) || 482910; lastSceneId = ''; });

  document.getElementById('copyScenePromptBtn').addEventListener('click', () => {
    const promptBox = document.getElementById('generatedPromptPreview');
    promptBox.select();
    navigator.clipboard.writeText(promptBox.value);
    document.getElementById('exportStatusText').textContent = '현재 장면 Z-Image Turbo 프롬프트가 클립보드에 복사되었습니다.';
  });

  document.getElementById('fpsSelect').addEventListener('change', e => playerRecorder.fps = parseInt(e.target.value, 10));
  document.getElementById('qualitySelect').addEventListener('change', e => playerRecorder.videoBitsPerSecond = parseInt(e.target.value, 10));

  document.getElementById('saveLocalPresetBtn').addEventListener('click', () => {
    if (shapeConfig.saveToLocalStorage()) {
      document.getElementById('exportStatusText').textContent = '현재 상세 설정값이 브라우저(localStorage)에 저장되었습니다!';
    }
  });

  document.getElementById('resetPresetBtn').addEventListener('click', () => {
    localStorage.removeItem(shapeConfig.storageKey);
    shapeConfig.resetToDefaults();
    updateGradientBar();
    document.getElementById('exportStatusText').textContent = '설정이 기본값으로 초기화되었습니다.';
  });
});
