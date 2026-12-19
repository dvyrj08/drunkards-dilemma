import html2canvas from 'html2canvas'

export type ShareOutcome = 'shared' | 'copied' | 'downloaded' | 'cancelled'

export async function shareStory(
  elementId = 'story-card-root',
  link?: { url: string; text: string },
): Promise<ShareOutcome> {
  const el = document.getElementById(elementId)
  if (!el) throw new Error('Story card element not found')

  const canvas = await html2canvas(el, {
    useCORS: true,
    allowTaint: false,
    scale: 1,
    width: 1080,
    height: 1920,
    backgroundColor: '#0a0808',
  })

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas toBlob failed')), 'image/png')
  )

  const file = new File([blob], 'my-drink.png', { type: 'image/png' })
  const title = "Drunkard's Dilemma"

  // Prefer sharing the image together with the result link; fall back to the image alone
  // on platforms that refuse files plus a URL in one share.
  const withLink: ShareData | null = link ? { files: [file], title, text: link.text, url: link.url } : null
  const filesOnly: ShareData = { files: [file], title }
  const payload = navigator.canShare
    ? (withLink && navigator.canShare(withLink) ? withLink : navigator.canShare(filesOnly) ? filesOnly : null)
    : null

  if (payload) {
    try {
      await navigator.share(payload)
      return 'shared'
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled'
      throw err
    }
  }

  // Desktop fallback: download the image and copy the link
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'my-drink.png'
  a.click()
  URL.revokeObjectURL(url)

  if (link && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(`${link.text} ${link.url}`)
      return 'copied'
    } catch {
      // clipboard blocked; the download still happened
    }
  }
  return 'downloaded'
}
