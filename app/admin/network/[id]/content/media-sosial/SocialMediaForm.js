'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, ExternalLink, Plus, Save, Trash2 } from 'lucide-react'
import { saveSocialMediaAction } from './actions'

const accountFields = [
  ['instagram', 'Instagram', 'https://www.instagram.com/akun-resmi/'],
  ['facebook', 'Facebook', 'https://www.facebook.com/halaman-resmi/'],
  ['tiktok', 'TikTok', 'https://www.tiktok.com/@akun-resmi'],
  ['youtube', 'YouTube', 'https://www.youtube.com/@kanal-resmi'],
]

export default function SocialMediaForm({ website, initialValues }) {
  const router = useRouter()
  const [values, setValues] = useState(() => ({
    ...initialValues,
    instagramPosts: Array.from({ length: 3 }, (_, index) => initialValues.instagramPosts?.[index] || ''),
  }))
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(null)
  const [newInstagramPost, setNewInstagramPost] = useState('')
  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

  function addLatestInstagramPost() {
    const raw = newInstagramPost.trim()
    if (!raw) {
      setNotice({ type: 'error', message: 'Masukkan tautan post Instagram terlebih dahulu.' })
      return
    }
    let normalized
    try {
      const url = new URL(raw)
      if (url.protocol !== 'https:' || !['instagram.com', 'www.instagram.com'].includes(url.hostname.toLowerCase()) || !/^\/(?:p|reel|reels|tv)\/[\w-]+\/?$/.test(url.pathname)) throw new Error()
      normalized = `https://www.instagram.com${url.pathname.replace(/\/$/, '')}/`
    } catch {
      setNotice({ type: 'error', message: 'Gunakan tautan HTTPS post, Reel, atau video Instagram yang valid.' })
      return
    }

    setValues((current) => ({
      ...current,
      instagramPosts: [normalized, ...current.instagramPosts.filter((item) => item !== normalized)].slice(0, 3).concat(['', '', '']).slice(0, 3),
    }))
    setNewInstagramPost('')
    setNotice({ type: 'success', message: 'Post baru masuk ke urutan pertama. Klik Simpan Media Sosial untuk menerapkan perubahan.' })
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setNotice(null)
    const formData = new FormData()
    accountFields.forEach(([key]) => formData.set(`social_${key}`, values[key] || ''))
    values.instagramPosts.forEach((value, index) => formData.set(`instagram_post_${index}`, value || ''))
    try {
      const result = await saveSocialMediaAction(website.id, formData)
      setNotice(result?.error ? { type: 'error', message: result.error } : { type: 'success', message: result.message })
      if (!result?.error) router.refresh()
    } catch (error) {
      setNotice({ type: 'error', message: error.message || 'Gagal menyimpan pengaturan media sosial.' })
    } finally { setSaving(false) }
  }

  return <form onSubmit={submit} className="space-y-6">
    {notice && <p role={notice.type === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>{notice.message}</p>}
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5"><h2 className="text-lg font-bold text-slate-900">Akun Resmi</h2><p className="mt-1 text-sm text-slate-500">Tambahkan tautan akun untuk menampilkannya di halaman Kontak. Kosongkan akun yang belum digunakan.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {accountFields.map(([key, label, placeholder]) => <label key={key} className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span><input type="url" value={values[key] || ''} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} placeholder={placeholder} className={inputClass}/></label>)}
      </div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 rounded-xl border border-pink-100 bg-pink-50/60 p-4">
        <label htmlFor="new-instagram-post" className="mb-2 block text-sm font-semibold text-slate-700">Tautan post terbaru</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="new-instagram-post" type="url" value={newInstagramPost} onChange={(event) => setNewInstagramPost(event.target.value)} placeholder="https://www.instagram.com/reel/.../" className={inputClass}/>
          <button type="button" onClick={addLatestInstagramPost} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-pink-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-pink-700"><Plus className="h-4 w-4"/>Tambah sebagai terbaru</button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">Tautan baru otomatis menjadi Post 1. Dua post lama bergeser; post paling lama keluar dari daftar.</p>
      </div>
      <div className="space-y-2">
        {values.instagramPosts.map((value, index) => <div key={index} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-600 ring-1 ring-slate-200">{index + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600">{index === 0 ? 'Post terbaru' : `Post ${index + 1}`}</p>
            {value ? <a href={value} target="_blank" rel="noreferrer" className="mt-0.5 block truncate text-sm text-blue-700 hover:underline">{value}</a> : <p className="mt-0.5 text-sm text-slate-400">Belum ada tautan</p>}
          </div>
          {value && <button type="button" onClick={() => setValues((current) => ({ ...current, instagramPosts: current.instagramPosts.filter((_, itemIndex) => itemIndex !== index).concat(['', '', '']).slice(0, 3) }))} aria-label={`Hapus Post ${index + 1}`} title={`Hapus Post ${index + 1}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4"/></button>}
        </div>)}
      </div>
      <p className="mt-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-relaxed text-blue-800">Kartu mengambil tampilan embed Instagram dari tautan yang dimasukkan. Pemutaran embed bergantung pada izin dan ketersediaan konten di Instagram.</p>
    </section>
    <div className="flex justify-end"><button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">{saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"/> : <Save className="h-4 w-4"/>}{saving ? 'Menyimpan…' : 'Simpan Media Sosial'}</button></div>
  </form>
}
