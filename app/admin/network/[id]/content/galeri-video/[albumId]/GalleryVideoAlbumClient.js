'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { ArrowLeft, CalendarDays, ExternalLink, Link2, Play, Trash2, Video, X } from 'lucide-react'
import ConfirmModal from '@/app/admin/_components/ConfirmModal'
import { addVideoUrlAction, createVideoUploadUrlAction, discardVideoUploadAction, deleteVideoItemAction, registerUploadedVideoAction, updateVideoAlbumAction } from '../actions'

function dateInput(value) { return typeof value === 'string' ? value.slice(0, 10) : value ? new Date(value).toISOString().slice(0, 10) : '' }
function formatDate(value) { return value ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(value)) : 'Tanggal tidak tersedia' }
function isExternalVideoUrl(value) { return /^https?:\/\//i.test(value || '') && !value.includes('/storage/v1/object/public/') }
function getYoutubeId(value) {
  try {
    const url = new URL(value)
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '')
    if (hostname === 'youtu.be') return url.pathname.split('/').filter(Boolean)[0] || ''
    if (!['youtube.com', 'youtube-nocookie.com'].includes(hostname)) return ''
    if (url.searchParams.get('v')) return url.searchParams.get('v')
    return url.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] || ''
  } catch { return '' }
}
function youtubeThumbnail(value) {
  const id = getYoutubeId(value)
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : ''
}

