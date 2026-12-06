"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  ClipboardList,
  Copy,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Phone,
  Search,
  ShieldAlert,
  Trash2,
  TriangleAlert,
  UserPlus,
  Users,
} from "lucide-react"
import { initials, useAdminData, type AdminUser } from "@/components/admin-data"
import { PageHeader } from "@/components/admin-shell"
import { DialogActions } from "@/components/admin-ui"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDateTime } from "@/lib/format"
import { formatPhone } from "@/lib/phone"

const canLogin = (u: AdminUser) => !!u.phone && u.hasPin

function LoginBadge({ user }: { user: AdminUser }) {
  if (canLogin(user)) return <Badge className="bg-emerald-600 text-white">Aktif</Badge>
  return (
    <Badge variant="outline" className="border-amber-400 text-amber-700 dark:text-amber-300">
      <ShieldAlert /> {user.phone ? "Belum ada PIN" : "Belum ada no. HP"}
    </Badge>
  )
}

// ---------- Form tambah / edit ----------

function EmployeeForm({
  user,
  departments,
  onCreated,
  onSaved,
}: {
  user: AdminUser | null
  departments: string[]
  onCreated: (r: { name: string; phone: string; pin: string }) => void
  onSaved: () => void
}) {
  const isNew = !user
  const [name, setName] = useState(user?.name ?? "")
  const [phone, setPhone] = useState(user?.phone ? formatPhone(user.phone) : "")
  const [department, setDepartment] = useState(user?.department ?? "")
  const [hasShift, setHasShift] = useState(user?.hasShift ?? false)
  const [pin, setPin] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pin && pin.length !== 6) return toast.error("PIN harus 6 angka (atau kosongkan untuk dibuat otomatis)")
    setBusy(true)
    const res = await fetch(isNew ? "/api/admin/users" : `/api/admin/users/${encodeURIComponent(user.id)}`, {
      method: isNew ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, department, hasShift, ...(isNew && pin ? { pin } : {}) }),
    })
    setBusy(false)
    const data = await res.json()
    if (!res.ok) return toast.error(data.error ?? "Gagal menyimpan")
    if (isNew) {
      toast.success("Karyawan ditambahkan")
      onCreated({ name: data.user.name, phone: data.user.phone, pin: data.pin })
    } else {
      toast.success("Data karyawan disimpan")
      onSaved()
    }
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="emp-name">Nama lengkap</FieldLabel>
          <Input id="emp-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required autoFocus={isNew} />
        </Field>
        <Field>
          <FieldLabel htmlFor="emp-phone">Nomor HP</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <Phone />
            </InputGroupAddon>
            <InputGroupInput
              id="emp-phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="0812-3456-7890"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required={isNew}
            />
          </InputGroup>
          <FieldDescription>Dipakai karyawan untuk login. Format 08… atau +62….</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="emp-dept">Divisi</FieldLabel>
          <Input
            id="emp-dept"
            list="emp-dept-options"
            value={department}
            maxLength={60}
            placeholder="Mis. Office, House Keeping"
            onChange={(e) => setDepartment(e.target.value)}
          />
          <datalist id="emp-dept-options">
            {departments.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          <FieldDescription>Pengelompokan di Jadwal Tim.</FieldDescription>
        </Field>
        <Field orientation="horizontal" className="rounded-lg border p-3">
          <div className="flex-1 space-y-0.5">
            <FieldLabel htmlFor="emp-shift">Karyawan shift</FieldLabel>
            <FieldDescription>Jadwal tampil P / MDL / S / M, bukan ✓.</FieldDescription>
          </div>
          <Switch id="emp-shift" checked={hasShift} onCheckedChange={setHasShift} />
        </Field>
        {isNew && (
          <Field>
            <FieldLabel>PIN login (opsional)</FieldLabel>
            <InputOTP maxLength={6} inputMode="numeric" pattern="^[0-9]*$" value={pin} onChange={setPin}>
              <InputOTPGroup>
                {Array.from({ length: 6 }, (_, i) => (
                  <InputOTPSlot key={i} index={i} className="size-10 text-base" />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <FieldDescription>Kosongkan untuk dibuat otomatis. PIN akan ditampilkan sekali setelah disimpan.</FieldDescription>
          </Field>
        )}
      </FieldGroup>
      <DialogActions>
        <Button type="submit" disabled={busy}>
          {busy && <Spinner />} {isNew ? "Tambah karyawan" : "Simpan"}
        </Button>
      </DialogActions>
    </form>
  )
}

// ---------- Tampilan PIN (sekali) ----------

function PinResult({ result, onClose }: { result: { name: string; phone: string; pin: string }; onClose: () => void }) {
  const text = `Login absensi\nNo. HP: ${formatPhone(result.phone)}\nPIN: ${result.pin}`
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      toast.success("Disalin ke clipboard")
    } catch {
      toast.error("Gagal menyalin, salin manual ya")
    }
  }
  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-muted/40 p-4 text-center">
        <p className="text-sm text-muted-foreground">No. HP</p>
        <p className="text-lg font-medium tabular-nums">{formatPhone(result.phone)}</p>
        <p className="mt-3 text-sm text-muted-foreground">PIN</p>
        <p className="font-mono text-4xl font-semibold tracking-[0.3em] tabular-nums">{result.pin}</p>
      </div>
      <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
        <TriangleAlert className="size-4 shrink-0" />
        PIN hanya ditampilkan sekali. Berikan ke {result.name} secara pribadi; mereka bisa menggantinya di menu Profil.
      </div>
      <DialogActions className="pt-0">
        <Button variant="outline" onClick={copy}>
          <Copy /> Salin
        </Button>
        <Button onClick={onClose}>Selesai</Button>
      </DialogActions>
    </div>
  )
}

