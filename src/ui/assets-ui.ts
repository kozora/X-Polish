import { svgToDataUrl } from '../shared/presets'
import {
  isValidAssetDataUrl,
  loadAssets,
  onStorageChange,
  saveAssets,
} from '../shared/storage'
import type { XPAssets } from '../shared/types'

const MAX_FILE_BYTES = 280 * 1024

export function mountAssetPicker(
  root: HTMLElement,
  key: keyof XPAssets,
  opts: { allowSvgPaste: boolean },
): void {
  while (root.firstChild) {
    root.removeChild(root.firstChild)
  }

  const wrap = document.createElement('div')
  wrap.className = 'asset-picker'

  // 预览行
  const previewRow = document.createElement('div')
  previewRow.className = 'asset-preview-row'

  const previewBox = document.createElement('div')
  previewBox.className = 'asset-preview-box'

  const img64 = document.createElement('img')
  img64.className = 'asset-preview-64'
  img64.alt = '预览'
  img64.hidden = true
  previewBox.appendChild(img64)

  let img16: HTMLImageElement | null = null
  if (key === 'faviconDataUrl') {
    img16 = document.createElement('img')
    img16.className = 'asset-preview-16'
    img16.alt = '16px 预览'
    img16.hidden = true
    previewBox.appendChild(img16)
  }

  const fallbackNote = document.createElement('span')
  fallbackNote.className = 'asset-fallback-note'
  fallbackNote.textContent = '未上传，将回退为预设图标'
  previewBox.appendChild(fallbackNote)

  previewRow.appendChild(previewBox)

  // 操作按钮行
  const controls = document.createElement('div')
  controls.className = 'asset-controls'

  const fileLabel = document.createElement('label')
  fileLabel.className = 'btn btn-secondary asset-upload-btn'
  fileLabel.textContent = '选择图片文件'

  const fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/x-icon'
  fileInput.hidden = true
  fileLabel.appendChild(fileInput)
  controls.appendChild(fileLabel)

  const clearBtn = document.createElement('button')
  clearBtn.type = 'button'
  clearBtn.className = 'btn btn-ghost'
  clearBtn.textContent = '清除'
  controls.appendChild(clearBtn)

  previewRow.appendChild(controls)
  wrap.appendChild(previewRow)

  const statusEl = document.createElement('div')
  statusEl.className = 'asset-status'
  statusEl.setAttribute('aria-live', 'polite')
  wrap.appendChild(statusEl)

  const setStatus = (msg: string, isError = false): void => {
    statusEl.textContent = msg
    statusEl.classList.toggle('is-error', isError)
  }

  const renderAsset = (assets: XPAssets): void => {
    const url = assets[key]
    if (url) {
      img64.src = url
      img64.hidden = false
      if (img16) {
        img16.src = url
        img16.hidden = false
      }
      fallbackNote.hidden = true
      clearBtn.disabled = false
    } else {
      img64.removeAttribute('src')
      img64.hidden = true
      if (img16) {
        img16.removeAttribute('src')
        img16.hidden = true
      }
      fallbackNote.hidden = false
      clearBtn.disabled = true
    }
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0]
    fileInput.value = ''
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      setStatus('文件超过 280KB 上限，请压缩后重试。', true)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (!isValidAssetDataUrl(result)) {
        setStatus('不支持的图片格式或文件体积过大。', true)
        return
      }
      void saveAssets({ [key]: result })
        .then((saved) => {
          renderAsset(saved)
          setStatus('已保存自定义图标。', false)
        })
        .catch(() => {
          setStatus('保存失败：图标数据无效。', true)
        })
    }
    reader.onerror = () => {
      setStatus('读取文件失败。', true)
    }
    reader.readAsDataURL(file)
  })

  clearBtn.addEventListener('click', () => {
    void saveAssets({ [key]: null }).then((saved) => {
      renderAsset(saved)
      setStatus('已清除自定义图标。', false)
    })
  })

  if (opts.allowSvgPaste) {
    const svgWrap = document.createElement('div')
    svgWrap.className = 'asset-svg-paste'

    const svgLabel = document.createElement('label')
    svgLabel.className = 'asset-svg-label'
    svgLabel.textContent = '粘贴 SVG 代码'
    svgWrap.appendChild(svgLabel)

    const textarea = document.createElement('textarea')
    textarea.className = 'asset-svg-input'
    textarea.rows = 3
    textarea.placeholder = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">...</svg>'
    svgWrap.appendChild(textarea)

    const applySvgBtn = document.createElement('button')
    applySvgBtn.type = 'button'
    applySvgBtn.className = 'btn btn-secondary'
    applySvgBtn.textContent = '应用 SVG'
    svgWrap.appendChild(applySvgBtn)

    applySvgBtn.addEventListener('click', () => {
      const raw = textarea.value.trim()
      if (!/^<svg\b/i.test(raw)) {
        setStatus('SVG 代码必须以 <svg 开头。', true)
        return
      }
      if (/<script\b/i.test(raw) || /\bon[a-z]+\s*=/i.test(raw)) {
        setStatus('安全拦截：SVG 不允许包含 <script> 或事件属性。', true)
        return
      }
      const parsed = new DOMParser().parseFromString(raw, 'image/svg+xml')
      if (
        parsed.querySelector('parsererror') ||
        parsed.documentElement.tagName.toLowerCase() !== 'svg'
      ) {
        setStatus('SVG 语法解析失败，请检查标签完整性。', true)
        return
      }
      const url = svgToDataUrl(raw)
      if (!isValidAssetDataUrl(url)) {
        setStatus('SVG 体积超过上限。', true)
        return
      }
      void saveAssets({ [key]: url })
        .then((saved) => {
          renderAsset(saved)
          textarea.value = ''
          setStatus('已应用自定义 SVG。', false)
        })
        .catch(() => {
          setStatus('保存失败：SVG 数据无效。', true)
        })
    })

    wrap.appendChild(svgWrap)
  }

  root.appendChild(wrap)

  void loadAssets().then(renderAsset)
  onStorageChange((changes) => {
    if (changes.assets) {
      renderAsset(changes.assets)
    }
  })
}
