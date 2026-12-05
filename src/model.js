export const WIDTH = 224, HEIGHT = 32;
export const DEFAULT_FIELDS = Object.freeze({ start: '\u5965\u4f53\u4e1c\u95e8', route: '124', upper: '\u533a\u95f4', lower: '\u52a0\u8f66', end: '\u795e\u6b66\u95e8' });
export const REGIONS = Object.freeze([
  { key: 'start', label: '\u8d77\u70b9', x: 0, y: 0, width: 80, height: 32, size: 27, fit: true },
  { key: 'route', label: '\u7ebf\u8def\u53f7', x: 80, y: 0, width: 32, height: 32, size: 24, align: 'left' },
  { key: 'upper', label: '\u4e0a\u65b9\u6587\u5b57', x: 112, y: 0, width: 32, height: 16, size: 16 },
  { key: 'lower', label: '\u4e0b\u65b9\u6587\u5b57', x: 112, y: 16, width: 32, height: 16, size: 16 },
  { key: 'end', label: '\u7ec8\u70b9', x: 144, y: 0, width: 80, height: 32, size: 27 }
]);
export function normalizeText(value) { return String(value ?? '').replace(/\r\n|[\r\n]/g, ' '); }
