import { getLoginInfo, recordLoginFailure, resetLoginFailures } from "@/lib/db"
import { normalizePhone } from "@/lib/phone"
import { PIN_RE, verifyPin } from "@/lib/pin"
import { startSession } from "@/lib/user-auth"

const MAX_ATTEMPTS = 5
const LOCK_MINUTES = 15
const GENERIC = "Nomor HP atau PIN salah"

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { phone?: string; pin?: string }
  const phone = normalizePhone(String(body.phone ?? ""))
  const pin = String(body.pin ?? "")
  if (!phone || !PIN_RE.test(pin)) return Response.json({ error: GENERIC }, { status: 401 })

  const info = await getLoginInfo(phone)
  if (info?.locked_until && info.locked_until > new Date()) {
    const mins = Math.ceil((info.locked_until.getTime() - Date.now()) / 60000)
    return Response.json(
      { error: `Terlalu banyak percobaan. Coba lagi dalam ${mins} menit.` },
      { status: 429 }
    )
  }
  // tetap hitung hash walau user tidak ada, supaya waktu respons tidak membocorkan nomor terdaftar
  const ok = await verifyPin(pin, info?.pin_hash ?? "scrypt$00$00")
  if (!info || !info.pin_hash || !ok) {
    if (info) await recordLoginFailure(info.id, MAX_ATTEMPTS, LOCK_MINUTES)
    return Response.json({ error: GENERIC }, { status: 401 })
  }
  await resetLoginFailures(info.id)
  await startSession(info.id)
  return Response.json({ ok: true })
}
