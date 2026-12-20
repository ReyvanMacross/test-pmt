'use server'

import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/auth'
import { canManageWebsite } from '@/lib/website-access'
import { query } from '@/lib/db'
import { CONTENT_MODULES } from '@/lib/content-modules'

const accountHosts = {
  instagram: ['instagram.com', 'www.instagram.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com'],
  tiktok: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'],
  youtube: ['youtube.com', 'www.youtube.com', 'youtu.be'],
}

function parseUrl(value, label, allowedHosts) {
  const text = String(value || '').trim()
  if (!text) return ''
  try {
    const url = new URL(text)
    if (url.protocol !== 'https:' || !allowedHosts.includes(url.hostname.toLowerCase())) throw new Error()
    return url.toString()
  } catch {
    throw new Error(`${label} harus berupa tautan HTTPS dari platform yang sesuai.`)
  }
}

function parseInstagramPost(value, index) {
  const url = parseUrl(value, `Tautan post Instagram ${index + 1}`, ['instagram.com', 'www.instagram.com'])
  if (!url) return ''
  const parsed = new URL(url)
  if (!/^\/(?:p|reel|reels|tv)\/[\w-]+\/?$/.test(parsed.pathname)) {
    throw new Error(`Tautan post Instagram ${index + 1} harus menuju postingan, Reel, atau video Instagram.`)
  }
  return `https://www.instagram.com${parsed.pathname.replace(/\/$/, '')}/`
}

async function authorize(websiteId) {
  const session = await getSession()
  if (!session) throw new Error('Sesi berakhir. Silakan masuk kembali.')
  const result = await query('SELECT id, user_id, name, subdomain FROM websites WHERE id = $1 AND deleted_at IS NULL LIMIT 1', [websiteId])
  const website = result.rows[0]
  if (!website || !(await canManageWebsite(session, website.id, website.user_id))) throw new Error('Anda tidak memiliki izin mengelola website ini.')
  return { session, website }
}

export async function saveSocialMediaAction(websiteId, formData) {
  try {
    const { session, website } = await authorize(websiteId)
    const socialLinks = Object.fromEntries(Object.entries(accountHosts).map(([key, hosts]) => [key, parseUrl(formData.get(`social_${key}`), `Tautan ${key}`, hosts)]))
    const instagramPosts = [0, 1, 2].map((index) => parseInstagramPost(formData.get(`instagram_post_${index}`), index))
    const moduleMeta = CONTENT_MODULES.find((item) => item.slug === 'media-sosial')
    let menuItem = await query('SELECT id FROM menu_items WHERE slug = $1 LIMIT 1', ['media-sosial'])
    let menuItemId = menuItem.rows[0]?.id
    if (!menuItemId) {
      menuItem = await query(
        `INSERT INTO menu_items (name, slug, "order", available_for, is_active)
         VALUES ($1, $2, 0, ARRAY['dinas', 'kecamatan', 'kelurahan'], true) RETURNING id`,
        [moduleMeta.title, moduleMeta.slug]
      )
      menuItemId = menuItem.rows[0].id
    }
    const current = await query('SELECT metadata FROM contents WHERE website_id = $1 AND menu_item_id = $2 LIMIT 1', [website.id, menuItemId])
    const metadata = current.rows[0]?.metadata && typeof current.rows[0].metadata === 'object' ? current.rows[0].metadata : {}
    const nextMetadata = { ...metadata, social_links: socialLinks, instagram_posts: instagramPosts }
    await query(
      `INSERT INTO contents (website_id, menu_item_id, title, body, images, files, metadata, updated_at)
       VALUES ($1, $2, 'Media Sosial', NULL, '[]'::jsonb, '[]'::jsonb, $3::jsonb, NOW())
       ON CONFLICT (website_id, menu_item_id) DO UPDATE SET title = EXCLUDED.title, metadata = EXCLUDED.metadata, updated_at = NOW()`,
      [website.id, menuItemId, JSON.stringify(nextMetadata)]
    )
    await query('INSERT INTO activity_logs (user_id, website_id, action, description) VALUES ($1, $2, $3, $4)',
      [session.id, website.id, 'update_content', `${website.name}: memperbarui akun resmi dan feed media sosial.`])
    revalidatePath(`/admin/network/${website.id}/content`)
    revalidatePath(`/admin/network/${website.id}/content/media-sosial`)
    revalidatePath(`/admin/network/${website.id}/content/kontak`)
    revalidatePath(`/${website.subdomain}`)
    revalidatePath(`/${website.subdomain}/kontak`)
    return { success: true, message: 'Pengaturan media sosial berhasil disimpan.' }
  } catch (error) {
    console.error('Save social media settings error:', error)
    return { error: error.message || 'Gagal menyimpan pengaturan media sosial.' }
  }
}
