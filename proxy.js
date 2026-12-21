import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { getSessionSecretKey } from '@/lib/session-secret'
import { getAdminBaseUrl, getTenantBaseDomain } from '@/lib/tenant-url'

export async function proxy(request) {
  const { pathname, hostname } = request.nextUrl
  const host = (request.headers.get('host') || hostname).split(':')[0].toLowerCase()
  const tenantBaseDomain = getTenantBaseDomain().toLowerCase()
  const adminHost = new URL(getAdminBaseUrl()).hostname.toLowerCase()
  const isFrameworkOrApiPath = pathname.startsWith('/api/') || pathname === '/api' || pathname.startsWith('/_next/')

  // Path URLs kept for backward compatibility are redirected to the tenant's
  // canonical hostname, so admin links can never leave pmt.web.id/<tenant>.
  if (host === adminHost) {
    const [ , firstSegment, ...rest ] = pathname.split('/')
    const reserved = new Set(['admin', 'api', 'login', 'logout', 'password', 'forgot-password', 'reset-password', '_next', 'favicon.ico', 'robots.txt', 'sitemap.xml'])
    if (firstSegment && !reserved.has(firstSegment.toLowerCase()) && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(firstSegment)) {
      const url = request.nextUrl.clone()
      url.hostname = `${firstSegment.toLowerCase()}.${tenantBaseDomain}`
      url.port = ''
      url.protocol = 'https:'
      url.pathname = rest.length ? `/${rest.join('/')}` : '/'
      return NextResponse.redirect(url, 308)
    }
  }

  const tenantSuffix = `.${tenantBaseDomain}`
  if (!isFrameworkOrApiPath && host.endsWith(tenantSuffix)) {
    const tenantSlug = host.slice(0, -tenantSuffix.length)
    if (/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(tenantSlug)) {
      if (pathname === '/login') return NextResponse.redirect(`${getAdminBaseUrl()}/login`, 308)
      const url = request.nextUrl.clone()
      const firstSegment = pathname.split('/')[1]?.toLowerCase()
      const tenantPath = firstSegment === tenantSlug
        ? pathname.slice(tenantSlug.length + 1) || '/'
        : pathname
      url.pathname = `/${tenantSlug}${tenantPath === '/' ? '' : tenantPath}`
      return NextResponse.rewrite(url)
    }
  }

  const sessionCookie = request.cookies.get('session')?.value
  let user = null

  if (sessionCookie) {
    try {
      const { payload } = await jwtVerify(sessionCookie, getSessionSecretKey(), {
        algorithms: ['HS256'],
      })
      user = payload
    } catch {
      user = null
    }
  }

  if (pathname.startsWith('/admin') && !user) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (pathname === '/login' && user) {
    const url = request.nextUrl.clone()
    url.pathname = '/admin/network'
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
