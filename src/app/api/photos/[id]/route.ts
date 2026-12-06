import { readPhoto } from "@/lib/storage"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}\.jpg$/.test(id)) return new Response("Not found", { status: 404 })
  const body = await readPhoto(id)
  if (!body) return new Response("Not found", { status: 404 })
  return new Response(body, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  })
}
