import { isAdmin } from "@/lib/admin-auth"
import { currentUser } from "@/lib/user-auth"

// Proxy tile OpenStreetMap supaya bisa digambar ke canvas tanpa masalah CORS.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ z: string; x: string; y: string }> }
) {
  if (!(await isAdmin()) && !(await currentUser())) return new Response("Unauthorized", { status: 401 })
  const { z, x, y } = await params
  const [zi, xi, yi] = [z, x, y].map((v) => parseInt(v, 10))
  const max = 2 ** zi
  if (![zi, xi, yi].every(Number.isInteger) || zi < 0 || zi > 19 || xi < 0 || yi < 0 || xi >= max || yi >= max) {
    return new Response("Bad tile", { status: 400 })
  }
  const res = await fetch(`https://tile.openstreetmap.org/${zi}/${xi}/${yi}.png`, {
    headers: { "User-Agent": "absensi-app/1.0" },
  })
  if (!res.ok) return new Response("Tile error", { status: 502 })
  return new Response(await res.arrayBuffer(), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  })
}
