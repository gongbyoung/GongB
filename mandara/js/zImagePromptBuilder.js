/**
 * [모듈 4] js/zImagePromptBuilder.js
 */
window.MandalaApp = window.MandalaApp || {};

class ZImagePromptBuilder {
  constructor() {
    this.positiveLock = 'minimalist geometric still, clean vector primitives, architectural negative space, fine art composition';
    this.negativeLock = 'organic photo, 3d render, messy texture, chaotic clutter, embedded text, watermark';
    this.seedBase = 482910;
  }

  buildScenePrompt(scene, plan, shapeConfig) {
    if (!scene || !plan) return '';

    const shapeHint = plan.selectedShape ? plan.selectedShape.promptHint : 'balanced geometric primitives';
    const patternHint = plan.selectedPattern ? `, layered with ${plan.selectedPattern.promptHint}` : '';
    const jamoHint = `Korean jamo geometric art (${shapeConfig.jamoArtStyle}, ${shapeConfig.jamoLayout})`;
    const colorHint = `${plan.activeColorPreset.name} palette (${plan.activeColorPreset.stops.map(s => s.color).join(' to ')})`;
    const marginHint = `clean empty ${shapeConfig.safeMarginZone} negative space (${Math.round(shapeConfig.safeMarginRatio * 100)}% margin) for typography`;
    const flowHint = plan.effectiveMode === 'expand'
      ? 'centrifugal radiating expansion'
      : (plan.effectiveMode === 'vanish' ? 'centripetal inward convergence' : 'centered monolithic stillness');

    return `${this.positiveLock}, ${shapeHint}${patternHint}, ${jamoHint}, ${flowHint}, ${colorHint}, ${marginHint}`;
  }

  exportProjectPackage(projectMeta, globalConfig, scenes, planner, shapeConfig) {
    const sceneRecords = scenes.map((sc, idx) => {
      const plan = planner.planScene(sc, { moodVibe: 'calm' }, globalConfig);
      return {
        sceneId: sc.sceneId,
        startTime: sc.startTime,
        endTime: sc.endTime,
        lyricText: sc.lyricText,
        jamoProfile: {
          dominantConsonants: sc.jamoProfile.dominantConsonants,
          dominantVowels: sc.jamoProfile.dominantVowels,
          axisDirection: sc.jamoProfile.axisDirection,
          strokeGeometry: sc.jamoProfile.strokeGeometry
        },
        overallForm: {
          shapeAsset: plan.selectedShape ? plan.selectedShape.file : null,
          patternAsset: plan.selectedPattern ? plan.selectedPattern.file : null,
          shapeWeight: shapeConfig.shapeWeight,
          shapeScale: shapeConfig.shapeScale,
          patternOpacity: shapeConfig.patternOpacity,
          skeletonStyle: shapeConfig.skeletonStyle,
          skeletonOpacity: shapeConfig.skeletonOpacity,
          jamoArtStyle: shapeConfig.jamoArtStyle,
          jamoLayout: shapeConfig.jamoLayout,
          jamoWeight: shapeConfig.jamoWeight,
          symmetry: shapeConfig.symmetry,
          layers: shapeConfig.layers
        },
        flowMode: {
          effectiveMode: plan.effectiveMode,
          manualOverride: sc.manualOverride
        },
        coloring: {
          preset: plan.colorPresetKey,
          gradientGraph: shapeConfig.gradientGraph,
          noiseLayers: shapeConfig.noiseLayers
        },
        zImageTurbo: {
          prompt: this.buildScenePrompt(sc, plan, shapeConfig),
          negativePrompt: this.negativeLock,
          seed: this.seedBase + idx,
          steps: 8,
          cfg: 1.5
        },
        charTimings: sc.charTimings
      };
    });

    return { projectMeta, globalConfig, scenes: sceneRecords };
  }
}

window.MandalaApp.ZImagePromptBuilder = ZImagePromptBuilder;
