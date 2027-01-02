/**
 * 모바일 전용 엄선 레지스트리 (고퀄리티 풍경 7종 + 시네마틱 오버레이 2종)
 */
import { NarrativeSkyRenderer } from './narrative-sky.js';
import { AuroraCurtainRenderer } from './aurora-curtain.js';
import { ScenicLandscapeRenderer } from './scenic-landscape.js';
import { OceanWaveRenderer } from './ocean-wave.js';
import { MeteorShowerRenderer } from './meteor-shower.js';
import { CosmicNebulaRenderer } from './cosmic-nebula.js';
import { OrganicFlowerRenderer } from './organic-flower.js';
import { AtmosphereOverlayRenderer } from './atmosphere-overlay.js';
import { LyricOverlayRenderer } from './lyric-overlay.js';

export const RENDERERS = [
  NarrativeSkyRenderer,
  AuroraCurtainRenderer,
  ScenicLandscapeRenderer,
  OceanWaveRenderer,
  MeteorShowerRenderer,
  CosmicNebulaRenderer,
  OrganicFlowerRenderer,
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
