export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(filename: string, text: string, mimeType: string): void {
  downloadBlob(filename, new Blob([text], { type: mimeType }))
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.style.display = 'none'

    const finish = (file: File | null) => {
      input.remove()
      resolve(file)
    }

    input.addEventListener('change', () => {
      finish(input.files?.[0] ?? null)
    })
    input.addEventListener('cancel', () => finish(null))
    document.body.appendChild(input)
    input.click()
  })
}

export function pdfBlob(pdfBytes: Uint8Array): Blob {
  const copy = new Uint8Array(pdfBytes.byteLength)
  copy.set(pdfBytes)
  return new Blob([copy], { type: 'application/pdf' })
}

export async function printPdfBytes(pdfBytes: Uint8Array): Promise<{ printed: boolean; canceled?: boolean }> {
  const blob = pdfBlob(pdfBytes)
  const url = URL.createObjectURL(blob)

  try {
    const printWindow = window.open(url, '_blank')
    if (!printWindow) {
      downloadBlob('key-hand-receipt.pdf', blob)
      return { printed: false, canceled: true }
    }

    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => resolve(), 750)
      printWindow.addEventListener('load', () => {
        window.clearTimeout(timer)
        resolve()
      })
    })

    printWindow.focus()
    printWindow.print()
    return { printed: true }
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}
