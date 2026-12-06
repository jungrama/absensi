import { upsertUser } from "@/lib/db"

export async function POST(req: Request) {
  const { id, name } = (await req.json()) as { id?: string; name?: string }
  const cleanName = name?.trim().slice(0, 80)
  if (!id || !/^[\w-]{8,64}$/.test(id) || !cleanName) {
    return Response.json({ error: "Data tidak valid" }, { status: 400 })
  }
  const user = await upsertUser(id, cleanName)
  return Response.json({ user })
}
