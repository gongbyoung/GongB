/**
 * src/core/utils.js
 * 시간 포맷, SRT 파싱/생성, Easing, 색상 변환 등 공용 순수 함수 모음
 */

/** 초(sec) -> "MM:SS.d" (플레이바용) */
export function formatPlayTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

/** 초(sec) -> "HH:MM:SS,mmm" (SRT 표준 타임코드) */
export function formatSrtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

/** SRT 타임코드 문자열 -> 초(sec) */
export function parseSrtTimeToSec(tStr) {
  if (!tStr) return 0;
  const clean = tStr.trim().replace('.', ',');
  const parts = clean.split(':');
  let h = 0, m = 0, s = 0, ms = 0;

  if (parts.length === 3) {
    h = parseInt(parts[0], 10) || 0;
    m = parseInt(parts[1], 10) || 0;
    const secParts = parts[2].split(',');
    s = parseInt(secParts[0], 10) || 0;
    ms = parseInt(secParts[1], 10) || 0;
  } else if (parts.length === 2) {
    m = parseInt(parts[0], 10) || 0;
    const secParts = parts[1].split(',');
    s = parseInt(secParts[0], 10) || 0;
    ms = parseInt(secParts[1], 10) || 0;
  }
  return h * 3600 + m * 60 + s + ms / 1000;
}

/** BOM/CRLF/점(.) 타임코드까지 모두 호환되는 견고한 SRT 파서 */
export function parseSRT(rawText) {
  if (!rawText) return [];
  const clean = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = clean.trim().split(/\n\n+/);
  const results = [];

  blocks.forEach((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) return;

    const [startStr, endStr] = lines[timeIdx].split('-->');
    const start = parseSrtTimeToSec(startStr);
    const end = parseSrtTimeToSec(endStr);
    const text = lines.slice(timeIdx + 1).join(' ').trim();

    if (end > start && text) {
      results.push({ id: idx + 1, start, end, text });
    }
  });

  return results;
}

/** 자막 배열 -> SRT 문자열 생성 */
export function buildSRT(subtitles) {
  return subtitles
    .map((sub, i) => `${i + 1}\n${formatSrtTime(sub.start)} --> ${formatSrtTime(sub.end)}\n${sub.text}\n`)
    .join('\n');
}

/** Cubic Ease-Out (부드러운 감속) */
export function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

/** HEX(#rrggbb) -> "r, g, b" */
export function hexToRgbString(hex) {
  const clean = (hex || '#ffffff').replace('#', '');
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r}, ${g}, ${b}`;
}

/** 토스트 메시지 표시 헬퍼 */
export function showToast(msg, durationMs = 2200) {
  const el = document.getElementById('toastMsg');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), durationMs);
}
