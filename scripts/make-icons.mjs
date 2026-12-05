// Generates public/icon-180.png and public/icon-512.png (same design as public/icon.svg).
// iOS needs a PNG for the home-screen icon. Run: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const BLUE = [0x2f, 0x6f, 0xeb], WHITE = [255, 255, 255]
// White shapes in the 64x64 design (keep in sync with icon.svg)
const chevron = [[16, 29], [32, 13], [48, 29], [42, 35], [32, 25], [22, 35]]
const bars = [[8, 43.5, 48, 3], [12, 37, 4.5, 15], [17.5, 39.5, 3.5, 10], [43, 39.5, 3.5, 10], [47.5, 37, 4.5, 15]]

function inPoly(x, y, pts) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function pixel(u, v) {
  // iOS rounds the corners itself, so the background is a full square.
  const white = inPoly(u, v, chevron) || bars.some(([x, y, w, h]) => u >= x && u < x + w && v >= y && v < y + h)
  return white ? WHITE : BLUE
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      // 4x supersampling for smooth edges
      let r = 0, g = 0, b = 0
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const c = pixel(((x + (sx + 0.5) / 4) / size) * 64, ((y + (sy + 0.5) / 4) / size) * 64)
        r += c[0]; g += c[1]; b += c[2]
      }
      const o = y * (size * 3 + 1) + 1 + x * 3
      raw[o] = r / 16; raw[o + 1] = g / 16; raw[o + 2] = b / 16
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (buf) => {
    let c = 0xffffffff
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type), data])
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td))
    return Buffer.concat([len, td, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const s of [180, 512]) writeFileSync(new URL(`../public/icon-${s}.png`, import.meta.url), png(s))
console.log('icons written')
