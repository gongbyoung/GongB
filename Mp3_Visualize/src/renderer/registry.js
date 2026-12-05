/**
 * src/renderer/registry.js
 * 렌더러 플러그인 등록부
 * - 새로운 비주얼 모드나 오버레이를 만들면 이 배열에 1줄만 추가하면 UI·루프·녹화가 자동 연결됨
 */
import { PolarReactorRenderer } from './polar-reactor.js';
import { PaintWipeRenderer } from './paint-wipe.js';
import { ReactiveRenderer } from './reactive.js';
import { SpectrumRenderer } from './spectrum.js';
import { LyricOverlayRenderer } from './lyric-overlay.js';

export const RENDERERS = [
  PolarReactorRenderer,
  PaintWipeRenderer,
  ReactiveRenderer,
  SpectrumRenderer,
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
