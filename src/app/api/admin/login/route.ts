import { cookies } from "next/headers"
import { ADMIN_COOKIE, adminToken, checkPassword } from "@/lib/admin-auth"

export async function POST(req: Request) {
  const { password } = (await req.json()) as { password?: string }
  if (!password || !checkPassword(password)) {
    return Response.json({ error: "Password salah" }, { status: 401 })
  }
  const store = await cookies()
  store.set(ADMIN_COOKIE, adminToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  })
  return Response.json({ ok: true })
}
