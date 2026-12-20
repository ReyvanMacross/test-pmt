import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { getSessionSecretKey } from '@/lib/session-secret'

export async function proxy(request) {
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

  const { pathname } = request.nextUrl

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
