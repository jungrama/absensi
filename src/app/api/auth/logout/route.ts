import { endSession } from "@/lib/user-auth"

export async function POST() {
  await endSession()
  return Response.json({ ok: true })
}
