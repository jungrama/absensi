import { isAdmin } from "@/lib/admin-auth"
import { getPhotoOwner } from "@/lib/db"
import { readPhoto } from "@/lib/storage"
import { currentUser } from "@/lib/user-auth"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}\.jpg$/.test(id)) return new Response("Not found", { status: 404 })
  // foto hanya bisa dilihat pemiliknya dan admin
  if (!(await isAdmin())) {
    const [user, owner] = await Promise.all([currentUser(), getPhotoOwner(id)])
    if (!user || user.id !== owner) return new Response("Forbidden", { status: 403 })
  }
  const body = await readPhoto(id)
  if (!body) return new Response("Not found", { status: 404 })
  return new Response(body, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  })
}
