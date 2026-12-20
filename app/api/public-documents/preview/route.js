import { NextResponse } from 'next/server'
import { getPortalStorageBucket } from '@/lib/storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const configuredProjectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
    if (!configuredProjectUrl) return NextResponse.json({ error: 'Storage belum dikonfigurasi.' }, { status: 503 })

    const projectUrl = new URL(configuredProjectUrl)
    const requestedUrl = new URL(request.url).searchParams.get('url')
    if (!requestedUrl) return NextResponse.json({ error: 'Tautan dokumen tidak tersedia.' }, { status: 400 })
    const fileUrl = new URL(requestedUrl)
    const bucket = getPortalStorageBucket()
    const allowedPath = `/storage/v1/object/public/${bucket}/`

    if (fileUrl.protocol !== projectUrl.protocol || fileUrl.host !== projectUrl.host || !fileUrl.pathname.startsWith(allowedPath)) {
      return NextResponse.json({ error: 'Sumber pratinjau dokumen tidak diizinkan.' }, { status: 403 })
    }

    const upstream = await fetch(fileUrl, { cache: 'no-store', redirect: 'error' })
    if (!upstream.ok || !upstream.body) return NextResponse.json({ error: 'PDF tidak dapat dimuat dari storage.' }, { status: upstream.status || 502 })

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300',
      },
    })
  } catch (error) {
    console.error('Public document preview proxy error:', error)
    return NextResponse.json({ error: 'Pratinjau PDF gagal dimuat.' }, { status: 502 })
  }
}
