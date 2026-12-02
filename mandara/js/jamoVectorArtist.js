/**
 * [아티스트 자모 벡터 조형 엔진] js/jamoVectorArtist.js
 * 역할: 한글 자음·모음을 전서체 추상 곡선, 건축 모노라인, 붓끝 비백 테이퍼 등
 *       예술적으로 변형(Deform)된 벡터 조형 + 부드러운 그림자(Shadow Blur)로 렌더링합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class JamoVectorArtist {
  constructor() {
    this.glyphPaths = {
      'ㄱ': [
        { type: 'line', pts: [0.15, 0.22, 0.85, 0.22] },
        { type: 'line', pts: [0.85, 0.22, 0.85, 0.85] }
      ],
      'ㄴ': [
        { type: 'line', pts: [0.18, 0.18, 0.18, 0.82] },
        { type: 'line', pts: [0.18, 0.82, 0.86, 0.82] }
      ],
      'ㄷ': [
        { type: 'line', pts: [0.20, 0.20, 0.84, 0.20] },
        { type: 'line', pts: [0.20, 0.20, 0.20, 0.82] },
        { type: 'line', pts: [0.20, 0.82, 0.84, 0.82] }
      ],
      'ㄹ': [
        { type: 'line', pts: [0.18, 0.18, 0.82, 0.18] },
        { type: 'line', pts: [0.82, 0.18, 0.82, 0.50] },
        { type: 'line', pts: [0.18, 0.50, 0.82, 0.50] },
        { type: 'line', pts: [0.18, 0.50, 0.18, 0.84] },
        { type: 'line', pts: [0.18, 0.84, 0.84, 0.84] }
      ],
      'ㅁ': [
        { type: 'line', pts: [0.20, 0.20, 0.80, 0.20] },
        { type: 'line', pts: [0.80, 0.20, 0.80, 0.80] },
        { type: 'line', pts: [0.80, 0.80, 0.20, 0.80] },
        { type: 'line', pts: [0.20, 0.80, 0.20, 0.20] }
      ],
      'ㅂ': [
        { type: 'line', pts: [0.22, 0.16, 0.22, 0.84] },
        { type: 'line', pts: [0.78, 0.16, 0.78, 0.84] },
        { type: 'line', pts: [0.22, 0.50, 0.78, 0.50] },
        { type: 'line', pts: [0.22, 0.84, 0.78, 0.84] }
      ],
      'ㅅ': [
        { type: 'line', pts: [0.50, 0.18, 0.16, 0.84] },
        { type: 'line', pts: [0.50, 0.42, 0.84, 0.84] }
      ],
      'ㅇ': [
        { type: 'circle', pts: [0.50, 0.50, 0.34] }
      ],
      'ㅈ': [
        { type: 'line', pts: [0.16, 0.22, 0.84, 0.22] },
        { type: 'line', pts: [0.50, 0.22, 0.16, 0.84] },
        { type: 'line', pts: [0.50, 0.44, 0.84, 0.84] }
      ],
      'ㅊ': [
        { type: 'line', pts: [0.36, 0.12, 0.64, 0.12] },
        { type: 'line', pts: [0.16, 0.28, 0.84, 0.28] },
        { type: 'line', pts: [0.50, 0.28, 0.16, 0.86] },
        { type: 'line', pts: [0.50, 0.48, 0.84, 0.86] }
      ],
      'ㅋ': [
        { type: 'line', pts: [0.18, 0.20, 0.84, 0.20] },
        { type: 'line', pts: [0.18, 0.50, 0.84, 0.50] },
        { type: 'line', pts: [0.84, 0.20, 0.84, 0.84] }
      ],
      'ㅌ': [
        { type: 'line', pts: [0.20, 0.20, 0.84, 0.20] },
        { type: 'line', pts: [0.20, 0.50, 0.80, 0.50] },
        { type: 'line', pts: [0.20, 0.82, 0.84, 0.82] },
        { type: 'line', pts: [0.20, 0.20, 0.20, 0.82] }
      ],
      'ㅍ': [
        { type: 'line', pts: [0.16, 0.22, 0.84, 0.22] },
        { type: 'line', pts: [0.34, 0.22, 0.34, 0.80] },
        { type: 'line', pts: [0.66, 0.22, 0.66, 0.80] },
        { type: 'line', pts: [0.16, 0.80, 0.84, 0.80] }
      ],
      'ㅎ': [
        { type: 'line', pts: [0.38, 0.12, 0.62, 0.12] },
        { type: 'line', pts: [0.16, 0.26, 0.84, 0.26] },
        { type: 'circle', pts: [0.50, 0.62, 0.26] }
      ],
      // 모음
      'ㅏ': [
        { type: 'line', pts: [0.36, 0.12, 0.36, 0.88] },
        { type: 'line', pts: [0.36, 0.50, 0.78, 0.50] }
      ],
      'ㅑ': [
        { type: 'line', pts: [0.36, 0.12, 0.36, 0.88] },
        { type: 'line', pts: [0.36, 0.36, 0.78, 0.36] },
        { type: 'line', pts: [0.36, 0.64, 0.78, 0.64] }
      ],
      'ㅓ': [
        { type: 'line', pts: [0.64, 0.12, 0.64, 0.88] },
        { type: 'line', pts: [0.22, 0.50, 0.64, 0.50] }
      ],
      'ㅕ': [
        { type: 'line', pts: [0.64, 0.12, 0.64, 0.88] },
        { type: 'line', pts: [0.22, 0.36, 0.64, 0.36] },
        { type: 'line', pts: [0.22, 0.64, 0.64, 0.64] }
      ],
      'ㅗ': [
        { type: 'line', pts: [0.50, 0.24, 0.50, 0.66] },
        { type: 'line', pts: [0.12, 0.66, 0.88, 0.66] }
      ],
      'ㅛ': [
        { type: 'line', pts: [0.36, 0.24, 0.36, 0.66] },
        { type: 'line', pts: [0.64, 0.24, 0.64, 0.66] },
        { type: 'line', pts: [0.12, 0.66, 0.88, 0.66] }
      ],
      'ㅜ': [
        { type: 'line', pts: [0.12, 0.34, 0.88, 0.34] },
        { type: 'line', pts: [0.50, 0.34, 0.50, 0.76] }
      ],
      'ㅠ': [
        { type: 'line', pts: [0.12, 0.34, 0.88, 0.34] },
        { type: 'line', pts: [0.36, 0.34, 0.36, 0.76] },
        { type: 'line', pts: [0.64, 0.34, 0.64, 0.76] }
      ],
      'ㅡ': [
        { type: 'line', pts: [0.10, 0.50, 0.90, 0.50] }
      ],
      'ㅣ': [
        { type: 'line', pts: [0.50, 0.10, 0.50, 0.90] }
      ],
      'ㅐ': [
        { type: 'line', pts: [0.30, 0.14, 0.30, 0.86] },
        { type: 'line', pts: [0.30, 0.50, 0.68, 0.50] },
        { type: 'line', pts: [0.68, 0.14, 0.68, 0.86] }
      ],
      'ㅔ': [
        { type: 'line', pts: [0.24, 0.50, 0.54, 0.50] },
        { type: 'line', pts: [0.54, 0.14, 0.54, 0.86] },
        { type: 'line', pts: [0.76, 0.14, 0.76, 0.86] }
      ],
      'ㅢ': [
        { type: 'line', pts: [0.14, 0.68, 0.76, 0.68] },
        { type: 'line', pts: [0.76, 0.16, 0.76, 0.84] }
      ],
      'ㅚ': [
        { type: 'line', pts: [0.40, 0.24, 0.40, 0.66] },
        { type: 'line', pts: [0.12, 0.66, 0.66, 0.66] },
        { type: 'line', pts: [0.78, 0.14, 0.78, 0.86] }
      ],
      'ㅟ': [
        { type: 'line', pts: [0.12, 0.34, 0.66, 0.34] },
        { type: 'line', pts: [0.40, 0.34, 0.40, 0.76] },
        { type: 'line', pts: [0.78, 0.14, 0.78, 0.86] }
      ],
      'ㅘ': [
        { type: 'line', pts: [0.38, 0.24, 0.38, 0.66] },
        { type: 'line', pts: [0.12, 0.66, 0.64, 0.66] },
        { type: 'line', pts: [0.72, 0.14, 0.72, 0.86] },
        { type: 'line', pts: [0.72, 0.50, 0.90, 0.50] }
      ],
      'ㅝ': [
        { type: 'line', pts: [0.12, 0.34, 0.64, 0.34] },
        { type: 'line', pts: [0.38, 0.34, 0.38, 0.76] },
        { type: 'line', pts: [0.80, 0.14, 0.80, 0.86] },
        { type: 'line', pts: [0.58, 0.50, 0.80, 0.50] }
      ]
    };
  }

  drawArtisticJamo(ctx, token, size, options) {
    const {
      artStyle = 'seal_abstract',
      deformAmount = 0.55,
      shadowBlur = 14,
      strokeWidth = 1.6,
      doubleOffset = 5,
      colorHex = '#f8fafc',
      accentHex = '#c86d51',
      isPrimaryFocus = false
    } = options;

    const strokes = this.glyphPaths[token] || this.glyphPaths['ㅇ'];
    const half = size / 2;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 은은한 그림자/잔상 발광 효과 적용 (사용자 요청: 자음이 약간 그림자처럼 나오는 느낌 강화)
    if (shadowBlur > 0) {
      ctx.shadowColor = isPrimaryFocus ? this._alpha(accentHex, 0.75) : 'rgba(0, 0, 0, 0.68)';
      ctx.shadowBlur = isPrimaryFocus ? shadowBlur * 1.4 : shadowBlur;
      ctx.shadowOffsetX = doubleOffset * 0.6;
      ctx.shadowOffsetY = doubleOffset * 0.8;
    }

    // 예술 변형률(deformAmount)에 따른 종횡비·전단(Shear) 기하 왜곡
    if (deformAmount > 0.01) {
      const stretchX = 1.0 - deformAmount * 0.24;
      const stretchY = 1.0 + deformAmount * 0.28;
      const skewX = (artStyle === 'seal_abstract' || artStyle === 'calligraphy_taper')
        ? -deformAmount * 0.18
        : deformAmount * 0.08;
      ctx.transform(stretchX, 0, skewX, stretchY, 0, 0);
    }

    if (artStyle === 'hanok_lattice') {
      ctx.strokeStyle = this._alpha(colorHex, 0.22);
      ctx.lineWidth = Math.max(0.6, strokeWidth * 0.45);
      ctx.strokeRect(-half, -half, size, size);
      ctx.beginPath();
      ctx.moveTo(-half, 0); ctx.lineTo(half, 0);
      ctx.moveTo(0, -half); ctx.lineTo(0, half);
      ctx.stroke();
    } else if (artStyle === 'deconstructed_shard') {
      ctx.fillStyle = this._alpha(accentHex, 0.15);
      ctx.beginPath();
      ctx.moveTo(-half * 0.85, -half * 0.55);
      ctx.lineTo(half * 0.92, -half * 0.25);
      ctx.lineTo(0, half * 0.95);
      ctx.closePath();
      ctx.fill();
    } else if (artStyle === 'constellation_node') {
      ctx.save();
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = this._alpha(colorHex, 0.30);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.95, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 1차: 그림자 실루엣 레이어 (살짝 어긋나게 깔려 깊이감 형성)
    if (doubleOffset > 0) {
      ctx.save();
      ctx.translate(doubleOffset, doubleOffset * 1.15);
      this._renderStrokeSet(ctx, strokes, size, '#090d16', strokeWidth * 1.15, artStyle, deformAmount, 0.36);
      ctx.restore();
    }

    // 2차: 메인 변형 스트로크
    const mainAlpha = isPrimaryFocus ? 0.95 : 0.72;
    this._renderStrokeSet(ctx, strokes, size, isPrimaryFocus ? accentHex : colorHex, strokeWidth, artStyle, deformAmount, mainAlpha);

    // 3차: 건축/전서체 보조 세선
    if ((artStyle === 'arch_monoline' || artStyle === 'seal_abstract') && doubleOffset > 0) {
      ctx.save();
      ctx.translate(-doubleOffset * 0.45, -doubleOffset * 0.45);
      this._renderStrokeSet(ctx, strokes, size, accentHex, Math.max(0.6, strokeWidth * 0.5), 'thin', deformAmount, 0.42);
      ctx.restore();
    }

    ctx.restore();
  }

  _renderStrokeSet(ctx, strokes, size, colorHex, strokeWidth, artStyle, deformAmount, alpha) {
    ctx.strokeStyle = this._alpha(colorHex, alpha);
    ctx.fillStyle = this._alpha(colorHex, alpha);
    ctx.lineWidth = strokeWidth;

    for (let idx = 0; idx < strokes.length; idx++) {
      const st = strokes[idx];
      if (st.type === 'line') {
        const [nx1, ny1, nx2, ny2] = st.pts;
        const x1 = (nx1 - 0.5) * size;
        const y1 = (ny1 - 0.5) * size;
        const x2 = (nx2 - 0.5) * size;
        const y2 = (ny2 - 0.5) * size;

        if (artStyle === 'seal_abstract') {
          // 전서체·추상 기하 변형: 직선을 유려한 베지어 곡선 + 끝단 고리 매듭으로 변형
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const bend = (idx % 2 === 0 ? 1 : -1) * deformAmount * 0.26;
          const cx = mx - dy * bend;
          const cy = my + dx * bend;

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(cx, cy, x2, y2);
          ctx.stroke();

          // 전서체 끝단 미세 원형 고리 장식
          ctx.beginPath();
          ctx.arc(x2, y2, strokeWidth * 1.15, 0, Math.PI * 2);
          ctx.stroke();
        } else if (artStyle === 'calligraphy_taper') {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const px = (-dy / len) * (strokeWidth * 1.45);
          const py = (dx / len) * (strokeWidth * 1.45);

          ctx.beginPath();
          ctx.moveTo(x1 + px, y1 + py);
          ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + deformAmount * 4, x2, y2);
          ctx.lineTo(x1 - px, y1 - py);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          if (artStyle === 'arch_monoline' || artStyle === 'constellation_node') {
            const nodeR = artStyle === 'constellation_node' ? strokeWidth * 1.5 : strokeWidth * 1.05;
            ctx.beginPath();
            ctx.arc(x1, y1, nodeR, 0, Math.PI * 2);
            ctx.arc(x2, y2, nodeR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (st.type === 'circle') {
        const [ncx, ncy, nr] = st.pts;
        const cx = (ncx - 0.5) * size;
        const cy = (ncy - 0.5) * size;
        const r = nr * size;

        ctx.beginPath();
        if (artStyle === 'seal_abstract' && deformAmount > 0.2) {
          // 정원 대신 예술적인 타원·이중 고리로 변형
          ctx.ellipse(cx, cy, r * (1 - deformAmount * 0.18), r * (1 + deformAmount * 0.15), 0.25, 0, Math.PI * 2);
        } else {
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
    }
  }

  _alpha(hex, a) {
    const clean = (hex || '#ffffff').replace('#', '');
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a))})`;
  }
}

window.MandalaApp.JamoVectorArtist = JamoVectorArtist;
