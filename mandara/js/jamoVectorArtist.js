/**
 * [아티스트 자모 벡터 조형 엔진] js/jamoVectorArtist.js
 * 역할: 브라우저의 정직한 시스템 폰트(fillText) 대신, 한글 자음·모음을
 *       1) 건축 모노라인(이중 평행선 + 꼭짓점 매듭),
 *       2) 한옥 창살 기하학,
 *       3) 동양 붓끝 테이퍼 곡선,
 *       4) 별자리 노드 & 점선 궤도,
 *       5) 해체주의 면 분할 스타일의 순수 벡터 스트로크로 재구성해 그립니다.
 */
window.MandalaApp = window.MandalaApp || {};

class JamoVectorArtist {
  constructor() {
    // 각 자음·모음을 정규화 좌표([0~1, 0~1])의 기하학 스트로크 경로로 정의
    // type: 'line' [x1,y1,x2,y2] | 'circle' [cx,cy,r] | 'arc' [cx,cy,r,start,end] | 'curve' [x1,y1,cx,cy,x2,y2]
    this.glyphPaths = {
      'ㄱ': [
        { type: 'line', pts: [0.15, 0.22, 0.85, 0.22] },
        { type: 'line', pts: [0.85, 0.22, 0.85, 0.85] }
      ],
      'ㄲ': [
        { type: 'line', pts: [0.10, 0.22, 0.44, 0.22] },
        { type: 'line', pts: [0.44, 0.22, 0.44, 0.85] },
        { type: 'line', pts: [0.56, 0.22, 0.90, 0.22] },
        { type: 'line', pts: [0.90, 0.22, 0.90, 0.85] }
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
      ]
    };
  }

  /**
   * 단일 자음/모음 토큰을 아티스트 스타일의 기하학 벡터 조형으로 렌더링
   */
  drawArtisticJamo(ctx, token, size, options) {
    const {
      artStyle = 'arch_monoline',
      strokeWidth = 1.8,
      doubleOffset = 4,
      colorHex = '#f8fafc',
      accentHex = '#c86d51'
    } = options;

    const strokes = this.glyphPaths[token] || this.glyphPaths['ㅇ'];
    const half = size / 2;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 스타일별 렌더링 분기
    if (artStyle === 'hanok_lattice') {
      // 한옥 창살 기하학: 외곽 미세 사각/팔각 격자 프레임 + 내부 직각 획
      ctx.strokeStyle = this._alpha(colorHex, 0.25);
      ctx.lineWidth = Math.max(0.7, strokeWidth * 0.45);
      ctx.strokeRect(-half, -half, size, size);
      ctx.beginPath();
      ctx.moveTo(-half, 0); ctx.lineTo(half, 0);
      ctx.moveTo(0, -half); ctx.lineTo(0, half);
      ctx.stroke();
    } else if (artStyle === 'deconstructed_shard') {
      // 해체주의 면 분할: 반투명 기하학 삼각면 배경
      ctx.fillStyle = this._alpha(accentHex, 0.16);
      ctx.beginPath();
      ctx.moveTo(-half * 0.8, -half * 0.6);
      ctx.lineTo(half * 0.9, -half * 0.2);
      ctx.lineTo(0, half * 0.9);
      ctx.closePath();
      ctx.fill();
    } else if (artStyle === 'constellation_node') {
      // 별자리 궤도 점선 원
      ctx.save();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = this._alpha(colorHex, 0.32);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 메인 자모 벡터 획 그리기
    this._renderStrokeSet(ctx, strokes, size, colorHex, strokeWidth, artStyle);

    // 건축 모노라인 이중 평행선 효과
    if (artStyle === 'arch_monoline' && doubleOffset > 0) {
      ctx.save();
      ctx.translate(doubleOffset, doubleOffset);
      this._renderStrokeSet(ctx, strokes, size, accentHex, Math.max(0.7, strokeWidth * 0.55), 'thin');
      ctx.restore();
    }

    ctx.restore();
  }

  _renderStrokeSet(ctx, strokes, size, colorHex, strokeWidth, artStyle) {
    const half = size / 2;
    ctx.strokeStyle = this._alpha(colorHex, 0.88);
    ctx.fillStyle = this._alpha(colorHex, 0.92);
    ctx.lineWidth = strokeWidth;

    for (const st of strokes) {
      if (st.type === 'line') {
        const [nx1, ny1, nx2, ny2] = st.pts;
        const x1 = (nx1 - 0.5) * size;
        const y1 = (ny1 - 0.5) * size;
        const x2 = (nx2 - 0.5) * size;
        const y2 = (ny2 - 0.5) * size;

        if (artStyle === 'calligraphy_taper') {
          // 붓끝 테이퍼: 시작점은 굵고 끝점은 가늘어지는 다각형 붓획
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const px = (-dy / len) * (strokeWidth * 1.45);
          const py = (dx / len) * (strokeWidth * 1.45);

          ctx.beginPath();
          ctx.moveTo(x1 + px, y1 + py);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x1 - px, y1 - py);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          // 건축 모노라인 & 별자리 스타일은 꼭짓점에 미세 노드 점 추가
          if (artStyle === 'arch_monoline' || artStyle === 'constellation_node') {
            const nodeR = artStyle === 'constellation_node' ? strokeWidth * 1.6 : strokeWidth * 1.1;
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
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        if (artStyle === 'constellation_node' || artStyle === 'arch_monoline') {
          ctx.beginPath();
          ctx.arc(cx, cy, strokeWidth * 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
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
