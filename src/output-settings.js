export function outputFilename(value, extension) {
  const name = value.trim();
  if (!name || name.length > 180 || /[<>:"/\\|?*\x00-\x1f]/.test(name) || /[. ]$/.test(name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) return null;
  return name.toLowerCase().endsWith('.' + extension) ? name : `${name}.${extension}`;
}
