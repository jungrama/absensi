import { promises as fs } from "fs"
import path from "path"
import { PHOTO_DIR } from "@/lib/db"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}\.jpg$/.test(id)) return new Response("Not found", { status: 404 })
  try {
    const file = await fs.readFile(path.join(PHOTO_DIR, id))
    return new Response(file, {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
    })
  } catch {
    return new Response("Not found", { status: 404 })
  }
}
