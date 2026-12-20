'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import pool, { query } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { getCurrentAdminAccess, hasAdminPermission } from '@/lib/admin-access'
import { canManageWebsite } from '@/lib/website-access'
import { removePortalFile } from '@/lib/storage'

// Helper otorisasi website (termasuk yang sudah di-trash)
async function authorizeWebsite(websiteId, session) {
  const access = await getCurrentAdminAccess()
  if (hasAdminPermission(access, 'manage-all-websites')) return true
  if (!hasAdminPermission(access, 'manage-assigned-website')) {
    throw new Error('Anda tidak memiliki izin mengelola website.')
  }

  const res = await query(
    'SELECT id, user_id FROM websites WHERE id = $1 LIMIT 1',
    [websiteId]
  )
  if (res.rows.length === 0 || !(await canManageWebsite(session, websiteId, res.rows[0].user_id))) {
    throw new Error('Anda tidak memiliki izin mengelola website ini.')
  }
  return true
}

// ─── 1. CREATE WEBSITE ACTION ────────────────────────────────────────────────
export async function createWebsiteAction(formData) {
  const session = await getSession()
  if (!session) redirect('/login')
  const access = await getCurrentAdminAccess()
  if (!hasAdminPermission(access, 'manage-all-websites') && !hasAdminPermission(access, 'manage-assigned-website')) {
    return { error: 'Anda tidak memiliki izin mengelola website.' }
  }

  const name = formData.get('name')?.trim()
  const subdomain = formData.get('subdomain')?.trim().toLowerCase()
  const template_id = formData.get('template_id')
  let institution_type = formData.get('category')?.trim().toLowerCase()
  const description = formData.get('description')?.trim() || null

  if (!name || !subdomain || !template_id) {
    return { error: 'Nama, subdomain, dan template wajib diisi.' }
  }

  const allowedInstitutionTypes = ['dinas', 'kecamatan', 'kelurahan']
  if (institution_type && !allowedInstitutionTypes.includes(institution_type)) {
    return { error: 'Kategori perangkat daerah tidak valid.' }
  }

  const accountRole = access?.role || session.role
  const expectedTemplate = { 'admin-dinas': 'dinas', 'admin-kecamatan': 'kecamatan', 'admin-kelurahan': 'kelurahan' }[accountRole]
  if (accountRole !== 'super-admin' && !expectedTemplate) {
    return { error: 'Role akun Anda tidak memiliki template website yang dapat digunakan.' }
  }
  const selectedTemplate = await query('SELECT slug FROM templates WHERE id = $1 AND is_active = true LIMIT 1', [template_id])
  if (!selectedTemplate.rows[0]) return { error: 'Template yang dipilih tidak tersedia.' }
  if (expectedTemplate) {
    if (selectedTemplate.rows[0]?.slug !== expectedTemplate) {
      return { error: `Akun ${accountRole.replace('admin-', '')} hanya dapat membuat website dengan template ${expectedTemplate}.` }
    }
  }

  institution_type ||= selectedTemplate.rows[0].slug
  if (!allowedInstitutionTypes.includes(institution_type)) return { error: 'Kategori perangkat daerah tidak valid.' }

  // Validasi format subdomain
  const regex = /^[a-z0-9-]+$/
  if (!regex.test(subdomain)) {
    return { error: 'Subdomain hanya boleh huruf kecil, angka, dan tanda hubung (-)' }
  }

  let newWebsite
  try {
    // Cek keunikan subdomain
    const checkSubdomain = await query(
      'SELECT id FROM websites WHERE subdomain = $1 AND deleted_at IS NULL LIMIT 1',
      [subdomain]
    )
    if (checkSubdomain.rows.length > 0) {
      return { error: 'Subdomain sudah digunakan oleh instansi lain. Silakan pilih subdomain lain.' }
    }

    // Insert ke tabel websites
    const res = await query(
      `INSERT INTO websites (user_id, name, subdomain, template_id, institution_type, description, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'active')
       RETURNING id, name`,
      [session.id, name, subdomain, template_id, institution_type, description]
    )

    newWebsite = res.rows[0]

    // Buat profil wilayah kosong otomatis jika templatenya kecamatan/kelurahan
    const tplRes = await query('SELECT slug FROM templates WHERE id = $1', [template_id])
    if (tplRes.rows.length > 0) {
      const slug = tplRes.rows[0].slug
      if (slug === 'kecamatan' || slug === 'kelurahan') {
        await query(
          'INSERT INTO wilayah_profiles (website_id, judul_profil) VALUES ($1, $2) ON CONFLICT (website_id) DO NOTHING',
          [newWebsite.id, `Profil ${name}`]
        )
      }
    }

    // Catat log aktivitas
    await query(
      'INSERT INTO activity_logs (user_id, website_id, action, description) VALUES ($1, $2, $3, $4)',
      [session.id, newWebsite.id, 'create_website', `Membuat website baru: ${name}`]
    )
  } catch (err) {
    console.error('Error createWebsite:', err)
    return { error: 'Gagal menyimpan website baru. Silakan coba lagi.' }
  }

  revalidatePath('/admin/network')
  return { success: true, website: newWebsite, message: `${name} berhasil ditambahkan ke Kelola Website.` }
}

