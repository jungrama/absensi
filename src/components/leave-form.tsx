"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Loader2, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { LocalUser } from "@/lib/local-user"
import { dateKey } from "@/lib/recap"
import type { LeaveType } from "@/lib/types"
import { cn } from "@/lib/utils"

const MAX_UPLOAD = 4 * 1024 * 1024

/** Perkecil foto besar (mis. foto surat dari kamera HP) supaya muat batas upload. */
async function compressImage(file: File): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size < 1.5 * 1024 * 1024) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85))
    return blob ? new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : file
  } catch {
    return file
  }
}

function LeaveForm({ user, onDone }: { user: LocalUser; onDone: () => void }) {
  const [type, setType] = useState<LeaveType>("sakit")
  const [startDate, setStartDate] = useState(() => dateKey(new Date()))
  const [endDate, setEndDate] = useState(() => dateKey(new Date()))
  const [reason, setReason] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (endDate < startDate) return toast.error("Tanggal selesai tidak boleh sebelum tanggal mulai")
    if (!reason.trim()) return toast.error("Alasan wajib diisi")
    if (type === "sakit" && !file) return toast.error("Lampirkan foto/PDF surat sakit")
    setBusy(true)
    try {
      const fd = new FormData()
      fd.set("userId", user.id)
      fd.set("type", type)
      fd.set("startDate", startDate)
      fd.set("endDate", endDate)
      fd.set("reason", reason.trim())
      if (file) {
        const upload = await compressImage(file)
        if (upload.size > MAX_UPLOAD) throw new Error("Ukuran lampiran maksimal 4 MB")
        fd.set("file", upload, upload.name)
      }
      const res = await fetch("/api/leave", { method: "POST", body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Gagal mengirim pengajuan")
      toast.success("Pengajuan terkirim, menunggu persetujuan admin")
      onDone()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Ajukan Izin / Sakit</DialogTitle>
        <DialogDescription>Pengajuan akan ditinjau admin.</DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
        {(["sakit", "izin"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={cn(
              "rounded-md py-1.5 text-sm capitalize transition",
              type === t ? "bg-background font-medium shadow-sm" : "text-muted-foreground"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="leave-start">Dari tanggal</Label>
          <Input
            id="leave-start"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value)
              if (e.target.value > endDate) setEndDate(e.target.value)
            }}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="leave-end">Sampai tanggal</Label>
          <Input
            id="leave-end"
            type="date"
            value={endDate}
            min={startDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="leave-reason">Alasan</Label>
        <Textarea
          id="leave-reason"
          value={reason}
          maxLength={1000}
          onChange={(e) => setReason(e.target.value)}
          placeholder={type === "sakit" ? "Mis. demam, disarankan istirahat 2 hari" : "Mis. urusan keluarga"}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="leave-file">
          {type === "sakit" ? "Surat sakit (wajib)" : "Lampiran (opsional)"}
        </Label>
        <Input
          id="leave-file"
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <p className="text-xs text-muted-foreground">Foto atau PDF, maksimal 4 MB.</p>
      </div>

      <DialogFooter>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Send />} Kirim Pengajuan
        </Button>
      </DialogFooter>
    </form>
  )
}

export function LeaveFormDialog({
  user,
  open,
  onOpenChange,
  onSaved,
}: {
  user: LocalUser
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {open && (
          <LeaveForm
            user={user}
            onDone={() => {
              onOpenChange(false)
              onSaved()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
