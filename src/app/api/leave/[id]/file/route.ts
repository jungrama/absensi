import { isAdmin } from "@/lib/admin-auth"
import { getLeave } from "@/lib/db"
import { readFile } from "@/lib/storage"
import { currentUser } from "@/lib/user-auth"

/** Lampiran hanya bisa dibuka admin atau pemilik pengajuan. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 })
  const leave = await getLeave(id)
  if (!leave?.attachment) return new Response("Not found", { status: 404 })
  const user = await currentUser()
  if (user?.id !== leave.userId && !(await isAdmin())) return new Response("Forbidden", { status: 403 })
  const body = await readFile(`leave/${leave.attachment}`)
  if (!body) return new Response("Not found", { status: 404 })
  return new Response(body, {
    headers: {
      "Content-Type": leave.attachmentType ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="surat-${leave.type}-${leave.startDate}.${leave.attachment.split(".").pop()}"`,
      "Cache-Control": "private, max-age=3600",
    },
  })
}
