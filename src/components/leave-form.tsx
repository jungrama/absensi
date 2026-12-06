"use client"

import { useState } from "react"
import { toast } from "sonner"
import { CalendarOff, Paperclip, Send, Stethoscope } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { dateKey } from "@/lib/recap"
import { useSession } from "@/lib/session"
import type { LeaveType } from "@/lib/types"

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

function LeaveForm({ onDone }: { onDone: () => void }) {
  const { reloadLeaves } = useSession()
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
      await reloadLeaves()
      onDone()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id="leave-form" onSubmit={submit}>
      <FieldGroup className="gap-5">
        <ToggleGroup
          value={[type]}
          onValueChange={(v: string[]) => v[0] && setType(v[0] as LeaveType)}
          variant="outline"
          className="w-full *:h-11 *:flex-1"
        >
          <ToggleGroupItem value="sakit">
            <Stethoscope /> Sakit
          </ToggleGroupItem>
          <ToggleGroupItem value="izin">
            <CalendarOff /> Izin
          </ToggleGroupItem>
        </ToggleGroup>

        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor="leave-start">Dari tanggal</FieldLabel>
            <Input
              id="leave-start"
              type="date"
              value={startDate}
              className="h-11"
              onChange={(e) => {
                setStartDate(e.target.value)
                if (e.target.value > endDate) setEndDate(e.target.value)
              }}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="leave-end">Sampai tanggal</FieldLabel>
            <Input
              id="leave-end"
              type="date"
              value={endDate}
              min={startDate}
              className="h-11"
              onChange={(e) => setEndDate(e.target.value)}
              required
            />
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="leave-reason">Alasan</FieldLabel>
          <Textarea
            id="leave-reason"
            value={reason}
            maxLength={1000}
            rows={3}
            onChange={(e) => setReason(e.target.value)}
            placeholder={type === "sakit" ? "Mis. demam, disarankan istirahat 2 hari" : "Mis. urusan keluarga"}
            required
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="leave-file">{type === "sakit" ? "Surat sakit (wajib)" : "Lampiran (opsional)"}</FieldLabel>
          <label
            htmlFor="leave-file"
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed p-4 transition hover:bg-muted/50"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Paperclip className="size-5 text-muted-foreground" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{file ? file.name : "Pilih foto atau PDF"}</span>
              <span className="block text-xs text-muted-foreground">
                {file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : "Bisa langsung foto surat dari kamera"}
              </span>
            </span>
          </label>
          <input
            id="leave-file"
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <FieldDescription>Foto besar dikompres otomatis. Maksimal 4 MB.</FieldDescription>
        </Field>

        <Button type="submit" size="lg" className="h-11 w-full" disabled={busy}>
          {busy ? <Spinner /> : <Send />} Kirim Pengajuan
        </Button>
      </FieldGroup>
    </form>
  )
}

export function LeaveFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Ajukan Izin / Sakit"
      description="Pengajuan akan ditinjau admin."
    >
      {open && <LeaveForm onDone={() => onOpenChange(false)} />}
    </ResponsiveDialog>
  )
}
