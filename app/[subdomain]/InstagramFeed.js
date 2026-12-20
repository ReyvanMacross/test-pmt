'use client'

import { useEffect, useRef } from 'react'

let instagramScriptPromise

function loadInstagramScript() {
  if (window.instgrm?.Embeds) return Promise.resolve()
  if (instagramScriptPromise) return instagramScriptPromise
  instagramScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://www.instagram.com/embed.js'
    script.onload = resolve
    script.onerror = resolve
    document.body.appendChild(script)
  })
  return instagramScriptPromise
}

function SocialIcon({ name }) {
  if (name === 'Instagram') return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="18" cy="6" r=".8" fill="currentColor" stroke="none"/></svg>
  if (name === 'Facebook') return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M13.5 21v-7.2h2.4l.4-2.8h-2.8V9.2c0-.8.3-1.4 1.4-1.4h1.5V5.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4V11H7.7v2.8h2.5V21h3.3Z"/></svg>
  if (name === 'YouTube') return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.6 3.6 12 3.6 12 3.6s-7.6 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.8.5 9.4.5 9.4.5s7.6 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/></svg>
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M19.6 7.2a4.4 4.4 0 0 1-3.5-3.6V3h-3.4v12.1a2.9 2.9 0 1 1-2-2.8V8.8a6.3 6.3 0 1 0 5.4 6.2V9a7.8 7.8 0 0 0 4.5 1.4V7.1c-.3.1-.7.1-1 .1Z"/></svg>
}

export default function InstagramFeed({ posts = [], socialLinks = {} }) {
  const trackRef = useRef(null)
  const validPosts = posts.map((value) => {
    try {
      const url = new URL(value)
      if (url.protocol !== 'https:' || !['instagram.com', 'www.instagram.com'].includes(url.hostname.toLowerCase()) || !/^\/(?:p|reel|reels|tv)\/[\w-]+\/?$/.test(url.pathname)) return ''
      return `https://www.instagram.com${url.pathname.replace(/\/$/, '')}/`
    } catch { return '' }
  }).filter(Boolean).slice(0, 3)
  const postKey = validPosts.join('|')

  useEffect(() => {
    const track = trackRef.current
    if (!track || !postKey) return undefined
    let active = true
    track.replaceChildren()
    const postUrls = postKey ? postKey.split('|') : []
    postUrls.forEach((url, index) => {
      const card = document.createElement('article')
      card.className = 'instagram-auto-card'
      const quote = document.createElement('blockquote')
      quote.className = 'instagram-media'
      quote.setAttribute('data-instgrm-permalink', `${url}?utm_source=ig_embed&utm_campaign=loading`)
      quote.setAttribute('data-instgrm-version', '14')
      quote.style.setProperty('background', 'rgb(255, 255, 255)')
      quote.style.setProperty('border', '0')
      quote.style.setProperty('border-radius', '0')
      quote.style.setProperty('margin', '0')
      quote.style.setProperty('width', '100%')
      quote.style.setProperty('min-width', '0')
      quote.style.setProperty('max-width', '100%')
      const fallback = document.createElement('a')
      fallback.href = url
      fallback.target = '_blank'
      fallback.rel = 'noopener noreferrer'
      fallback.className = 'instagram-embed-fallback'
      fallback.setAttribute('aria-label', `Embed gagal dimuat. Buka post Instagram ${index === 0 ? 'terbaru' : index + 1}`)
      fallback.textContent = `Post ${index === 0 ? 'terbaru' : index + 1} belum bisa ditampilkan. Buka di Instagram ↗`
      quote.append(fallback)
      card.append(quote)
      track.append(card)
    })
    loadInstagramScript().then(() => {
      if (active) window.instgrm?.Embeds?.process(track)
    })
    return () => {
      active = false
      track.replaceChildren()
    }
  }, [postKey])

  const networks = [
    ['Instagram', socialLinks.instagram, ['instagram.com', 'www.instagram.com']],
    ['Facebook', socialLinks.facebook, ['facebook.com', 'www.facebook.com', 'm.facebook.com']],
    ['TikTok', socialLinks.tiktok, ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']],
    ['YouTube', socialLinks.youtube, ['youtube.com', 'www.youtube.com', 'youtu.be']],
  ].filter(([, value, hosts]) => {
    try { const url = new URL(value); return url.protocol === 'https:' && hosts.includes(url.hostname.toLowerCase()) }
    catch { return false }
  }).map(([label, value]) => [label, value])
  if (!validPosts.length && !networks.length) return null

  return <section id="instagram-perangkat-daerah" className="mx-auto w-full max-w-[1240px] px-4 py-12 sm:px-6 sm:py-14">
    <div className="mb-6 text-center sm:mb-7">
      <span className="mb-3 inline-flex rounded-md border border-teal-200/60 bg-teal-50 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-teal-800">Media Sosial Resmi</span>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Kabar Media Sosial</h2>
      <p className="mx-auto mt-1 max-w-xl text-sm text-slate-500">Post terbaru dari akun Instagram resmi.</p>
      {networks.length > 0 && <nav aria-label="Akun media sosial resmi" className="mt-4 flex flex-wrap justify-center gap-2">{networks.map(([label, value]) => <a key={label} href={value} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:text-teal-700 hover:shadow"><SocialIcon name={label}/><span>{label}</span><span aria-hidden="true" className="text-slate-400">↗</span></a>)}</nav>}
    </div>
    {validPosts.length > 0 && <div ref={trackRef} className="instagram-feed-track -mx-4 flex snap-x snap-mandatory scroll-px-4 items-start gap-4 overflow-x-auto px-4 pb-3 touch-auto scroll-smooth sm:-mx-6 sm:gap-5 sm:scroll-px-6 sm:px-6 xl:mx-0 xl:grid xl:grid-cols-3 xl:gap-5 xl:overflow-visible xl:px-0 xl:pb-0"/>}
    {validPosts.length > 1 && <p className="mt-1 text-center text-[10px] text-slate-400 xl:hidden">Geser ke kiri atau kanan untuk melihat post</p>}
  </section>
}
