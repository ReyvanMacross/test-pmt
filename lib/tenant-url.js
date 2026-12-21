const DEFAULT_TENANT_BASE_DOMAIN = 'bandungviewprov.web.id'

export function getTenantBaseDomain() {
  return String(process.env.NEXT_PUBLIC_TENANT_BASE_DOMAIN || DEFAULT_TENANT_BASE_DOMAIN)
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '')
}

export function getAdminBaseUrl() {
  const domain = String(process.env.NEXT_PUBLIC_ADMIN_DOMAIN || 'pmt.web.id')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '')
  return `https://${domain}`
}

export function getTenantPublicUrl(subdomain, pathname = '') {
  const slug = String(subdomain || '').trim().toLowerCase()
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) return '/'
  const path = pathname ? `/${String(pathname).replace(/^\/+/, '')}` : ''
  if (process.env.NODE_ENV !== 'production' && !process.env.NEXT_PUBLIC_TENANT_BASE_DOMAIN) {
    return `/${slug}${path}`
  }
  return `https://${slug}.${getTenantBaseDomain()}${path}`
}
