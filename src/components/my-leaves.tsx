"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Paperclip } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AttachmentPreview, LeaveStatusBadge, LeaveTypeBadge, leaveRange } from "@/components/leave-shared"
import type { LeaveRequest } from "@/lib/types"

export function MyLeaves({ items, userId, onChanged }: { items: LeaveRequest[]; userId: string; onChanged: () => void }) {
  const [selected, setSelected] = useState<LeaveRequest | null>(null)
  const [cancelling, setCancelling] = useState(false)

  if (items.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">Belum ada pengajuan.</p>
  }

  async function cancel(l: LeaveRequest) {
    setCancelling(true)
    const res = await fetch(`/api/leave/${l.id}?userId=${encodeURIComponent(userId)}`, { method: "DELETE" })
    setCancelling(false)
    if (!res.ok) return toast.error((await res.json()).error ?? "Gagal membatalkan")
    toast.success("Pengajuan dibatalkan")
    setSelected(null)
    onChanged()
  }

  return (
    <>
      <ul className="divide-y">
        {items.map((l) => (
          <li key={l.id}>
            <button onClick={() => setSelected(l)} className="w-full space-y-1 py-3 text-left hover:bg-muted/50">
              <div className="flex flex-wrap items-center gap-2">
                <LeaveTypeBadge type={l.type} />
                <LeaveStatusBadge status={l.status} />
                <span className="text-xs text-muted-foreground">{leaveRange(l)}</span>
                {l.attachment && <Paperclip className="size-3 text-muted-foreground" />}
              </div>
              <p className="line-clamp-1 text-sm">{l.reason}</p>
              {l.adminNote && <p className="text-xs text-muted-foreground">Catatan admin: {l.adminNote}</p>}
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <LeaveTypeBadge type={selected.type} /> <LeaveStatusBadge status={selected.status} />
                </DialogTitle>
                <DialogDescription>{leaveRange(selected)}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <p className="whitespace-pre-wrap">{selected.reason}</p>
                <AttachmentPreview leave={selected} userId={userId} />
                {selected.adminNote && (
                  <p className="rounded-md bg-muted px-3 py-2 text-xs">Catatan admin: {selected.adminNote}</p>
                )}
                {selected.status === "pending" && (
                  <Button variant="destructive" className="w-full" disabled={cancelling} onClick={() => cancel(selected)}>
                    Batalkan pengajuan
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
