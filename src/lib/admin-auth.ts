import "server-only"
import { createHash, timingSafeEqual } from "crypto"
import { cookies } from "next/headers"

export const ADMIN_COOKIE = "absensi_admin"

function password() {
  return process.env.ADMIN_PASSWORD || "admin123"
}

export function adminToken() {
  return createHash("sha256").update("absensi:" + password()).digest("hex")
}

export function checkPassword(input: string) {
  const a = Buffer.from(createHash("sha256").update(input).digest("hex"))
  const b = Buffer.from(createHash("sha256").update(password()).digest("hex"))
  return timingSafeEqual(a, b)
}

export async function isAdmin() {
  const store = await cookies()
  return store.get(ADMIN_COOKIE)?.value === adminToken()
}