// ─── 2. UPDATE WEBSITE ACTION ────────────────────────────────────────────────
export async function updateWebsiteAction(id, formData) {
  const session = await getSession()
  if (!session) redirect('/login')

  await authorizeWebsite(id, session)

  const name = formData.get('name')?.trim()
  const subdomain = formData.get('subdomain')?.trim().toLowerCase()
  const template_id = formData.get('template_id')
  const status = formData.get('status') || 'active'
  const description = formData.get('description')?.trim() || null

  if (!name || !subdomain || !template_id) {
    return { error: 'Nama, subdomain, dan template wajib diisi.' }
  }

  const currentAccess = await getCurrentAdminAccess()
  const accountRole = currentAccess?.role || session.role
  const expectedTemplate = { 'admin-dinas': 'dinas', 'admin-kecamatan': 'kecamatan', 'admin-kelurahan': 'kelurahan' }[accountRole]
  if (accountRole !== 'super-admin' && !expectedTemplate) {
    return { error: 'Role akun Anda tidak memiliki template website yang dapat digunakan.' }
  }
  if (expectedTemplate) {
    const selectedTemplate = await query('SELECT slug FROM templates WHERE id = $1 AND is_active = true LIMIT 1', [template_id])
    if (selectedTemplate.rows[0]?.slug !== expectedTemplate) {
      return { error: `Akun ${accountRole.replace('admin-', '')} hanya dapat menggunakan template ${expectedTemplate}.` }
    }
  }

  const regex = /^[a-z0-9-]+$/
  if (!regex.test(subdomain)) {
    return { error: 'Subdomain hanya boleh huruf kecil, angka, dan tanda hubung (-)' }
  }

  try {
    // Cek keunikan subdomain selain id saat ini
    const checkSubdomain = await query(
      'SELECT id FROM websites WHERE subdomain = $1 AND id != $2 AND deleted_at IS NULL LIMIT 1',
      [subdomain, id]
    )
    if (checkSubdomain.rows.length > 0) {
      return { error: 'Subdomain sudah digunakan. Silakan gunakan nama subdomain lain.' }
    }

    await query(
      `UPDATE websites
       SET name = $1, subdomain = $2, template_id = $3, status = $4, description = $5, updated_at = NOW()
       WHERE id = $6`,
      [name, subdomain, template_id, status, description, id]
    )

    // Catat log aktivitas
    await query(
      'INSERT INTO activity_logs (user_id, website_id, action, description) VALUES ($1, $2, $3, $4)',
      [session.id, id, 'update_website', `Mengupdate website: ${name}`]
    )
  } catch (err) {
    console.error('Error updateWebsite:', err)
    return { error: 'Gagal memperbarui website. Silakan coba lagi.' }
  }

  revalidatePath('/admin/network')
  redirect('/admin/network')
}

// ─── 3. DELETE (SOFT DELETE) WEBSITE ACTION ──────────────────────────────────
export async function deleteWebsiteAction(formData) {
  const session = await getSession()
  if (!session) redirect('/login')

  const id = formData.get('id')

  try {
    await authorizeWebsite(id, session)

    const res = await query('SELECT name FROM websites WHERE id = $1', [id])
    const websiteName = res.rows[0]?.name || 'Website'

    await query('UPDATE websites SET deleted_at = NOW() WHERE id = $1', [id])

    await query(
      'INSERT INTO activity_logs (user_id, website_id, action, description) VALUES ($1, $2, $3, $4)',
      [session.id, id, 'delete_website', `Menghapus website: ${websiteName}`]
    )
  } catch (err) {
    console.error('Error deleteWebsite:', err)
    return { error: err.message || 'Gagal menghapus website.' }
  }

  revalidatePath('/admin/network')
  revalidatePath('/admin/network/trashed')
  return { success: true, message: 'Website berhasil dipindahkan ke sampah.' }
}

