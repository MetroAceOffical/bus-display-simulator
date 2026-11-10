import { WIDTH, HEIGHT, REGIONS, normalizeText } from './model.js';

export const SCALE = 6, BORDER = 16;
const fonts = { song: '"SimSun", "Songti SC", serif', hei: '"SimHei", "PingFang SC", sans-serif' };

// Rasterize each field separately so that no glyph can affect a neighbouring region.
export function renderSign(canvas, fields, options = {}) {
  canvas.width = WIDTH * SCALE + BORDER * 2;
  canvas.height = HEIGHT * SCALE + BORDER * 2;
  const ctx = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  mask.width = WIDTH; mask.height = HEIGHT;
  const m = mask.getContext('2d', { willReadFrequently: true });
  const overflow = [];
  for (const r of REGIONS) {
    const text = normalizeText(fields[r.key]);
    if (!text) continue;
    m.save();
    m.beginPath(); m.rect(r.x, r.y, r.width, r.height); m.clip();
    m.font = `${r.size}px ${r.key === 'route' ? 'Arial, sans-serif' : (fonts[options.font] || fonts.song)}`;
    m.textBaseline = 'middle';
    const natural = m.measureText(text).width;
    // The reference's fixed-width route digits are narrow; other non-fitting regions clip.
    const baseScale = r.key === 'route' ? 0.68 : 1;
    const width = natural * baseScale;
    const factor = r.fit && width > r.width ? r.width / width : 1;
    if (width > r.width + 0.01) overflow.push({ key: r.key, label: r.label, fitted: !!r.fit });
    const finalWidth = width * factor;
    const x = r.align === 'left' ? r.x : r.x + (r.width - finalWidth) / 2;
    m.translate(x, r.y + r.height / 2); m.scale(baseScale * factor, 1);
    m.fillStyle = '#fff'; m.fillText(text, 0, 0);
    m.restore();
  }
  const pixels = m.getImageData(0, 0, WIDTH, HEIGHT).data;
  ctx.fillStyle = '#191919'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1e1e1e'; ctx.fillRect(BORDER, BORDER, WIDTH * SCALE, HEIGHT * SCALE);
  for (const r of REGIONS) for (let y = r.y; y < r.y + r.height; y++) for (let x = r.x; x < r.x + r.width; x++) {
    const lit = pixels[(y * WIDTH + x) * 4 + 3] >= 100 || (r.key !== 'route' && x > r.x && pixels[(y * WIDTH + x - 1) * 4 + 3] >= 160);
    ctx.fillStyle = lit ? '#ffff28' : '#50503c';
    const px = BORDER + x * SCALE + 1, py = BORDER + y * SCALE + 2;
    ctx.fillRect(px + 1, py, 2, 4); ctx.fillRect(px, py + 1, 4, 2);
  }
  return overflow;
}
