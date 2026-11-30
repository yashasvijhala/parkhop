import { eq } from 'drizzle-orm'
import { type NextRequest, NextResponse } from 'next/server'
import { db } from '~/db'
import { spotPhotosTable } from '~/db/schema'

/**
 * Serves a spot photo stored as a data URL. Photo ids are random, and a
 * photo never changes once added, so browsers may keep it for a year.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ photoId: string }> }
) {
  const { photoId } = await params
  const photo = await db.query.spotPhotosTable.findFirst({
    where: eq(spotPhotosTable.id, photoId),
    columns: { image: true }
  })
  const match = photo?.image.match(/^data:(image\/[a-z+.-]+);base64,(.+)$/)
  if (!match) return new NextResponse('Not found', { status: 404 })
  return new NextResponse(Buffer.from(match[2]!, 'base64'), {
    headers: {
      'Content-Type': match[1]!,
      'Cache-Control': 'public, max-age=31536000, immutable',
      // Vercel's CDN keeps it too, so the database is read once per photo.
      'CDN-Cache-Control': 'public, max-age=31536000, immutable'
    }
  })
}