// ─── 4. RESTORE WEBSITE ACTION ───────────────────────────────────────────────
export async function restoreWebsiteAction(formData) {
  const session = await getSession()
  if (!session) redirect('/login')

  const id = formData.get('id')

  try {
    await authorizeWebsite(id, session)

    const res = await query('SELECT name FROM websites WHERE id = $1', [id])
    const websiteName = res.rows[0]?.name || 'Website'

    await query('UPDATE websites SET deleted_at = NULL, status = $1, updated_at = NOW() WHERE id = $2', ['active', id])

    await query(
      'INSERT INTO activity_logs (user_id, website_id, action, description) VALUES ($1, $2, $3, $4)',
      [session.id, id, 'restore_website', `Memulihkan website dari sampah: ${websiteName}`]
    )
  } catch (err) {
    console.error('Error restoreWebsite:', err)
    return { error: err.message || 'Gagal memulihkan website.' }
  }

  revalidatePath('/admin/network')
  revalidatePath('/admin/network/trashed')
  return { success: true, message: 'Website berhasil dipulihkan.' }
}

// ─── 5. PERMANENT DELETE WEBSITE ACTION ──────────────────────────────────────
export async function permanentDeleteWebsiteAction(formData) {
  const session = await getSession()
  if (!session) redirect('/login')

  const access = await getCurrentAdminAccess()
  if (access?.role !== 'super-admin') {
    return { error: 'Hanya Super Administrator yang dapat menghapus website secara permanen.' }
  }

  const id = formData.get('id')
  if (typeof id !== 'string' || !/^\d+$/.test(id)) {
    return { error: 'ID website tidak valid.' }
  }

  let websiteName = 'Website'
  let storageReferences = []
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const websiteResult = await client.query(
      'SELECT id, name FROM websites WHERE id = $1 AND deleted_at IS NOT NULL FOR UPDATE',
      [id]
    )
    const website = websiteResult.rows[0]
    if (!website) throw new Error('Website tidak ditemukan di daftar sampah.')
    websiteName = website.name || websiteName

    const [galleryFiles, newsFiles, heroFiles, contentFiles, announcementFiles, innovationFiles] = await Promise.all([
      client.query(
        `SELECT gi.path AS reference
         FROM gallery_items gi JOIN gallery_albums ga ON ga.id = gi.gallery_album_id
         WHERE ga.website_id = $1`, [id]
      ),
      client.query('SELECT image AS reference FROM news_items WHERE website_id = $1 AND image IS NOT NULL', [id]),
      client.query('SELECT image_path AS reference FROM hero_slides WHERE website_id = $1 AND image_path IS NOT NULL', [id]),
      client.query('SELECT images, files, metadata FROM contents WHERE website_id = $1', [id]),
      client.query('SELECT attachment_path AS reference FROM announcements WHERE website_id = $1 AND attachment_path IS NOT NULL', [id]),
      client.query('SELECT cover_path AS reference FROM innovations WHERE website_id = $1 AND cover_path IS NOT NULL', [id]),
    ])

    storageReferences = [
      ...galleryFiles.rows.map((row) => row.reference),
      ...newsFiles.rows.map((row) => row.reference),
      ...heroFiles.rows.map((row) => row.reference),
      ...announcementFiles.rows.map((row) => row.reference),
      ...innovationFiles.rows.map((row) => row.reference),
      ...contentFiles.rows.flatMap((row) => [row.images, row.files, row.metadata]),
    ]

    // Foreign keys cascade content rows. Keep audit history; website_id is set NULL by its FK.
    await client.query('DELETE FROM websites WHERE id = $1', [id])

    await client.query(
      'INSERT INTO activity_logs (user_id, action, description) VALUES ($1, $2, $3)',
      [access.id, 'permanent_delete_website', `Menghapus permanen website: ${websiteName} (id: ${id})`]
    )
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Error permanentDeleteWebsite:', err.message)
    return { error: 'Gagal menghapus website secara permanen.' }
  } finally {
    client.release()
  }

  const collectReferences = (value, references = []) => {
    if (typeof value === 'string') references.push(value)
    else if (Array.isArray(value)) value.forEach((entry) => collectReferences(entry, references))
    else if (value && typeof value === 'object') Object.values(value).forEach((entry) => collectReferences(entry, references))
    return references
  }
  const uniqueReferences = [...new Set(collectReferences(storageReferences).filter(Boolean))]
  const cleanupResults = await Promise.allSettled(uniqueReferences.map((reference) => removePortalFile(reference)))
  cleanupResults.forEach((result) => {
    if (result.status === 'rejected') console.warn('Storage cleanup after website deletion failed:', result.reason?.message)
  })

  revalidatePath('/admin/network')
  revalidatePath('/admin/network/trashed')
  return { success: true, message: 'Website berhasil dihapus secara permanen.' }
}
