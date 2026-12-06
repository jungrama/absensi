"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { Check, FileHeart, Paperclip, X } from "lucide-react"
import { initials, useAdminData } from "@/components/admin-data"
import { PageHeader } from "@/components/admin-shell"
import { DialogActions } from "@/components/admin-ui"
import { AttachmentPreview, LeaveStatusBadge, LeaveTypeBadge, leaveRange } from "@/components/leave-shared"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { formatDateTime } from "@/lib/format"
import type { LeaveRequest, LeaveStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

type Filter = "all" | LeaveStatus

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
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <LeaveTypeBadge type={leave.type} />
        <LeaveStatusBadge status={leave.status} />
        <span className="text-xs text-muted-foreground">Diajukan {formatDateTime(leave.createdAt)}</span>
      </div>
      <div className="rounded-lg bg-muted/60 p-3">
        <p className="mb-1 text-xs text-muted-foreground">Alasan</p>
        <p className="whitespace-pre-wrap">{leave.reason}</p>
      </div>
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground">{leave.type === "sakit" ? "Surat sakit" : "Lampiran"}</p>
        <AttachmentPreview leave={leave} />
      </div>
      <Field>
        <FieldLabel htmlFor="admin-note">Catatan admin (opsional)</FieldLabel>
        <Textarea
          id="admin-note"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Mis. alasan penolakan"
        />
      </Field>
      <DialogActions className="pt-0">
        <Button variant="destructive" disabled={!!busy} onClick={() => decide("rejected")}>
          {busy === "rejected" ? <Spinner /> : <X />} Tolak
        </Button>
        <Button className="bg-emerald-600 text-white hover:bg-emerald-700" disabled={!!busy} onClick={() => decide("approved")}>
          {busy === "approved" ? <Spinner /> : <Check />} Setujui
        </Button>
      </DialogActions>
    </div>
  )
}

export function AdminLeaves() {
  const { leaves, reload } = useAdminData()
  const [filter, setFilter] = useState<Filter>("pending")
  const [selected, setSelected] = useState<LeaveRequest | null>(null)

  const rows = useMemo(() => leaves.filter((l) => filter === "all" || l.status === filter), [leaves, filter])
  const count = (f: Filter) => (f === "all" ? leaves.length : leaves.filter((l) => l.status === f).length)
  const filters: { value: Filter; label: string }[] = [
    { value: "pending", label: "Menunggu" },
    { value: "approved", label: "Disetujui" },
    { value: "rejected", label: "Ditolak" },
    { value: "all", label: "Semua" },
  ]

  return (
    <>
      <PageHeader title="Izin / Sakit" description="Tinjau pengajuan izin dan sakit dari karyawan." />

      <ToggleGroup
        value={[filter]}
        onValueChange={(v: unknown[]) => v[0] && setFilter(v[0] as Filter)}
        variant="outline"
        className="flex-wrap"
      >
        {filters.map((f) => (
          <ToggleGroupItem
            key={f.value}
            value={f.value}
            className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {f.label}
            <Badge variant="secondary" className="ml-1 h-4 min-w-4 px-1 text-[10px] tabular-nums">
              {count(f.value)}
            </Badge>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <Card>
        <CardContent>
          {rows.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileHeart />
                </EmptyMedia>
                <EmptyTitle>Tidak ada pengajuan</EmptyTitle>
                <EmptyDescription>
                  {filter === "pending" ? "Semua pengajuan sudah ditinjau." : "Belum ada pengajuan dengan status ini."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              {/* HP: daftar kartu */}
              <ul className="divide-y md:hidden">
                {rows.map((l) => (
                  <li key={l.id}>
                    <button onClick={() => setSelected(l)} className="flex w-full items-start gap-3 py-3 text-left">
                      <Avatar className="size-9">
                        <AvatarFallback className="text-xs">{initials(l.userName)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-medium">{l.userName}</p>
                          {l.attachment && <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />}
                        </div>
                        <p className="text-xs text-muted-foreground">{leaveRange(l)}</p>
                        <p className="line-clamp-1 text-sm">{l.reason}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <LeaveTypeBadge type={l.type} />
                        <LeaveStatusBadge status={l.status} />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>

              {/* Desktop: tabel */}
              <Table className="hidden md:table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Karyawan</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Alasan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((l) => (
                    <TableRow key={l.id} className={cn(l.status === "pending" && "bg-amber-50/50 dark:bg-amber-900/10")}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8">
                            <AvatarFallback className="text-xs">{initials(l.userName)}</AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{l.userName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <LeaveTypeBadge type={l.type} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{leaveRange(l)}</TableCell>
                      <TableCell className="max-w-xs whitespace-normal">
                        <p className="line-clamp-2">
                          {l.attachment && <Paperclip className="mr-1 inline size-3.5 text-muted-foreground" />}
                          {l.reason}
                        </p>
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
            </>
          )}
        </CardContent>
      </Card>

      <ResponsiveDialog
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
        title={selected?.userName ?? ""}
        description={selected ? leaveRange(selected) : undefined}
        className="sm:max-w-lg"
      >
        {selected && (
          <DecideForm
            key={selected.id}
            leave={selected}
            onDone={() => {
              setSelected(null)
              reload()
            }}
          />
        )}
      </ResponsiveDialog>
    </>
  )
}
