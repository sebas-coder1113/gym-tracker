// Genera los íconos de la app (PNG) sin dependencias. Uso: node scripts/make-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const BG = [14, 16, 20];
const FG = [183, 243, 77];

function roundRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

// Mancuerna inclinada, en coordenadas 0..1.
function dumbbell(x, y) {
  const a = (-28 * Math.PI) / 180;
  const dx = x - 0.5;
  const dy = y - 0.5;
  const rx = 0.5 + dx * Math.cos(a) - dy * Math.sin(a);
  const ry = 0.5 + dx * Math.sin(a) + dy * Math.cos(a);
  return (
    roundRect(rx, ry, 0.27, 0.465, 0.73, 0.535, 0.02) ||
    roundRect(rx, ry, 0.235, 0.29, 0.335, 0.71, 0.035) ||
    roundRect(rx, ry, 0.665, 0.29, 0.765, 0.71, 0.035) ||
    roundRect(rx, ry, 0.135, 0.365, 0.21, 0.635, 0.03) ||
    roundRect(rx, ry, 0.79, 0.365, 0.865, 0.635, 0.03)
  );
}

function png(size, { maskable }) {
  const SS = 4;
  const scale = maskable ? 0.68 : 0.9;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let fg = 0;
      let inside = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          if (maskable || roundRect(x, y, 0, 0, 1, 1, 0.22)) inside++;
          if (dumbbell(0.5 + (x - 0.5) / scale, 0.5 + (y - 0.5) / scale)) fg++;
        }
      const n = SS * SS;
      const t = fg / n;
      const o = py * (size * 4 + 1) + 1 + px * 4;
      for (let c = 0; c < 3; c++) raw[o + c] = Math.round(BG[c] * (1 - t) + FG[c] * t);
      raw[o + 3] = Math.round((inside / n) * 255);
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', png(192, { maskable: false }));
writeFileSync('public/icons/icon-512.png', png(512, { maskable: false }));
writeFileSync('public/icons/maskable-512.png', png(512, { maskable: true }));
console.log('Íconos generados en public/icons');
