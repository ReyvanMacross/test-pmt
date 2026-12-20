// Pure content helpers shared by both Server and Client Components.
export function contentIsFilled(content) {
  if (!content) return false
  const images = Array.isArray(content.images) && content.images.length > 0
  const files = Array.isArray(content.files) && content.files.length > 0
  return Boolean(content.title?.trim() || content.body?.trim() || images || files || content.metadata?.pangkat_golongan)
}

export function plainContent(value = '') {
  return String(value)
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/(p|div|li|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