export default function GalleryVideoAlbumClient({ website, initialAlbum, initialItems }) {
  const router = useRouter()
  const [album, setAlbum] = useState(initialAlbum)
  const [items, setItems] = useState(initialItems)
  const [title, setTitle] = useState(initialAlbum.title || '')
  const [date, setDate] = useState(dateInput(initialAlbum.album_date))
  const [url, setUrl] = useState('')
  const [videoMode, setVideoMode] = useState('link')
  const [videoFile, setVideoFile] = useState(null)
  const [videoTitle, setVideoTitle] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [previewVideo, setPreviewVideo] = useState(null)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (!previewVideo) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event) => { if (event.key === 'Escape') setPreviewVideo(null) }
    window.addEventListener('keydown', onKeyDown)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKeyDown) }
  }, [previewVideo])

  function notify(type, message) { setToast({ type, message }); setTimeout(() => setToast(null), 4000) }

  async function saveAlbum(event) {
    event.preventDefault(); setSaving(true)
    try {
      const data = new FormData(); data.set('title', title); data.set('album_date', date)
      const result = await updateVideoAlbumAction(website.id, album.id, data)
      if (result?.error) notify('error', result.error)
      else { setAlbum((current) => ({ ...current, title, album_date: date })); notify('success', result.message); router.refresh() }
    } catch (error) { notify('error', error.message || 'Gagal menyimpan album.') }
    finally { setSaving(false) }
  }

  async function addVideo(event) {
    event.preventDefault()
    if (!videoTitle.trim()) { notify('error', 'Judul video wajib diisi.'); return }
    setAdding(true)
    try {
      let result
      if (videoMode === 'link' && url.trim()) {
        const data = new FormData(); data.set('url', url); data.set('title', videoTitle); data.set('description', description)
        result = await addVideoUrlAction(website.id, album.id, data)
      } else if (videoMode === 'upload' && videoFile) {
        const request = new FormData()
        request.set('title', videoTitle)
        request.set('description', description)
        request.set('file_name', videoFile.name)
        request.set('content_type', videoFile.type)
        request.set('file_size', String(videoFile.size))
        const signed = await createVideoUploadUrlAction(website.id, album.id, request)
        if (signed?.error) { result = signed }
        else {
          const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
          const uploaded = await supabase.storage.from(signed.upload.bucket).uploadToSignedUrl(signed.upload.path, signed.upload.token, videoFile, { contentType: videoFile.type, cacheControl: '3600' })
          if (uploaded.error) {
            await discardVideoUploadAction(website.id, album.id, signed.upload.path).catch(() => {})
            result = { error: `Gagal mengunggah video: ${uploaded.error.message}` }
          } else {
            result = await registerUploadedVideoAction(website.id, album.id, signed.upload)
            if (result?.error) await discardVideoUploadAction(website.id, album.id, signed.upload.path).catch(() => {})
          }
        }
      } else { notify('error', videoMode === 'upload' ? 'Pilih berkas video terlebih dahulu.' : 'Masukkan tautan video.'); return }
      if (result?.error) notify('error', result.error)
      else {
        setItems((current) => [result.item, ...current]); setVideoTitle(''); setDescription(''); setUrl(''); setVideoFile(null)
        const fileInput = document.getElementById('video-file')
        if (fileInput) fileInput.value = ''
        notify('success', result.message || 'Video berhasil ditambahkan.'); router.refresh()
      }
    } catch (error) { notify('error', error.message || 'Gagal menambahkan video.') }
    finally { setAdding(false) }
  }

  async function deleteVideo() {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      const result = await deleteVideoItemAction(website.id, album.id, pendingDelete.id)
      if (result?.error) notify('error', result.error)
      else { setItems((current) => current.filter((item) => item.id !== pendingDelete.id)); setPendingDelete(null); notify('success', result.message); router.refresh() }
    } catch (error) { notify('error', error.message || 'Gagal menghapus video.') }
    finally { setDeleting(false) }
  }

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/25'
  return <div className="w-full space-y-6">
    {toast && <div role="status" className={`fixed right-5 top-5 z-[100] flex max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl ${toast.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}><strong>{toast.type === 'success' ? 'Berhasil' : 'Gagal'}</strong><span>{toast.message}</span><button type="button" aria-label="Tutup notifikasi" onClick={() => setToast(null)}><X className="h-4 w-4"/></button></div>}
    <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6"><div><h1 className="text-2xl font-bold text-slate-900">{album.title}</h1><p className="mt-1 text-sm text-slate-500">{website.name} — Album Video</p></div><Link href={`/admin/network/${website.id}/content/galeri-video`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><ArrowLeft className="h-4 w-4"/>Kembali</Link></section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5 border-b border-slate-100 pb-4"><h2 className="text-base font-bold text-slate-900">Info Album</h2><p className="mt-1 text-xs text-slate-500">Perbarui nama dan tanggal kegiatan album video.</p></div><form onSubmit={saveAlbum} className="grid grid-cols-1 items-end gap-3 md:grid-cols-12"><div className="md:col-span-6"><label htmlFor="video-album-name" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700">Nama Album *</label><input id="video-album-name" className={inputClass} maxLength={255} required value={title} onChange={(event) => setTitle(event.target.value)}/></div><div className="md:col-span-4"><label htmlFor="video-album-date" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700">Tanggal Kegiatan *</label><div className="relative"><CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input id="video-album-date" className={`${inputClass} pl-9`} type="date" required value={date} onChange={(event) => setDate(event.target.value)}/></div></div><div className="md:col-span-2"><button disabled={saving || !title.trim() || !date} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"/> : '✓'}{saving ? 'Menyimpan…' : 'Simpan'}</button></div></form></section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5 border-b border-slate-100 pb-4"><h2 className="text-base font-bold text-slate-900">Tambah Video</h2><p className="mt-1 text-xs text-slate-500">Unggah video MP4/WebM atau tambahkan tautan YouTube, Instagram Reels, dan Facebook video.</p></div><form onSubmit={addVideo} className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sumber video"><button type="button" onClick={() => setVideoMode('link')} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${videoMode === 'link' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}>Tautan platform</button><button type="button" onClick={() => setVideoMode('upload')} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${videoMode === 'upload' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}>Unggah video</button></div>
      {videoMode === 'link' ? <div><label htmlFor="video-url" className="mb-1.5 block text-xs font-semibold text-slate-700">Tautan YouTube / Instagram / Facebook *</label><div className="relative"><Link2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input id="video-url" type="url" required={videoMode === 'link'} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Tautan YouTube, Instagram Reel, atau Facebook video" className={`${inputClass} pl-9`}/></div><p className="mt-1 text-[10px] text-slate-400">Video diputar lewat embed resmi platform. Jika platform membatasi embed, tersedia tautan untuk membuka sumber asli.</p></div> : <div><label htmlFor="video-file" className="mb-1.5 block text-xs font-semibold text-slate-700">Berkas Video *</label><input id="video-file" type="file" accept="video/mp4,video/webm,.mp4,.webm" required={videoMode === 'upload'} onChange={(event) => { const file = event.target.files?.[0] || null; if (file && file.size > 100 * 1024 * 1024) { event.target.value = ''; setVideoFile(null); notify('error', 'Ukuran video maksimal 100 MB.'); return }; setVideoFile(file) }} className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1 text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700"/><p className="mt-1 text-[10px] text-slate-400">MP4/WebM · maksimal 100 MB{videoFile ? ` · ${videoFile.name}` : ''}</p></div>}
      <div><label htmlFor="video-title" className="mb-1.5 block text-xs font-semibold text-slate-700">Judul Video / Keterangan *</label><input id="video-title" required maxLength={255} value={videoTitle} onChange={(event) => setVideoTitle(event.target.value)} placeholder="Contoh: Liputan Penataan Kabel Udara Jalan Veteran…" className={inputClass}/></div>
      <div><label htmlFor="video-description" className="mb-1.5 block text-xs font-semibold text-slate-700">Deskripsi Video (Opsional)</label><textarea id="video-description" maxLength={5000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Tuliskan rincian narasi video, narasumber, atau catatan teknis dokumentasi…" className={`${inputClass} min-h-28 resize-y`}/></div>
      <div className="flex justify-end border-t border-slate-100 pt-4"><button type="submit" disabled={adding || !videoTitle.trim() || (videoMode === 'link' ? !url.trim() : !videoFile)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">{adding ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"/> : <span>＋</span>}{adding ? videoMode === 'upload' ? 'Mengunggah…' : 'Menambahkan…' : 'Tambah Video'}</button></div>
    </form></section>
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-center justify-between border-b border-slate-100 pb-4"><div><h2 className="text-base font-bold text-slate-900">Isi Album <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{items.length}</span></h2><p className="mt-1 text-xs text-slate-500">Total {items.length} item video terdaftar</p></div></div>{items.length ? <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{items.map((item) => { const youtubeId = getYoutubeId(item.path); return <article key={item.id} className="overflow-hidden rounded-xl border border-slate-200"><div className="relative flex aspect-video items-center justify-center bg-slate-950">{youtubeId ? <button type="button" onClick={() => setPreviewVideo({ id: youtubeId, title: item.name })} aria-label={`Putar video ${item.name}`} className="group absolute inset-0 flex items-center justify-center overflow-hidden bg-slate-900"><img src={youtubeThumbnail(item.path)} alt={`Thumbnail ${item.name}`} className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-[1.02]" onError={(event) => { event.currentTarget.style.display = 'none' }}/><span className="absolute inset-0 bg-slate-950/25 transition group-hover:bg-slate-950/40"/><span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white text-teal-700 shadow-lg"><Play className="ml-1 h-6 w-6 fill-current"/></span></button> : isExternalVideoUrl(item.path) ? <a href={item.path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"><ExternalLink className="h-4 w-4"/>Buka video eksternal</a> : <video src={item.path} controls preload="metadata" className="h-full w-full"/>}</div><div className="flex items-start justify-between gap-3 p-4"><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-slate-800">{item.name}</h3><p className="mt-1 text-xs text-slate-500">{youtubeId ? 'YouTube' : isExternalVideoUrl(item.path) ? 'Tautan video lama' : 'Video lama terunggah'} <span className="px-1">•</span> {formatDate(item.created_at)}</p>{item.description && <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">{item.description}</p>}</div><button type="button" aria-label={`Hapus video ${item.name}`} onClick={() => setPendingDelete(item)} className="shrink-0 rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4"/></button></div></article>})}</div> : <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center"><span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-100 bg-white text-slate-300"><Video className="h-5 w-5"/></span><p className="text-sm font-semibold text-slate-700">Belum ada item di album ini.</p><p className="mt-1 text-xs text-slate-400">Tempel tautan YouTube melalui formulir di atas untuk menambahkan video.</p></div>}</section>
    {previewVideo && createPortal(<div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/80 p-2 backdrop-blur-sm sm:p-5" role="dialog" aria-modal="true" aria-label={`Pratinjau ${previewVideo.title}`} onMouseDown={(event) => { if (event.target === event.currentTarget) setPreviewVideo(null) }}><div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-black shadow-2xl"><div className="flex items-center justify-between gap-4 bg-slate-900 px-4 py-3 text-white"><h2 className="truncate text-sm font-semibold">{previewVideo.title}</h2><button type="button" autoFocus aria-label="Tutup pratinjau" onClick={() => setPreviewVideo(null)} className="shrink-0 rounded-lg p-1.5 hover:bg-white/10"><X className="h-5 w-5"/></button></div><div className="aspect-video max-h-[calc(100dvh-5rem)]"><iframe key={previewVideo.id} src={`https://www.youtube-nocookie.com/embed/${previewVideo.id}?autoplay=1&rel=0`} title={previewVideo.title} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div></div></div>, document.body)}
    <ConfirmModal isOpen={Boolean(pendingDelete)} onClose={() => !deleting && setPendingDelete(null)} onConfirm={deleteVideo} title="Hapus video?" message={`Video “${pendingDelete?.name || ''}” akan dihapus dari album ini.`} confirmText="Hapus Video" cancelText="Batal" loading={deleting}/>
  </div>
}
