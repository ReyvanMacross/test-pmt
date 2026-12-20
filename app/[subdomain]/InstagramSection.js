'use client'

import { useEffect } from 'react'

export default function InstagramSection({ instagramHandle = 'bdg.bojongloakidul' }) {
  useEffect(() => {
    const script = document.createElement('script')
    script.src = "//www.instagram.com/embed.js"
    script.async = true
    document.body.appendChild(script)

    if (window.instgrm) {
      window.instgrm.Embeds.process()
    }
  }, [])

  return (
    <section id="instagram-perangkat-daerah" className="max-w-[1440px] mx-auto px-5 py-14">
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 bg-teal-50 text-teal-800 text-[11px] font-extrabold uppercase tracking-widest px-4 py-1.5 border border-teal-200/60 mb-3 rounded-md">
          <span>MEDIA SOSIAL RESMI</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Kabar Media Sosial</h2>
        <p className="text-sm text-slate-500 mt-1 max-w-xl mx-auto">Ikuti dokumentasi kegiatan dan informasi terbaru melalui akun resmi kami.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 overflow-x-auto snap-x snap-mandatory touch-pan-x scroll-smooth pb-4 md:overflow-visible md:pb-0 items-start">
        <article className="min-w-[85vw] md:min-w-0 snap-center rounded-xl overflow-hidden flex justify-center">
          <blockquote className="instagram-media" data-instgrm-permalink="https://www.instagram.com/reel/DhCH4BNpEqv/" data-instgrm-version="14" style={{ background: 'white', border: 0, borderRadius: 12, margin: 0, width: '100%', maxWidth: 340 }}></blockquote>
        </article>
        <article className="min-w-[85vw] md:min-w-0 snap-center rounded-xl overflow-hidden flex justify-center">
          <blockquote className="instagram-media" data-instgrm-permalink="https://www.instagram.com/reel/Dg_lwfmJosI/" data-instgrm-version="14" style={{ background: 'white', border: 0, borderRadius: 12, margin: 0, width: '100%', maxWidth: 340 }}></blockquote>
        </article>
        <article className="min-w-[85vw] md:min-w-0 snap-center rounded-xl overflow-hidden flex justify-center">
          <blockquote className="instagram-media" data-instgrm-permalink="https://www.instagram.com/reel/Dg_jUJPpp9t/" data-instgrm-version="14" style={{ background: 'white', border: 0, borderRadius: 12, margin: 0, width: '100%', maxWidth: 340 }}></blockquote>
        </article>
      </div>

      <div className="mt-8 text-center">
        <a href={`https://www.instagram.com/${instagramHandle}/`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488] hover:text-teal-700 transition-colors">
          Kunjungi Instagram @{instagramHandle} →
        </a>
      </div>
    </section>
  )
}
