import { canManageWebsite } from '@/lib/website-access'
import { redirect, notFound } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { query } from '@/lib/db'
import { CONTENT_MODULES } from '@/lib/content-modules'
import EditModuleContentForm from './EditModuleContentForm'
import PublicDocumentManager from './PublicDocumentManager'
import { getPublicDocumentsForAdmin } from '@/lib/public-documents'

const PUBLIC_DOCUMENT_MODULES = new Set([
  'ppid', 'ppid-utama', 'daftar-informasi-publik', 'daftar-informasi-dikecualikan',
  'informasi-wajib-berkala', 'informasi-tersedia-setiap-saat', 'informasi-serta-merta',
])
const REMOVED_MODULES = new Set(['permohonan-informasi-online', 'pengajuan-keberatan-online'])

export async function generateMetadata({ params }) {
  const { id, moduleSlug } = await params
  try {
    const res = await query('SELECT name FROM websites WHERE id = $1 AND deleted_at IS NULL LIMIT 1', [id])
    const websiteName = res.rows[0]?.name || 'Website'

    const resolvedSlug = moduleSlug === 'dokumen-resmi' ? 'ppid' : moduleSlug
    const meta = CONTENT_MODULES.find((m) => m.slug === resolvedSlug)
    const title = resolvedSlug === 'ppid' ? 'Dokumen Resmi' : meta ? meta.title : resolvedSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

    return { title: `Edit Konten: ${title} - ${websiteName}` }
  } catch {
    return { title: 'Edit Konten Halaman' }
  }
}

export default async function EditModuleContentPage({ params }) {
  const { id, moduleSlug } = await params
  const resolvedModuleSlug = moduleSlug === 'dokumen-resmi' ? 'ppid' : moduleSlug
  if (PUBLIC_DOCUMENT_MODULES.has(moduleSlug) && moduleSlug !== 'ppid') redirect(`/admin/network/${id}/content/dokumen-resmi`)
  if (moduleSlug === 'ppid') redirect(`/admin/network/${id}/content/dokumen-resmi`)
  if (REMOVED_MODULES.has(moduleSlug)) notFound()
  const session = await getSession()
  if (!session) redirect('/login')

  // 1. Ambil data website
  const wsRes = await query(
    `SELECT w.*, t.name AS template_name, t.slug AS template_slug
     FROM websites w
     LEFT JOIN templates t ON w.template_id = t.id
     WHERE w.id = $1 AND w.deleted_at IS NULL
     LIMIT 1`,
    [id]
  )

  if (wsRes.rows.length === 0) notFound()

  const website = wsRes.rows[0]

  // Otorisasi akses
  if (!(await canManageWebsite(session, website.id, website.user_id))) {
    redirect('/admin/network')
  }

  // 2. Cari metadata modul dari CONTENT_MODULES (atau fallback jika slug kustom)
  let moduleMeta = CONTENT_MODULES.find((m) => m.slug === resolvedModuleSlug)
  if (!moduleMeta) {
    moduleMeta = {
      slug: resolvedModuleSlug,
      title: resolvedModuleSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      category: 'berita',
      categoryLabel: 'Konten Website',
      actionType: 'Edit',
      description: `Pengaturan naskah halaman ${moduleSlug}.`,
    }
  }

  // 3. Ambil konten tersimpan dari tabel contents
  let initialContent = { title: '', body: '', images: [], files: [], metadata: {} }
  try {
    const contentRes = await query(
      `SELECT c.title, c.body, c.images, c.files, c.metadata, c.updated_at
       FROM contents c
       JOIN menu_items m ON c.menu_item_id = m.id
       WHERE c.website_id = $1 AND m.slug = $2
       LIMIT 1`,
      [id, moduleMeta.slug]
    )

    if (contentRes.rows.length > 0) {
      initialContent = {
        title: contentRes.rows[0].title || '',
        body: contentRes.rows[0].body || '',
        images: Array.isArray(contentRes.rows[0].images) ? contentRes.rows[0].images : [],
        files: Array.isArray(contentRes.rows[0].files) ? contentRes.rows[0].files : [],
        metadata: contentRes.rows[0].metadata && typeof contentRes.rows[0].metadata === 'object' ? contentRes.rows[0].metadata : {},
        updated_at: contentRes.rows[0].updated_at,
      }
    }
  } catch (err) {
    console.error('Error fetching module content:', err)
  }

  if (moduleMeta.slug === 'ppid') {
    moduleMeta = { ...moduleMeta, title: 'Dokumen Resmi', description: 'Kelola semua dokumen resmi dan PPID dari satu halaman.' }
    const allDocumentRows = await query(
      `SELECT m.slug AS module_slug, c.title, c.body, c.images, c.files, c.metadata, c.updated_at
       FROM contents c JOIN menu_items m ON c.menu_item_id = m.id
       WHERE c.website_id = $1 AND m.slug = ANY($2::text[])`,
      [id, [...PUBLIC_DOCUMENT_MODULES]]
    )
    initialContent.documents = allDocumentRows.rows.flatMap((row) =>
      getPublicDocumentsForAdmin(row).map((document) => ({ ...document, module_slug: row.module_slug }))
    )
    initialContent.externalPortalUrl = allDocumentRows.rows.find((row) => row.module_slug === 'ppid-utama')?.metadata?.external_url || ''
    return <PublicDocumentManager website={website} moduleMeta={moduleMeta} initialContent={initialContent}/>
  }

  return (
    <div className="w-full">
      <EditModuleContentForm
        website={website}
        moduleMeta={moduleMeta}
        initialContent={initialContent}
      />
    </div>
  )
}