// ---------- Halaman ----------

type DialogState =
  | { kind: "form"; user: AdminUser | null }
  | { kind: "pin"; result: { name: string; phone: string; pin: string } }
  | null

export function AdminEmployees() {
  const { users, reload } = useAdminData()
  const [query, setQuery] = useState("")
  const [dialog, setDialog] = useState<DialogState>(null)
  const [confirmReset, setConfirmReset] = useState<AdminUser | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<AdminUser | null>(null)
  const [busy, setBusy] = useState(false)

  const departments = useMemo(
    () => [...new Set(users.map((u) => u.department.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "id")),
    [users]
  )
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const digits = q.replace(/\D/g, "")
    if (!q) return users
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q) ||
        (digits.length >= 3 && (u.phone ?? "").includes(digits.replace(/^0/, "")))
    )
  }, [users, query])
  const notReady = users.filter((u) => !canLogin(u)).length

  async function resetPin(user: AdminUser) {
    setBusy(true)
    const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/pin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
    setBusy(false)
    setConfirmReset(null)
    const data = await res.json()
    if (!res.ok) return toast.error(data.error ?? "Gagal reset PIN")
    reload()
    if (!user.phone) {
      toast.warning("PIN dibuat, tapi nomor HP belum diisi. Edit karyawan untuk menambahkan nomor HP.")
    }
    setDialog({ kind: "pin", result: { name: user.name, phone: user.phone ?? "", pin: data.pin } })
  }

  async function remove(user: AdminUser) {
    setBusy(true)
    const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "DELETE" })
    setBusy(false)
    setConfirmDelete(null)
    if (!res.ok) return toast.error((await res.json()).error ?? "Gagal menghapus")
    toast.success(`${user.name} dihapus`)
    reload()
  }

  const actions = (u: AdminUser) => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Aksi untuk ${u.name}`} />}>
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => setDialog({ kind: "form", user: u })}>
          <Pencil /> Edit data
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setConfirmReset(u)}>
          <KeyRound /> {u.hasPin ? "Reset PIN" : "Buat PIN"}
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href={`/admin/absensi?user=${encodeURIComponent(u.id)}`} />}>
          <ClipboardList /> Lihat absensi
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(u)}>
          <Trash2 /> Hapus karyawan
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <>
      <PageHeader
        title="Karyawan"
        description="Daftarkan karyawan dengan nomor HP & PIN untuk login."
        actions={
          <Button onClick={() => setDialog({ kind: "form", user: null })}>
            <UserPlus /> Tambah karyawan
          </Button>
        }
      />

      {notReady > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <p>
            <b>{notReady} karyawan belum bisa login.</b> Buka menu <MoreHorizontal className="inline size-4" /> → Edit data untuk
            mengisi nomor HP, lalu Buat/Reset PIN.
          </p>
        </div>
      )}

      <InputGroup className="max-w-md">
        <InputGroupInput placeholder="Cari nama, divisi, atau nomor HP…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
      </InputGroup>

      <Card>
        <CardContent>
          {filtered.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>{users.length === 0 ? "Belum ada karyawan" : "Tidak ditemukan"}</EmptyTitle>
                <EmptyDescription>
                  {users.length === 0 ? "Tambahkan karyawan pertama agar mereka bisa absen." : "Coba kata kunci lain."}
                </EmptyDescription>
              </EmptyHeader>
              {users.length === 0 && (
                <EmptyContent>
                  <Button onClick={() => setDialog({ kind: "form", user: null })}>
                    <UserPlus /> Tambah karyawan
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <>
              {/* HP */}
              <ul className="divide-y md:hidden">
                {filtered.map((u) => (
                  <li key={u.id} className="flex items-center gap-3 py-3">
                    <Avatar className="size-10">
                      <AvatarFallback>{initials(u.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate font-medium">{u.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {u.phone ? formatPhone(u.phone) : "—"} · {u.department || "Tanpa divisi"}
                        {u.hasShift && " · Shift"}
                      </p>
                      <LoginBadge user={u} />
                    </div>
                    {actions(u)}
                  </li>
                ))}
              </ul>

              {/* Desktop */}
              <Table className="hidden md:table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Karyawan</TableHead>
                    <TableHead>No. HP</TableHead>
                    <TableHead>Divisi</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead>Login</TableHead>
                    <TableHead className="text-right">Absen</TableHead>
                    <TableHead>Terakhir absen</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8">
                            <AvatarFallback className="text-xs">{initials(u.name)}</AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{u.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {u.phone ? formatPhone(u.phone) : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell>{u.department || <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell>
                        {u.hasShift ? <Badge variant="secondary">Shift</Badge> : <span className="text-muted-foreground">Non-shift</span>}
                      </TableCell>
                      <TableCell>
                        <LoginBadge user={u} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{u.total}</TableCell>
                      <TableCell className="text-muted-foreground">{u.lastAt ? formatDateTime(u.lastAt) : "—"}</TableCell>
                      <TableCell>{actions(u)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>

      <ResponsiveDialog
        open={!!dialog}
        onOpenChange={(o) => !o && setDialog(null)}
        title={
          dialog?.kind === "pin"
            ? `PIN untuk ${dialog.result.name}`
            : dialog?.kind === "form" && dialog.user
              ? "Edit karyawan"
              : "Tambah karyawan"
        }
        description={
          dialog?.kind === "pin"
            ? "Bagikan data login ini ke karyawan."
            : dialog?.kind === "form" && !dialog.user
              ? "Karyawan login memakai nomor HP & PIN 6 angka."
              : undefined
        }
      >
        {dialog?.kind === "form" && (
          <EmployeeForm
            key={dialog.user?.id ?? "new"}
            user={dialog.user}
            departments={departments}
            onCreated={(result) => {
              reload()
              setDialog({ kind: "pin", result })
            }}
            onSaved={() => {
              setDialog(null)
              reload()
            }}
          />
        )}
        {dialog?.kind === "pin" && <PinResult result={dialog.result} onClose={() => setDialog(null)} />}
      </ResponsiveDialog>

      <AlertDialog open={!!confirmReset} onOpenChange={(o) => !o && setConfirmReset(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <KeyRound />
            </AlertDialogMedia>
            <AlertDialogTitle>{confirmReset?.hasPin ? "Reset PIN" : "Buat PIN"} {confirmReset?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              PIN baru akan dibuat otomatis. {confirmReset?.hasPin && "PIN lama tidak berlaku lagi dan karyawan akan keluar dari semua perangkat."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={() => confirmReset && resetPin(confirmReset)}>
              {busy && <Spinner />} {confirmReset?.hasPin ? "Reset PIN" : "Buat PIN"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus {confirmDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Karyawan ini beserta <b>semua absensinya ({confirmDelete?.total ?? 0} catatan), foto, pengajuan izin/sakit,
              dan koreksi rekap</b> akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={busy} onClick={() => confirmDelete && remove(confirmDelete)}>
              {busy && <Spinner />} Hapus permanen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
