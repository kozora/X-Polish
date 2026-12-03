import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const iconsDir = path.join(rootDir, 'static', 'icons')

const SIZES = [16, 32, 48, 128]

const CRC_TABLE = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  CRC_TABLE[n] = c >>> 0
}

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([typeBuf, data])
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([lenBuf, body, crcBuf])
}

function encodePngRgba(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0 // compression
  ihdr[11] = 0 // filter
  ihdr[12] = 0 // interlace

  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1)
    raw[rowStart] = 0 // filter type 0 (None)
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride)
  }

  const compressed = zlib.deflateSync(raw, { level: 9 })

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ])
}

function sampleColor(nx, ny) {
  // Rounded square: radius = 0.22 of side, centered at (0.5, 0.5), half-size 0.5
  const rCorner = 0.22
  const dx = Math.abs(nx - 0.5)
  const dy = Math.abs(ny - 0.5)
  const qx = Math.max(dx - (0.5 - rCorner), 0)
  const qy = Math.max(dy - (0.5 - rCorner), 0)
  if (qx * qx + qy * qy > rCorner * rCorner) {
    return [0, 0, 0, 0]
  }

  const dist = Math.hypot(nx - 0.5, ny - 0.5)
  // Center blue dot: diameter 0.16 => radius 0.08 (#1D9BF0)
  if (dist <= 0.08) {
    return [0x1d, 0x9b, 0xf0, 255]
  }
  // White ring: outer diameter 0.56 (r=0.28), inner diameter 0.36 (r=0.18)
  if (dist >= 0.18 && dist <= 0.28) {
    return [0xff, 0xff, 0xff, 255]
  }
  // Background fill: #0F1419
  return [0x0f, 0x14, 0x19, 255]
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4)
  const ss = 4 // 4x4 supersampling
  const invSamples = 1 / (ss * ss)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rPremul = 0
      let gPremul = 0
      let bPremul = 0
      let aSum = 0

      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const nx = (x + (sx + 0.5) / ss) / size
          const ny = (y + (sy + 0.5) / ss) / size
          const [r, g, b, a] = sampleColor(nx, ny)
          const af = a / 255
          rPremul += r * af
          gPremul += g * af
          bPremul += b * af
          aSum += af
        }
      }

      const idx = (y * size + x) * 4
      const alpha = aSum * invSamples
      if (alpha <= 0) {
        rgba[idx] = 0
        rgba[idx + 1] = 0
        rgba[idx + 2] = 0
        rgba[idx + 3] = 0
      } else {
        rgba[idx] = Math.round(rPremul / aSum)
        rgba[idx + 1] = Math.round(gPremul / aSum)
        rgba[idx + 2] = Math.round(bPremul / aSum)
        rgba[idx + 3] = Math.round(alpha * 255)
      }
    }
  }

  return encodePngRgba(size, size, rgba)
}

fs.mkdirSync(iconsDir, { recursive: true })
for (const size of SIZES) {
  const outPath = path.join(iconsDir, `icon-${size}.png`)
  const png = renderIcon(size)
  fs.writeFileSync(outPath, png)
  console.log(`[icons] generated static/icons/icon-${size}.png (${png.length} bytes)`)
}
