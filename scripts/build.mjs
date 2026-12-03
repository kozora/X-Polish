import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')
const staticDir = path.join(rootDir, 'static')
const pkgPath = path.join(rootDir, 'package.json')

const watch = process.argv.includes('--watch')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))

const entries = [
  { in: path.join(rootDir, 'src/content/index.ts'), out: path.join(distDir, 'content.js') },
  { in: path.join(rootDir, 'src/background/index.ts'), out: path.join(distDir, 'background.js') },
  { in: path.join(rootDir, 'src/ui/popup.ts'), out: path.join(distDir, 'popup.js') },
  { in: path.join(rootDir, 'src/ui/options.ts'), out: path.join(distDir, 'options.js') },
]

function copyStaticDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyStaticDir(srcPath, destPath)
    } else if (entry.isFile()) {
      if (srcPath === path.join(staticDir, 'manifest.json')) {
        const manifest = JSON.parse(fs.readFileSync(srcPath, 'utf8'))
        manifest.version = pkg.version
        fs.writeFileSync(destPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
      } else {
        fs.copyFileSync(srcPath, destPath)
      }
    }
  }
}

function listFiles(dir, base = dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...listFiles(full, base))
    } else {
      out.push(path.relative(base, full).split(path.sep).join('/'))
    }
  }
  return out.sort()
}

function makeBuildOptions(entry) {
  return {
    entryPoints: [entry.in],
    outfile: entry.out,
    bundle: true,
    format: 'iife',
    target: 'chrome111',
    platform: 'browser',
    minify: false,
    sourcemap: watch ? 'inline' : false,
    legalComments: 'none',
  }
}

async function main() {
  fs.rmSync(distDir, { recursive: true, force: true })
  fs.mkdirSync(distDir, { recursive: true })
  copyStaticDir(staticDir, distDir)

  if (watch) {
    const contexts = await Promise.all(entries.map((e) => esbuild.context(makeBuildOptions(e))))
    await Promise.all(contexts.map((c) => c.watch()))

    let timer = null
    fs.watch(staticDir, { recursive: true }, () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        try {
          copyStaticDir(staticDir, distDir)
          console.log('[build] static synced')
        } catch (err) {
          console.error('[build] static sync error:', err)
        }
      }, 80)
    })

    console.log('[build] watching...')
  } else {
    await Promise.all(entries.map((e) => esbuild.build(makeBuildOptions(e))))
    const files = listFiles(distDir)
    console.log(`[build] built ${files.length} files into dist/:`)
    for (const f of files) {
      console.log(`  - ${f}`)
    }
  }
}

main().catch((err) => {
  console.error('[build] failed:', err)
  process.exit(1)
})
