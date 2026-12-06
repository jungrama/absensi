"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { User } from "@/lib/types"
import { cn } from "@/lib/utils"

function SettingsForm({ user, departments, onDone }: { user: User; departments: string[]; onDone: () => void }) {
  const [name, setName] = useState(user.name)
  const [department, setDepartment] = useState(user.department)
  const [hasShift, setHasShift] = useState(user.hasShift)
  const [busy, setBusy] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, department, hasShift }),
    })
    setBusy(false)
    if (!res.ok) return toast.error((await res.json()).error ?? "Gagal menyimpan")
    toast.success("Data karyawan disimpan")
    onDone()
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Atur Karyawan</DialogTitle>
        <DialogDescription>Divisi dipakai untuk pengelompokan di Jadwal.</DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor="u-name">Nama</Label>
        <Input id="u-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="u-dept">Divisi</Label>
        <Input
          id="u-dept"
          list="dept-options"
          value={department}
          maxLength={60}
          placeholder="Mis. Office, House Keeping"
          onChange={(e) => setDepartment(e.target.value)}
        />
        <datalist id="dept-options">
          {departments.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      </div>
      <div className="space-y-1.5">
        <Label>Jenis kerja</Label>
        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
          {[
            [false, "Non-shift (✓)"],
            [true, "Shift (P/MDL/S/M)"],
          ].map(([value, label]) => (
            <button
              key={String(value)}
              type="button"
              onClick={() => setHasShift(value as boolean)}
              className={cn(
                "rounded-md py-1.5 text-sm transition",
                hasShift === value ? "bg-background font-medium shadow-sm" : "text-muted-foreground"
              )}
            >
              {label as string}
            </button>
          ))}
        </div>
      </div>
      <DialogFooter>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Simpan
        </Button>
      </DialogFooter>
    </form>
  )
}

export function UserSettingsDialog({
  user,
  departments,
  onClose,
  onSaved,
}: {
  user: User | null
  departments: string[]
  onClose: () => void
  onSaved: () => void
}) {
  return (
    <Dialog open={!!user} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        {user && (
          <SettingsForm
            key={user.id}
            user={user}
            departments={departments}
            onDone={() => {
              onClose()
              onSaved()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
