import { createHash } from "crypto"
import { cookies } from "next/headers"
import { getPinHash, setUserPin } from "@/lib/db"
import { hashPin, isWeakPin, PIN_RE, verifyPin } from "@/lib/pin"
import { currentUser, SESSION_COOKIE, unauthorized } from "@/lib/user-auth"

/** User mengganti PIN sendiri. Sesi lain (perangkat lain) ikut dikeluarkan. */
export async function PUT(req: Request) {
  const user = await currentUser()
  if (!user) return unauthorized()
  const { currentPin, newPin } = (await req.json()) as { currentPin?: string; newPin?: string }
  if (!(await verifyPin(String(currentPin ?? ""), await getPinHash(user.id)))) {
    return Response.json({ error: "PIN lama salah" }, { status: 400 })
  }
  if (!PIN_RE.test(String(newPin ?? ""))) return Response.json({ error: "PIN harus 6 angka" }, { status: 400 })
  if (isWeakPin(newPin!)) return Response.json({ error: "PIN terlalu mudah ditebak" }, { status: 400 })
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? ""
  await setUserPin(user.id, await hashPin(newPin!), {
    keepSessionHash: createHash("sha256").update(token).digest("hex"),
  })
  return Response.json({ ok: true })
}
