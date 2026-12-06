"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { Check, Loader2, Paperclip, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { AttachmentPreview, LeaveStatusBadge, LeaveTypeBadge, leaveRange } from "@/components/leave-shared"
import { formatDateTime } from "@/lib/format"
import type { LeaveRequest, LeaveStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

type Filter = "pending" | "all" | LeaveStatus

function DecideDialog({
  leave,
  onClose,
  onDone,
}: {
  leave: LeaveRequest | null
  onClose: () => void
  onDone: () => void
}) {
  return (
    <Dialog open={!!leave} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {leave && <DecideForm key={leave.id} leave={leave} onDone={onDone} />}
      </DialogContent>
    </Dialog>
  )
}

function DecideForm({ leave, onDone }: { leave: LeaveRequest; onDone: () => void }) {
  const [note, setNote] = useState(leave.adminNote)
  const [busy, setBusy] = useState<"approved" | "rejected" | null>(null)

  async function decide(status: "approved" | "rejected") {
    setBusy(status)
    const res = await fetch(`/api/admin/leave/${leave.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, note }),
    })
    setBusy(null)
    if (!res.ok) return toast.error((await res.json()).error ?? "Gagal menyimpan")
    toast.success(status === "approved" ? "Pengajuan disetujui" : "Pengajuan ditolak")
    onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          {leave.userName} <LeaveTypeBadge type={leave.type} /> <LeaveStatusBadge status={leave.status} />
        </DialogTitle>
        <DialogDescription>{leaveRange(leave)}</DialogDescription>
      </DialogHeader>
      <div className="space-y-3 text-sm">
        <div>
          <p className="text-xs text-muted-foreground">Alasan</p>
          <p className="whitespace-pre-wrap">{leave.reason}</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{leave.type === "sakit" ? "Surat sakit" : "Lampiran"}</p>
          <AttachmentPreview leave={leave} />
        </div>
        <p className="text-xs text-muted-foreground">Diajukan {formatDateTime(leave.createdAt)}</p>
        <div className="space-y-1.5">
          <Label htmlFor="admin-note">Catatan admin (opsional)</Label>
          <Textarea
            id="admin-note"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Mis. alasan penolakan"
          />
        </div>
      </div>
      <DialogFooter className="gap-2">
        <Button variant="destructive" disabled={!!busy} onClick={() => decide("rejected")}>
          {busy === "rejected" ? <Loader2 className="animate-spin" /> : <X />} Tolak
        </Button>
        <Button
          className="bg-emerald-600 text-white hover:bg-emerald-700"
          disabled={!!busy}
          onClick={() => decide("approved")}
        >
          {busy === "approved" ? <Loader2 className="animate-spin" /> : <Check />} Setujui
        </Button>
      </DialogFooter>
    </>
  )
}

export function AdminLeaves({ leaves, onChanged }: { leaves: LeaveRequest[]; onChanged: () => void }) {
  const [filter, setFilter] = useState<Filter>("pending")
  const [selected, setSelected] = useState<LeaveRequest | null>(null)

  const rows = useMemo(
    () => leaves.filter((l) => filter === "all" || l.status === filter),
    [leaves, filter]
  )
  const count = (s: LeaveStatus) => leaves.filter((l) => l.status === s).length

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["pending", `Menunggu (${count("pending")})`],
              ["approved", `Disetujui (${count("approved")})`],
              ["rejected", `Ditolak (${count("rejected")})`],
              ["all", `Semua (${leaves.length})`],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? "default" : "outline"}
              onClick={() => setFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead>Tanggal</TableHead>
              <TableHead>Alasan</TableHead>
              <TableHead>Lampiran</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  Tidak ada pengajuan.
                </TableCell>
              </TableRow>
            )}
            {rows.map((l) => (
              <TableRow key={l.id} className={cn(l.status === "pending" && "bg-amber-50/50 dark:bg-amber-900/10")}>
                <TableCell className="font-medium">{l.userName}</TableCell>
                <TableCell>
                  <LeaveTypeBadge type={l.type} />
                </TableCell>
                <TableCell className="whitespace-nowrap">{leaveRange(l)}</TableCell>
                <TableCell className="max-w-xs whitespace-normal">
                  <p className="line-clamp-2">{l.reason}</p>
                </TableCell>
                <TableCell>
                  {l.attachment ? <Paperclip className="size-4 text-muted-foreground" /> : "-"}
                </TableCell>
                <TableCell>
                  <LeaveStatusBadge status={l.status} />
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant={l.status === "pending" ? "default" : "outline"} onClick={() => setSelected(l)}>
                    {l.status === "pending" ? "Tinjau" : "Detail"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
      <DecideDialog
        leave={selected}
        onClose={() => setSelected(null)}
        onDone={() => {
          setSelected(null)
          onChanged()
        }}
      />
    </Card>
  )
}
