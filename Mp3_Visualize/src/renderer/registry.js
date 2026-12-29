/**
 * src/renderer/registry.js
 * 뮤직비디오 실전용 베이스 모드 + 캘리그라피/키네틱 자막 오버레이 등록
 */
import { PolarReactorRenderer } from './polar-reactor.js';
import { SpectrumRenderer } from './spectrum.js';
import { PaintWipeRenderer } from './paint-wipe.js';
import { ReactiveRenderer } from './reactive.js';
import { RhythmHighwayRenderer } from './rhythm-highway.js';
import { SkyCloudRenderer } from './sky-cloud.js';
import { NarrativeSkyRenderer } from './narrative-sky.js';
import { KeyboardLyricRenderer } from './keyboard-lyric.js';
import { MeteorShowerRenderer } from './meteor-shower.js';
import { AuroraCurtainRenderer } from './aurora-curtain.js';
import { FluidInkRenderer } from './fluid-ink.js';
import { MatrixPadRenderer } from './matrix-pad.js';
import { OceanWaveRenderer } from './ocean-wave.js';
import { CosmicNebulaRenderer } from './cosmic-nebula.js';
import { FireworksRenderer } from './fireworks.js';
import { OrganicFlowerRenderer } from './organic-flower.js';
import { InfiniteMandalaRenderer } from './infinite-mandala.js';
import { ScenicLandscapeRenderer } from './scenic-landscape.js';
import { JsAllInOneRenderer } from './js-all-in-one.js';
import { ThreeTypoMotionRenderer } from './three-typo-motion.js';
import { AtmosphereOverlayRenderer } from './atmosphere-overlay.js';
import { LyricOverlayRenderer } from './lyric-overlay.js';

export const RENDERERS = [
  PolarReactorRenderer,
  SpectrumRenderer,
  PaintWipeRenderer,
  ReactiveRenderer,
  RhythmHighwayRenderer,
  SkyCloudRenderer,
  NarrativeSkyRenderer,
  KeyboardLyricRenderer,
  MeteorShowerRenderer,
  AuroraCurtainRenderer,
  FluidInkRenderer,
  MatrixPadRenderer,
  OceanWaveRenderer,
  CosmicNebulaRenderer,
  FireworksRenderer,
  OrganicFlowerRenderer,
  InfiniteMandalaRenderer,
  ScenicLandscapeRenderer,
  JsAllInOneRenderer,
  ThreeTypoMotionRenderer,
  AtmosphereOverlayRenderer,
  LyricOverlayRenderer,
];

export function getBaseRenderers() {
  return RENDERERS.filter((Cls) => Cls.meta.layer === 'base');
}

export function getOverlayRenderers() {
  return RENDERERS.filter((Cls) => Cls.meta.layer === 'overlay');
}

export function getRendererById(id) {
  return RENDERERS.find((Cls) => Cls.meta.id === id) || null;
}
