/**
 * src/renderer/base-renderer.js
 * 모든 비주얼 렌더러가 상속받는 표준 베이스 클래스
 * - 새 효과를 추가할 때 이 클래스를 상속받아 meta, getControlsSchema(), init(), render(), destroy()를 구현하면 됨
 */
export class BaseRenderer {
  static meta = {
    id: 'base',
    name: 'Base',
    layer: 'base', // 'base' | 'overlay'
  };

  static getControlsSchema() {
    return [];
  }

  init(ctx, store) {}

  onResize(width, height) {}

  render(ctx, state) {}

  destroy() {}

  /** 이미지를 캔버스에 비율 유지하며 꽉 채우거나(cover) 맞추기(contain) */
  drawImageFitted(ctx, img, width, height, mode = 'contain', scale = 1.0) {
    if (!img || !img.width || !img.height) return;
    const ratio =
      mode === 'cover'
        ? Math.max(width / img.width, height / img.height)
        : Math.min(width / img.width, height / img.height);
    const drawW = img.width * ratio * scale;
    const drawH = img.height * ratio * scale;
    const x = (width - drawW) / 2;
    const y = (height - drawH) / 2;
    ctx.drawImage(img, x, y, drawW, drawH);
  }
}
