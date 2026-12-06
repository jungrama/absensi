import { randomUUID } from "crypto"
import { isAdmin } from "@/lib/admin-auth"
import { createUser, PhoneTakenError } from "@/lib/db"
import { normalizePhone } from "@/lib/phone"
import { generatePin, hashPin, isWeakPin, PIN_RE } from "@/lib/pin"

/** Admin mendaftarkan karyawan. PIN kosong → dibuat otomatis dan dikembalikan sekali. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const body = (await req.json()) as {
    name?: string
    phone?: string
    pin?: string
    department?: string
    hasShift?: boolean
  }
  const bad = (error: string) => Response.json({ error }, { status: 400 })
  const name = body.name?.trim().slice(0, 80)
  if (!name) return bad("Nama wajib diisi")
  const phone = normalizePhone(String(body.phone ?? ""))
  if (!phone) return bad("Nomor HP tidak valid")
  const pin = body.pin ? String(body.pin) : generatePin()
  if (!PIN_RE.test(pin)) return bad("PIN harus 6 angka")
  if (isWeakPin(pin)) return bad("PIN terlalu mudah ditebak")
  try {
    const user = await createUser({
      id: randomUUID(),
      name,
      phone,
      pinHash: await hashPin(pin),
      department: String(body.department ?? "").trim().slice(0, 60),
      hasShift: !!body.hasShift,
    })
    return Response.json({ user, pin })
  } catch (e) {
    if (e instanceof PhoneTakenError) return bad("Nomor HP sudah dipakai karyawan lain")
    throw e
  }
}
