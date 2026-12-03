import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'fflate'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'))

if (!fs.existsSync(distDir)) {
  console.error('[pack] dist/ does not exist. Run `npm run build` first.')
  process.exit(1)
}

const files = {}

function collect(dir, base = dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collect(full, base)
    } else if (entry.isFile()) {
      const rel = path.relative(base, full).split(path.sep).join('/')
      files[rel] = new Uint8Array(fs.readFileSync(full))
    }
  }
}

collect(distDir)

const zipped = zipSync(files, { level: 9 })
const outName = `x-polish-v${pkg.version}.zip`
const outPath = path.join(rootDir, outName)
fs.writeFileSync(outPath, zipped)
console.log(`[pack] created ${outName} (${zipped.length} bytes, ${Object.keys(files).length} files)`)
