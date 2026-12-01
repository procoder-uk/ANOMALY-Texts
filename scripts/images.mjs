/** Reads the type signature and pixel dimensions of a supported image, or null when they disagree. */
export function imageInfo(file, b) {
  const ascii = (offset, text) => b.length >= offset + text.length && b.toString('latin1', offset, offset + text.length) === text;
  const extension = file.split('.').pop().toLowerCase();
  if (extension === 'png') {
    if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47 || b.readUInt32BE(4) !== 0x0d0a1a0a || !ascii(12, 'IHDR')) return null;
    return {width: b.readUInt32BE(16), height: b.readUInt32BE(20)};
  }
  if (extension === 'gif') {
    if (b.length < 10 || !(ascii(0, 'GIF87a') || ascii(0, 'GIF89a'))) return null;
    return {width: b.readUInt16LE(6), height: b.readUInt16LE(8)};
  }
  if (extension === 'jpg' || extension === 'jpeg') {
    if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker === 0xff) {i++; continue;}
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {i += 2; continue;}
      // Start-of-frame markers carry the dimensions.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return {width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5)};
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
    return null;
  }
  if (extension === 'webp') {
    if (b.length < 30 || !ascii(0, 'RIFF') || !ascii(8, 'WEBP')) return null;
    if (ascii(12, 'VP8 ')) return {width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff};
    if (ascii(12, 'VP8L')) {
      const bits = b.readUInt32LE(21);
      return {width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1};
    }
    if (ascii(12, 'VP8X')) return {width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1};
    return null;
  }
  return null;
}
