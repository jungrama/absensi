import "server-only"
import { createHash, randomBytes } from "crypto"
import { cookies } from "next/headers"
import { createSession, deleteSession, getSessionUser } from "./db"

export const SESSION_COOKIE = "absensi_session"
const SESSION_DAYS = 60

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex")

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url")
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000)
  await createSession(hashToken(token), userId, expires)
  const store = await cookies()
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  })
}

export async function endSession() {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (token) await deleteSession(hashToken(token))
  store.delete(SESSION_COOKIE)
}

/** User yang sedang login (dari cookie sesi), atau null. */
export async function currentUser() {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token) return null
  return getSessionUser(hashToken(token))
}

export const unauthorized = () => Response.json({ error: "Silakan login dulu" }, { status: 401 })
