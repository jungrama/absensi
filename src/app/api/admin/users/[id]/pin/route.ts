import { isAdmin } from "@/lib/admin-auth"
import { setUserPin } from "@/lib/db"
import { generatePin, hashPin, isWeakPin, PIN_RE } from "@/lib/pin"

/** Admin mengatur ulang PIN karyawan (mis. lupa PIN). Semua sesi karyawan itu dikeluarkan. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const body = (await req.json().catch(() => ({}))) as { pin?: string }
  const pin = body.pin ? String(body.pin) : generatePin()
  if (!PIN_RE.test(pin)) return Response.json({ error: "PIN harus 6 angka" }, { status: 400 })
  if (isWeakPin(pin)) return Response.json({ error: "PIN terlalu mudah ditebak" }, { status: 400 })
  const ok = await setUserPin(id, await hashPin(pin))
  if (!ok) return Response.json({ error: "User tidak ditemukan" }, { status: 404 })
  return Response.json({ pin })
}
