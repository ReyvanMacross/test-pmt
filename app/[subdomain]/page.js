import { notFound } from 'next/navigation'
import PublicPortalHome from './PublicPortalHome'
import { getPublicPortal, getPublicWebsite } from '@/lib/public-portal'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const { subdomain } = await params
  try {
    const website = await getPublicWebsite(subdomain)
    return website ? { title: `${website.name} — Portal Resmi`, description: `Portal resmi ${website.name}, Pemerintah Kota Bandung.` } : { title: 'Portal tidak ditemukan' }
  } catch {
    return { title: 'Portal Resmi — Pemerintah Kota Bandung' }
  }
}

export default async function PublicPortalPage({ params }) {
  const { subdomain } = await params
  const portal = await getPublicPortal(subdomain)
  if (!portal) notFound()
  return <PublicPortalHome portal={portal}/>
}
