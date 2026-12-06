import { updateDB } from "@/lib/db"

export async function POST(req: Request) {
  const { id, name } = (await req.json()) as { id?: string; name?: string }
  const cleanName = name?.trim().slice(0, 80)
  if (!id || !/^[\w-]{8,64}$/.test(id) || !cleanName) {
    return Response.json({ error: "Data tidak valid" }, { status: 400 })
  }
  const user = await updateDB((db) => {
    const existing = db.users.find((u) => u.id === id)
    if (existing) {
      existing.name = cleanName
      return existing
    }
    const u = { id, name: cleanName, createdAt: new Date().toISOString() }
    db.users.push(u)
    return u
  })
  return Response.json({ user })
}
