import 'server-only'
import { CONTENT_MODULES } from '@/lib/content-modules'
import { DEFAULT_SOCIAL_LINKS } from '@/lib/social-media'
import { query } from '@/lib/db'
export { contentIsFilled, plainContent } from '@/lib/public-content'

async function rowsOrEmpty(label, sql, params) {
  try {
    const result = await query(sql, params)
    return result.rows
  } catch (error) {
    console.error(`Public portal ${label} query failed:`, error.message)
    return []
  }
}
function normalizeContents(rows) {
  return Object.fromEntries(rows.map((row) => [row.slug, row]))
}

export async function getPublicWebsite(subdomain) {
  const result = await query(
    `SELECT w.*, t.name AS template_name, t.slug AS template_slug
     FROM websites w JOIN templates t ON t.id = w.template_id
     WHERE lower(w.subdomain) = lower($1) AND w.deleted_at IS NULL AND w.status = 'active'
     LIMIT 1`,
    [subdomain]
  )
  const website = result.rows[0]
  // All public templates share the same portal modules and data flow. The
  // template slug only selects the visual palette on the public site.
  if (!website || !['dinas', 'kecamatan', 'kelurahan'].includes(website.template_slug)) return null
  return website
}

export async function getPublicPortal(subdomain) {
  const website = await getPublicWebsite(subdomain)
  if (!website) return null

  const [contentRows, profileRows, news, announcements, agendas, services, innovations, albums, heroSlides, moduleSettings] = await Promise.all([
    rowsOrEmpty('contents', `SELECT m.slug, m.name AS module_name, c.title, c.body, c.images, c.files, c.metadata, c.updated_at
      FROM contents c JOIN menu_items m ON m.id = c.menu_item_id WHERE c.website_id = $1`, [website.id]),
    rowsOrEmpty('wilayah profile', 'SELECT * FROM wilayah_profiles WHERE website_id = $1 LIMIT 1', [website.id]),
    rowsOrEmpty('news', `SELECT id, url, title, author, image, excerpt, source_domain, body, category, is_published, published_at, created_at
      FROM news_items WHERE website_id = $1 AND is_published = true ORDER BY COALESCE(published_at, created_at) DESC`, [website.id]),
    rowsOrEmpty('announcements', `SELECT id, title, body, publish_date, expires_at, attachment_path, attachment_name, attachment_type, created_at
      FROM announcements WHERE website_id = $1 AND publish_date <= CURRENT_DATE
        AND (expires_at IS NULL OR expires_at >= CURRENT_DATE)
      ORDER BY publish_date DESC, created_at DESC`, [website.id]),
    rowsOrEmpty('agendas', `SELECT id, title, description, start_date::text AS start_date, end_date::text AS end_date, time_range, location, organizer
      FROM agendas WHERE website_id = $1 ORDER BY start_date ASC`, [website.id]),
    rowsOrEmpty('services', `SELECT id, name, category, description, requirements, procedure,
      completion_time, application_url, created_at, updated_at FROM services WHERE website_id = $1 ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC`, [website.id]),
    rowsOrEmpty('innovations', `SELECT id, title, description, launch_year, application_url, video_url, cover_path, cover_name
      FROM innovations WHERE website_id = $1 ORDER BY created_at DESC`, [website.id]),
    rowsOrEmpty('gallery albums', `SELECT ga.id, ga.type, ga.title, ga.album_date, ga.created_at,
      COUNT(gi.id)::int AS item_count, (array_agg(gi.path ORDER BY gi.created_at DESC) FILTER (WHERE gi.id IS NOT NULL))[1] AS cover_path
      FROM gallery_albums ga LEFT JOIN gallery_items gi ON gi.gallery_album_id = ga.id
      WHERE ga.website_id = $1 GROUP BY ga.id ORDER BY ga.album_date DESC, ga.created_at DESC`, [website.id]),
    rowsOrEmpty('hero slides', `SELECT position, badge_text, badge_color, headline, description, image_path
      FROM hero_slides WHERE website_id = $1 AND is_active = true
        AND headline IS NOT NULL AND btrim(headline) <> ''
      ORDER BY position ASC`, [website.id]),
    rowsOrEmpty('module settings', `SELECT module_slug, is_enabled
      FROM website_module_settings WHERE website_id = $1`, [website.id]),
  ])

  const moduleVisibility = Object.fromEntries(CONTENT_MODULES.map((module) => [module.slug, true]))
  moduleSettings.forEach((setting) => {
    if (Object.hasOwn(moduleVisibility, setting.module_slug) && setting.module_slug !== 'hero-slider') {
      moduleVisibility[setting.module_slug] = setting.is_enabled !== false
    }
  })

  const contents = normalizeContents(contentRows)
  const savedSocial = contents['media-sosial']?.metadata || {}
  const legacyProfile = profileRows[0] || null
  const legacySocialUrl = (value, host) => {
    const text = String(value || '').trim()
    if (!text) return ''
    if (/^https:\/\//i.test(text)) return text
    return `https://${host}/${text.replace(/^@/, '').replace(/^\//, '')}`
  }
  const socialLinks = Object.hasOwn(savedSocial, 'social_links')
    ? (savedSocial.social_links || {})
    : {
        instagram: legacySocialUrl(legacyProfile?.instagram_username, 'www.instagram.com') || DEFAULT_SOCIAL_LINKS.instagram,
        facebook: legacySocialUrl(legacyProfile?.facebook_page_name, 'www.facebook.com') || DEFAULT_SOCIAL_LINKS.facebook,
        tiktok: DEFAULT_SOCIAL_LINKS.tiktok,
        youtube: legacyProfile?.youtube_channel_url || DEFAULT_SOCIAL_LINKS.youtube,
      }
  const profile = legacyProfile || Object.values(socialLinks).some(Boolean) ? {
    ...(legacyProfile || {}),
    instagram_username: socialLinks.instagram || legacyProfile?.instagram_username,
    facebook_page_name: socialLinks.facebook || legacyProfile?.facebook_page_name,
    youtube_channel_url: socialLinks.youtube || legacyProfile?.youtube_channel_url,
    tiktok_url: socialLinks.tiktok || '',
  } : null
  const socialMedia = {
    links: {
      instagram: socialLinks.instagram || '',
      facebook: socialLinks.facebook || '',
      tiktok: socialLinks.tiktok || '',
      youtube: socialLinks.youtube || '',
    },
    instagramPosts: Array.isArray(savedSocial.instagram_posts)
      ? savedSocial.instagram_posts.filter((value) => typeof value === 'string' && value.trim()).slice(0, 3)
      : [],
  }
  const galleryItems = await rowsOrEmpty('gallery items', `SELECT gi.id, gi.gallery_album_id, gi.type, gi.path, gi.name, gi.description, gi.created_at
    FROM gallery_items gi JOIN gallery_albums ga ON ga.id = gi.gallery_album_id
    WHERE ga.website_id = $1 ORDER BY gi.created_at DESC`, [website.id])
  const itemsByAlbum = Object.groupBy
    ? Object.groupBy(galleryItems, (item) => String(item.gallery_album_id))
    : galleryItems.reduce((grouped, item) => {
        const key = String(item.gallery_album_id)
        grouped[key] ||= []
        grouped[key].push(item)
        return grouped
      }, {})

  return {
    website,
    profile,
    socialMedia,
    contents,
    news,
    announcements,
    agendas,
    services,
    innovations,
    albums: albums.map((album) => ({ ...album, items: itemsByAlbum[String(album.id)] || [] })),
    heroSlides,
    moduleVisibility,
    modules: CONTENT_MODULES.filter((module) => module.slug !== 'hero-slider' && moduleVisibility[module.slug]),
  }
}
