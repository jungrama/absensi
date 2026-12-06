"use client"

import { FileText } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { parseDateKey } from "@/lib/recap"
import type { LeaveRequest } from "@/lib/types"
import { daysBetween } from "@/lib/validate"
import { cn } from "@/lib/utils"

export function LeaveTypeBadge({ type }: { type: LeaveRequest["type"] }) {
  return (
    <Badge className={type === "sakit" ? "bg-sky-600 text-white" : "bg-amber-500 text-white"}>
      {type === "sakit" ? "Sakit" : "Izin"}
    </Badge>
  )
}

export function LeaveStatusBadge({ status }: { status: LeaveRequest["status"] }) {
  const map = {
    pending: ["Menunggu", "bg-muted text-foreground"],
    approved: ["Disetujui", "bg-emerald-600 text-white"],
    rejected: ["Ditolak", "bg-red-600 text-white"],
  } as const
  const [label, cls] = map[status]
  return <Badge className={cls}>{label}</Badge>
}

export function leaveRange(l: Pick<LeaveRequest, "startDate" | "endDate">) {
  const fmt = (k: string, withYear: boolean) =>
    new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", ...(withYear && { year: "numeric" }) }).format(
      parseDateKey(k)
    )
  const days = daysBetween(l.startDate, l.endDate)
  const range = l.startDate === l.endDate ? fmt(l.startDate, true) : `${fmt(l.startDate, false)} – ${fmt(l.endDate, true)}`
  return `${range} (${days} hari)`
}

export function attachmentUrl(l: LeaveRequest, userId?: string) {
  return `/api/leave/${l.id}/file${userId ? `?userId=${encodeURIComponent(userId)}` : ""}`
}

export function AttachmentPreview({ leave, userId, className }: { leave: LeaveRequest; userId?: string; className?: string }) {
  if (!leave.attachment) return <p className="text-sm text-muted-foreground">Tidak ada lampiran.</p>
  const url = attachmentUrl(leave, userId)
  const isImage = leave.attachmentType?.startsWith("image/") && !leave.attachmentType.includes("hei")
  return isImage ? (
    <a href={url} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Lampiran" className={cn("max-h-80 w-full rounded-md bg-muted object-contain", className)} />
    </a>
  ) : (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"
    >
      <FileText className="size-4" /> Buka lampiran ({leave.attachment.split(".").pop()?.toUpperCase()})
    </a>
  )
}
