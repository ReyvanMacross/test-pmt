'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Eye, FilePlus2, FileText, Link2, LoaderCircle, Save, Trash2, UploadCloud, X } from 'lucide-react'
import { deletePublicDocumentItemAction, savePublicDocumentIntroductionAction, savePublicDocumentItemAction } from '../actions'
import { getDocumentPreviewUrl, parseDrivePreviewUrl, PUBLIC_DOCUMENT_MODULES } from '@/lib/public-documents'

const CATEGORY_OPTIONS = PUBLIC_DOCUMENT_MODULES.filter((item) => item.slug !== 'ppid-utama')
const monthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const moduleLabel = (slug) => PUBLIC_DOCUMENT_MODULES.find((item) => item.slug === slug)?.label || 'Dokumen Resmi'
const keyFor = (item) => `${item.module_slug || 'ppid'}:${item.id}`

function currentMonth() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function monthLabel(value) {
  if (!/^\d{4}-\d{2}$/.test(value || '')) return 'Tanggal belum tersedia'
  return monthFormatter.format(new Date(`${value}-01T00:00:00.000Z`))
}

function fileSizeLabel(size) {
  if (!Number.isFinite(Number(size)) || Number(size) <= 0) return ''
  const bytes = Number(size)
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export default function PublicDocumentManager({ website, moduleMeta, initialContent = {} }) {
  const [documents, setDocuments] = useState(initialContent.documents || [])
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [source, setSource] = useState('upload')
  const [driveLink, setDriveLink] = useState('')
  const [file, setFile] = useState(null)
  const [filePreview, setFilePreview] = useState('')
  const [categorySlug, setCategorySlug] = useState('daftar-informasi-publik')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [revisionMonth, setRevisionMonth] = useState(currentMonth)
  const [externalPortalUrl, setExternalPortalUrl] = useState(initialContent.externalPortalUrl || '')
  const [savingPortal, setSavingPortal] = useState(false)
  const [portalNotice, setPortalNotice] = useState('')
  const previewUrl = useMemo(() => source === 'drive' ? parseDrivePreviewUrl(driveLink)?.previewUrl || '' : filePreview || (editing?.attachment?.source !== 'drive' ? getDocumentPreviewUrl(editing?.attachment) : ''), [source, driveLink, filePreview, editing])

  useEffect(() => () => {
    if (filePreview) URL.revokeObjectURL(filePreview)
  }, [filePreview])

  function handleFileChange(nextFile) {
    setFile(nextFile)
    setFilePreview(nextFile ? URL.createObjectURL(nextFile) : '')
  }

  function resetForm() {
    setEditing(null); setSource('upload'); setDriveLink(''); setFile(null); setFilePreview(''); setCategorySlug('daftar-informasi-publik'); setTitle(''); setDescription(''); setRevisionMonth(currentMonth()); setError('')
  }

  function startEdit(item) {
    setEditing(item)
    setCategorySlug(item.module_slug || 'ppid')
    setTitle(item.title || '')
    setDescription(item.description || '')
    setRevisionMonth(item.revision_month || currentMonth())
    const isDrive = item.attachment?.source === 'drive' || Boolean(item.attachment?.preview_url)
    setSource(isDrive ? 'drive' : 'upload')
    setDriveLink(isDrive ? item.attachment?.url || '' : '')
    setFile(null); setFilePreview(''); setError('')
    document.getElementById('document-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function submitDocument(event) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('')
    const data = new FormData(event.currentTarget)
    data.set('document_source', source)
    if (file) data.set('document_file', file)
    data.set('document_link', driveLink)
    data.set('document_id', editing?.id || '')
    const targetSlug = editing?.module_slug || categorySlug
    const result = await savePublicDocumentItemAction(website.id, targetSlug, data)
    setSaving(false)
    if (result?.error) { setError(result.error); return }
    setDocuments((current) => {
      const next = result.document
      const key = `${next.module_slug || targetSlug}:${next.id}`
      const exists = current.some((item) => keyFor(item) === key)
      return exists ? current.map((item) => keyFor(item) === key ? next : item) : [next, ...current]
    })
    setNotice(result.message || 'Dokumen tersimpan.')
    resetForm()
  }

  async function removeDocument(item) {
    if (!window.confirm(`Hapus dokumen “${item.title}”?`)) return
    const key = keyFor(item); setDeleting(key); setError('')
    const result = await deletePublicDocumentItemAction(website.id, item.module_slug || 'ppid', item.id)
    setDeleting('')
    if (result?.error) { setError(result.error); return }
    setDocuments((current) => current.filter((entry) => keyFor(entry) !== key))
  }

  async function submitPortal(event) {
    event.preventDefault(); setSavingPortal(true); setPortalNotice('')
    const data = new FormData(); data.set('external_url', externalPortalUrl)
    const result = await savePublicDocumentIntroductionAction(website.id, 'ppid-utama', data)
    setSavingPortal(false)
    setPortalNotice(result?.error || result?.message || 'Tautan portal tersimpan.')
  }

  return <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div><Link href={`/admin/network/${website.id}/content`} className="mb-3 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft className="h-4 w-4"/>Kembali ke Kelola Konten</Link><h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">Kelola Dokumen Resmi</h1><p className="mt-1 text-sm text-slate-500">{website.name} · satu tempat untuk seluruh kategori dokumen dan PPID.</p></div>
      <div className="rounded-xl bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-800">{documents.length} dokumen dipublikasikan</div>
    </div>

    <form id="document-form" onSubmit={submitDocument} className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-6 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><FilePlus2 className="h-5 w-5"/></span><div><h2 className="font-bold text-slate-900">{editing ? 'Edit Dokumen' : 'Tambah Dokumen Resmi'}</h2><p className="text-xs text-slate-500">Pilih kategori dan sumber dokumen sebelum menyimpan.</p></div></div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="space-y-1.5 text-xs font-bold text-slate-700">Dokumen ini termasuk kategori apa? *<select name="document_module_slug" required disabled={Boolean(editing)} value={categorySlug} onChange={(event) => setCategorySlug(event.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">{CATEGORY_OPTIONS.map((item) => <option key={item.slug} value={item.slug}>{item.label}</option>)}</select>{editing && <span className="block font-normal text-slate-500">Kategori tidak dapat diubah saat mengedit dokumen.</span>}</label>
        <label className="space-y-1.5 text-xs font-bold text-slate-700">Tanggal / bulan diperbarui *<input name="revision_month" type="month" required value={revisionMonth} onChange={(event) => setRevisionMonth(event.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label>
        <label className="space-y-1.5 text-xs font-bold text-slate-700 sm:col-span-2">Judul dokumen *<input name="document_title" required maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Contoh: Daftar Informasi Publik Tahun 2026" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label>
        <label className="space-y-1.5 text-xs font-bold text-slate-700 sm:col-span-2">Deskripsi ringkas dokumen<textarea name="document_description" rows={3} maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ringkasan isi dokumen untuk masyarakat" className="w-full resize-y rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/></label>
      </div>

      <fieldset className="mt-6"><legend className="mb-3 text-xs font-bold text-slate-700">Sumber dokumen *</legend><div className="grid gap-3 sm:grid-cols-2">
        <button type="button" aria-pressed={source === 'upload'} onClick={() => setSource('upload')} className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${source === 'upload' ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-100' : 'border-slate-200 hover:bg-slate-50'}`}><UploadCloud className="mt-0.5 h-5 w-5 shrink-0 text-blue-700"/><span><b className="block text-sm text-slate-800">Upload file PDF</b><small className="text-slate-500">Berkas maksimal 2 MB</small></span></button>
        <button type="button" aria-pressed={source === 'drive'} onClick={() => setSource('drive')} className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${source === 'drive' ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-100' : 'border-slate-200 hover:bg-slate-50'}`}><Link2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-700"/><span><b className="block text-sm text-slate-800">Pakai link dokumen</b><small className="text-slate-500">Tempel link Google Drive untuk pratinjau</small></span></button>
      </div></fieldset>
      {source === 'upload' ? <div className="mt-4"><label className="block space-y-1.5 text-xs font-bold text-slate-700">Berkas dokumen PDF {editing?.attachment?.source !== 'drive' && editing?.attachment?.url ? '(pilih berkas baru bila ingin mengganti)' : '*'}<input type="file" accept="application/pdf,.pdf" onChange={(event) => handleFileChange(event.target.files?.[0] || null)} required={!editing || editing.attachment?.source === 'drive'} className="block w-full rounded-xl border border-slate-300 bg-white p-2 text-sm font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-blue-700"/></label>{file && <p className="mt-2 text-xs font-medium text-slate-600">{file.name} <span className="text-slate-400">· {fileSizeLabel(file.size)}</span></p>}{editing?.attachment?.source !== 'drive' && editing?.attachment?.url && !file && <p className="mt-2 text-xs font-medium text-slate-600">File tersimpan: {editing.attachment.name || 'Dokumen PDF'}{editing.attachment.size ? ` · ${fileSizeLabel(editing.attachment.size)}` : ''}</p>}</div> : <label className="mt-4 block space-y-1.5 text-xs font-bold text-slate-700">Tautan file Google Drive / Docs *<input type="url" value={driveLink} onChange={(event) => setDriveLink(event.target.value)} required placeholder="https://drive.google.com/file/d/.../view" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"/><span className="block font-normal text-slate-500">Aktifkan akses “Siapa saja yang memiliki link” agar pratinjau dapat dibuka.</span></label>}

      <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"><div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3"><div><span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700"><Eye className="h-4 w-4 text-blue-700"/>Pratinjau isi dokumen</span><p className="mt-0.5 text-[11px] font-normal text-slate-500">Isi PDF tampil di area ini sebelum dokumen disimpan.</p></div>{previewUrl && <a href={source === 'drive' ? driveLink : previewUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700">Buka di tab baru <ExternalLink className="h-3 w-3"/></a>}</div>{previewUrl ? <><iframe title="Pratinjau isi dokumen PDF" src={previewUrl} className="hidden h-[480px] w-full bg-white md:block"/><div className="flex min-h-44 flex-col items-center justify-center gap-3 bg-slate-50 px-5 py-6 text-center md:hidden"><FileText className="h-8 w-8 text-blue-700"/><p className="max-w-sm text-xs leading-relaxed text-slate-600">Untuk membaca PDF di Chrome mobile, buka dokumen langsung agar tidak diblokir di dalam pratinjau.</p><a href={source === 'drive' ? driveLink : previewUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white">Buka PDF</a></div></> : <div className="flex min-h-40 flex-col items-center justify-center gap-2 px-5 text-center text-sm text-slate-500"><FileText className="h-8 w-8 text-slate-300"/><p>{source === 'drive' ? 'Tempel link Drive yang valid di atas. Isi dokumen akan tampil di sini.' : 'Pilih file PDF di atas. Isi dokumen akan tampil di sini.'}</p></div>}</div>
      <div className="mt-5 flex flex-wrap justify-end gap-3"><button type="button" onClick={resetForm} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Bersihkan</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60">{saving ? <LoaderCircle className="h-4 w-4 animate-spin"/> : <Save className="h-4 w-4"/>}{saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Dokumen'}</button></div>
    </form>

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5"><h2 className="text-lg font-bold text-slate-900">Daftar Dokumen Dipublikasikan</h2><p className="text-sm text-slate-500">Dokumen seluruh kategori terkumpul dalam daftar ini.</p></div>{documents.length ? <div className="space-y-3">{documents.map((item) => { const key = keyFor(item); return <article key={key} className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="mb-1 flex flex-wrap items-center gap-2"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">{moduleLabel(item.module_slug)}</span><span className="text-[10px] text-slate-500">{monthLabel(item.revision_month)}</span><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-600">{item.attachment?.source === 'drive' || item.attachment?.preview_url ? 'Link Drive' : 'PDF'}</span></div><h3 className="truncate font-bold text-slate-900">{item.title}</h3>{item.description && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.description}</p>}</div><div className="flex shrink-0 gap-2"><button type="button" onClick={() => startEdit(item)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Edit</button><button type="button" disabled={deleting === key} onClick={() => removeDocument(item)} aria-label={`Hapus ${item.title}`} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">{deleting === key ? <LoaderCircle className="h-3.5 w-3.5 animate-spin"/> : <Trash2 className="h-3.5 w-3.5"/>}Hapus</button></div></article>})}</div> : <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500"><FileText className="mx-auto mb-2 h-7 w-7 text-slate-300"/>Belum ada dokumen. Dokumen yang ditambahkan akan tampil di arsip publik.</div>}</section>

    <form onSubmit={submitPortal} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><h2 className="font-bold text-slate-900">Tautan Portal PPID Utama (opsional)</h2><p className="mt-1 text-xs text-slate-500">Pengaturan tautan eksternal PPID tetap tersedia di halaman Dokumen Resmi ini.</p><div className="mt-4 flex flex-col gap-3 sm:flex-row"><input type="url" value={externalPortalUrl} onChange={(event) => setExternalPortalUrl(event.target.value)} placeholder="https://..." className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"/><button disabled={savingPortal} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{savingPortal ? <LoaderCircle className="h-4 w-4 animate-spin"/> : <Save className="h-4 w-4"/>}Simpan tautan</button></div>{portalNotice && <p role="status" className="mt-3 text-xs text-slate-600">{portalNotice}</p>}</form>
  </div>
}
