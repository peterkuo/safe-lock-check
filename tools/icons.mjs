// Original minimalist padlock + checkmark artwork for Safe Lock Check.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (!lenSq) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function distToRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function isMarkPixel(nx, ny) {
  // Normalized coordinates in [-0.5, 0.5]
  // Padlock shackle arch (top half)
  const archCx = 0;
  const archCy = -0.095;
  const archR = 0.145;
  const stroke = 0.036;
  const inArchTop = ny <= archCy && Math.abs(Math.hypot(nx - archCx, ny - archCy) - archR) <= stroke;
  const inLeftPost = ny > archCy && ny <= -0.01 && Math.abs(Math.abs(nx) - archR) <= stroke && nx < 0;
  const inRightPost = ny > archCy && ny <= -0.01 && Math.abs(Math.abs(nx) - archR) <= stroke && nx > 0;
  if (inArchTop || inLeftPost || inRightPost) return true;

  // Padlock body (rounded rectangle outline with solid fill and carved checkmark)
  const bodyDist = distToRoundedBox(nx, ny, 0, 0.125, 0.225, 0.175, 0.055);
  if (bodyDist <= 0) {
    // Carve checkmark inside padlock body
    const d1 = distToSegment(nx, ny, -0.085, 0.13, -0.018, 0.195);
    const d2 = distToSegment(nx, ny, -0.018, 0.195, 0.095, 0.068);
    if (Math.min(d1, d2) <= 0.032) return false;
    return true;
  }
  return false;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n - 0.5;
      const ny = (y + 0.5) / n - 0.5;
      const ink = isMarkPixel(nx, ny);
      data.writeUIntBE(ink ? 0xf5f3ec : 0x27533d, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
