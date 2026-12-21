import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { getSession } from '@/lib/auth'
import { canManageWebsite } from '@/lib/website-access'
import { query } from '@/lib/db'
import { DEFAULT_SOCIAL_LINKS } from '@/lib/social-media'
import SocialMediaForm from './SocialMediaForm'
import { getTenantPublicUrl } from '@/lib/tenant-url'

export async function generateMetadata({ params }) {
  const { id } = await params
  const result = await query('SELECT name FROM websites WHERE id = $1 AND deleted_at IS NULL LIMIT 1', [id])
  return { title: `Kelola Media Sosial - ${result.rows[0]?.name || 'Website'}` }
}

export default async function SocialMediaPage({ params }) {
  const { id } = await params
  const session = await getSession()
  if (!session) redirect('/login')
  const result = await query('SELECT id, user_id, name, subdomain FROM websites WHERE id = $1 AND deleted_at IS NULL LIMIT 1', [id])
  const website = result.rows[0]
  if (!website) notFound()
  if (!(await canManageWebsite(session, website.id, website.user_id))) redirect('/admin/network')

  const [contentResult, profileResult] = await Promise.all([
    query(`SELECT c.metadata FROM contents c JOIN menu_items m ON m.id = c.menu_item_id
      WHERE c.website_id = $1 AND m.slug = 'media-sosial' LIMIT 1`, [website.id]),
    query('SELECT instagram_username, facebook_page_name, youtube_channel_url FROM wilayah_profiles WHERE website_id = $1 LIMIT 1', [website.id]),
  ])
  const metadata = contentResult.rows[0]?.metadata || {}
  const links = metadata.social_links || {}
  const hasSavedSocialLinks = Object.hasOwn(metadata, 'social_links')
  const legacy = profileResult.rows[0] || {}
  const legacyInstagram = legacy.instagram_username ? `https://instagram.com/${String(legacy.instagram_username).replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '')}/` : ''
  const legacyFacebook = legacy.facebook_page_name ? (/^https:\/\//i.test(legacy.facebook_page_name) ? legacy.facebook_page_name : `https://facebook.com/${legacy.facebook_page_name.replace(/^@/, '')}`) : ''
  const initialValues = {
    instagram: hasSavedSocialLinks ? (links.instagram || '') : (legacyInstagram || DEFAULT_SOCIAL_LINKS.instagram),
    facebook: hasSavedSocialLinks ? (links.facebook || '') : (legacyFacebook || DEFAULT_SOCIAL_LINKS.facebook),
    tiktok: hasSavedSocialLinks ? (links.tiktok || '') : DEFAULT_SOCIAL_LINKS.tiktok,
    youtube: hasSavedSocialLinks ? (links.youtube || '') : (legacy.youtube_channel_url || DEFAULT_SOCIAL_LINKS.youtube),
    instagramPosts: Array.isArray(metadata.instagram_posts) ? metadata.instagram_posts : ['', '', ''],
  }

  return <div className="w-full space-y-6">
    <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div><h1 className="text-2xl font-bold tracking-tight text-slate-900">Kelola Media Sosial</h1><p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-500"><span>{website.name}</span><span>—</span><Link href={getTenantPublicUrl(website.subdomain)} target="_blank" className="text-blue-600 hover:underline">{getTenantPublicUrl(website.subdomain).replace(/^https?:\/\//, '')} <ExternalLink className="inline h-3 w-3"/></Link></p></div>
      <Link href={`/admin/network/${website.id}/content`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><ArrowLeft className="h-4 w-4"/>Kembali</Link>
    </section>
    <SocialMediaForm website={website} initialValues={initialValues}/>
  </div>
}
