import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { query } from '@/lib/db'
import { getTenantBaseDomain, getTenantPublicUrl } from '@/lib/tenant-url'

export const dynamic = 'force-dynamic'

export default async function RootPage() {
  const host = (await headers()).get('host')?.split(':')[0].toLowerCase()
  const baseDomain = getTenantBaseDomain().toLowerCase()
  if (host !== baseDomain && host !== `www.${baseDomain}`) redirect('/login')

  const result = await query(
    `SELECT w.name, w.subdomain, t.name AS template_name
     FROM websites w JOIN templates t ON t.id = w.template_id
     WHERE w.status = 'active' AND w.deleted_at IS NULL
     ORDER BY w.name ASC`
  )

  return <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900 sm:px-8 sm:py-16">
    <div className="mx-auto max-w-6xl">
      <header className="mb-10 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-700">Portal Multi-Tenant Pemerintah Kota Bandung</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Website Perangkat Daerah</h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600">Pilih portal resmi perangkat daerah yang ingin dikunjungi.</p>
      </header>
      {result.rows.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{result.rows.map((website) => <a key={website.subdomain} href={getTenantPublicUrl(website.subdomain)} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"><p className="text-[10px] font-bold uppercase tracking-widest text-teal-700">{website.template_name}</p><h2 className="mt-2 text-lg font-extrabold text-slate-900 group-hover:text-teal-700">{website.name}</h2><p className="mt-2 break-all text-xs text-slate-500">{website.subdomain}.{baseDomain}</p><span className="mt-4 inline-flex text-sm font-bold text-teal-700">Kunjungi website <span aria-hidden="true" className="ml-1">→</span></span></a>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">Belum ada website perangkat daerah yang aktif.</div>}
      <footer className="mt-12 border-t border-slate-200 pt-5 text-center text-xs text-slate-500">Pemerintah Kota Bandung · Portal resmi perangkat daerah</footer>
    </div>
  </main>
}
