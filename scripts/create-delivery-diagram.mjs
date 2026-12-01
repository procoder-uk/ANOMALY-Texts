// Deterministic authored illustration of content delivery. It contains no recorded data.
import fs from 'node:fs/promises';
import zlib from 'node:zlib';
const w = 640, h = 240;
const pixels = Buffer.alloc(h * (w * 3 + 1));
const dark = [16, 16, 18], panel = [28, 28, 32], orange = [255, 121, 0], grey = [160, 160, 165];
function point(x, y, c) {if (x < 0 || y < 0 || x >= w || y >= h) return; pixels.set(c, y * (w * 3 + 1) + 1 + x * 3);}
function box(x1, y1, x2, y2, c) {for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) point(x, y, c);}
function frame(x1, y1, x2, y2, c) {box(x1, y1, x2, y1 + 2, c); box(x1, y2 - 2, x2, y2, c); box(x1, y1, x1 + 2, y2, c); box(x2 - 2, y1, x2, y2, c);}
function arrow(x1, x2, y) {box(x1, y - 2, x2, y + 2, orange); for (let d = 0; d < 14; d++) box(x2 - d, y - d, x2 - d + 2, y + d, orange);}
box(0, 0, w - 1, h - 1, dark);
// A document, a web server and a phone, joined from left to right.
box(40, 60, 150, 180, panel); frame(40, 60, 150, 180, grey);
for (let y = 82; y <= 154; y += 18) box(58, y, 132, y + 5, grey);
box(260, 70, 380, 170, panel); frame(260, 70, 380, 170, grey);
for (let y = 86; y <= 146; y += 30) {box(276, y, 364, y + 14, dark); box(284, y + 5, 290, y + 9, orange);}
box(500, 40, 590, 200, panel); frame(500, 40, 590, 200, orange);
box(512, 58, 578, 170, dark); box(532, 182, 558, 187, grey);
for (let d = 0; d < 20; d++) {point(527 + d, 112 + d, orange); point(527 + d, 113 + d, orange); point(527 + d, 114 + d, orange);}
for (let d = 0; d < 34; d++) {point(546 + d * 0.6 | 0, 131 - d, orange); point(546 + d * 0.6 | 0, 132 - d, orange); point(546 + d * 0.6 | 0, 133 - d, orange);}
arrow(170, 240, 120); arrow(400, 480, 120);
function crc(bytes) {let c = 0xffffffff; for (const b of bytes) {c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);} return (c ^ 0xffffffff) >>> 0;}
function chunk(type, data) {const name = Buffer.from(type), length = Buffer.alloc(4), sum = Buffer.alloc(4); length.writeUInt32BE(data.length); sum.writeUInt32BE(crc(Buffer.concat([name, data]))); return Buffer.concat([length, name, data, sum]);}
const header = Buffer.alloc(13); header.writeUInt32BE(w); header.writeUInt32BE(h, 4); header[8] = 8; header[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
await fs.mkdir('assets/diagrams', {recursive: true});
await fs.writeFile('assets/diagrams/content-delivery.png', png);
