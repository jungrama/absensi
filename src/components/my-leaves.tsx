"use client"

import { useState } from "react"
import { toast } from "sonner"
import { ChevronRight, Paperclip } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { AttachmentPreview, LeaveStatusBadge, LeaveTypeBadge, leaveRange } from "@/components/leave-shared"
import { useSession } from "@/lib/session"
import type { LeaveRequest } from "@/lib/types"

export function MyLeaves({ items }: { items: LeaveRequest[] }) {
  const { reloadLeaves } = useSession()
  const [selected, setSelected] = useState<LeaveRequest | null>(null)
  const [cancelling, setCancelling] = useState(false)

  async function cancel(l: LeaveRequest) {
    setCancelling(true)
    const res = await fetch(`/api/leave/${l.id}`, { method: "DELETE" })
    setCancelling(false)
    if (!res.ok) return toast.error((await res.json()).error ?? "Gagal membatalkan")
    toast.success("Pengajuan dibatalkan")
    setSelected(null)
    reloadLeaves()
  }

  return (
    <>
      <ItemGroup className="gap-2">
        {items.map((l) => (
          <Item key={l.id} variant="outline" className="bg-card" render={<button onClick={() => setSelected(l)} />}>
            <ItemContent className="min-w-0">
              <ItemTitle className="flex-wrap gap-1.5">
                <LeaveTypeBadge type={l.type} />
                <LeaveStatusBadge status={l.status} />
                {l.attachment && <Paperclip className="size-3.5 text-muted-foreground" />}
              </ItemTitle>
              <p className="text-sm font-medium">{leaveRange(l)}</p>
              <ItemDescription className="line-clamp-1">{l.reason}</ItemDescription>
              {l.adminNote && (
                <ItemDescription className="line-clamp-1 text-xs">Catatan admin: {l.adminNote}</ItemDescription>
              )}
            </ItemContent>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Item>
        ))}
      </ItemGroup>

      <ResponsiveDialog
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
        title={
          selected && (
            <span className="flex items-center gap-2">
              <LeaveTypeBadge type={selected.type} /> <LeaveStatusBadge status={selected.status} />
            </span>
          )
        }
        description={selected && leaveRange(selected)}
        footer={
          selected?.status === "pending" && (
            <Button variant="destructive" className="w-full" disabled={cancelling} onClick={() => cancel(selected)}>
              {cancelling && <Spinner />} Batalkan pengajuan
            </Button>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">Alasan</p>
              <p className="whitespace-pre-wrap">{selected.reason}</p>
            </div>
            <AttachmentPreview leave={selected} />
            {selected.adminNote && (
              <div className="rounded-lg bg-muted px-3 py-2">
                <p className="text-xs font-medium text-muted-foreground">Catatan admin</p>
                <p>{selected.adminNote}</p>
              </div>
            )}
          </div>
        )}
      </ResponsiveDialog>
    </>
  )
}
