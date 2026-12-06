"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Building2, ChevronRight, Clock, KeyRound, LogOut, Phone } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { initials } from "@/components/page-header"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { formatPhone } from "@/lib/phone"
import { useSession } from "@/lib/session"

function PinInput({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <InputOTP id={id} maxLength={6} inputMode="numeric" pattern="^\d*$" value={value} onChange={onChange}>
      <InputOTPGroup className="w-full justify-between gap-2 *:data-[slot=input-otp-slot]:size-11 *:data-[slot=input-otp-slot]:rounded-lg *:data-[slot=input-otp-slot]:border">
        {Array.from({ length: 6 }, (_, i) => (
          <InputOTPSlot key={i} index={i} masked />
        ))}
      </InputOTPGroup>
    </InputOTP>
  )
}

function ChangePinForm({ onDone }: { onDone: () => void }) {
  const [currentPin, setCurrent] = useState("")
  const [newPin, setNew] = useState("")
  const [confirm, setConfirm] = useState("")
  const [busy, setBusy] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (currentPin.length !== 6 || newPin.length !== 6) return toast.error("PIN harus 6 angka")
    if (newPin !== confirm) return toast.error("Konfirmasi PIN tidak sama")
    setBusy(true)
    const res = await fetch("/api/me/pin", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPin, newPin }),
    })
    setBusy(false)
    if (!res.ok) return toast.error((await res.json()).error ?? "Gagal mengganti PIN")
    toast.success("PIN berhasil diganti")
    onDone()
  }

  return (
    <form onSubmit={save}>
      <FieldGroup className="gap-5">
        <Field>
          <FieldLabel htmlFor="pin-current">PIN lama</FieldLabel>
          <PinInput id="pin-current" value={currentPin} onChange={setCurrent} />
        </Field>
        <Field>
          <FieldLabel htmlFor="pin-new">PIN baru</FieldLabel>
          <PinInput id="pin-new" value={newPin} onChange={setNew} />
          <FieldDescription>Hindari PIN mudah seperti 123456 atau 111111.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="pin-confirm">Ulangi PIN baru</FieldLabel>
          <PinInput id="pin-confirm" value={confirm} onChange={setConfirm} />
        </Field>
        <Button type="submit" size="lg" className="h-11 w-full" disabled={busy}>
          {busy && <Spinner />} Simpan PIN
        </Button>
      </FieldGroup>
    </form>
  )
}

export default function ProfilePage() {
  const { user, logout } = useSession()
  const [pinOpen, setPinOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)

  return (
    <>
      <div className="flex flex-col items-center gap-3 pt-4 text-center">
        <Avatar className="size-20">
          <AvatarFallback className="bg-primary/10 text-2xl font-semibold text-primary">{initials(user.name)}</AvatarFallback>
        </Avatar>
        <div>
          <h1 className="text-xl font-semibold">{user.name}</h1>
          <p className="text-sm text-muted-foreground">{user.department || "Karyawan"}</p>
        </div>
      </div>

      <ItemGroup className="rounded-xl border bg-card">
        <Item>
          <ItemMedia variant="icon">
            <Phone />
          </ItemMedia>
          <ItemContent>
            <ItemDescription>Nomor HP</ItemDescription>
            <ItemTitle className="tabular-nums">{formatPhone(user.phone) || "-"}</ItemTitle>
          </ItemContent>
        </Item>
        <ItemSeparator />
        <Item>
          <ItemMedia variant="icon">
            <Building2 />
          </ItemMedia>
          <ItemContent>
            <ItemDescription>Divisi</ItemDescription>
            <ItemTitle>{user.department || "-"}</ItemTitle>
          </ItemContent>
        </Item>
        <ItemSeparator />
        <Item>
          <ItemMedia variant="icon">
            <Clock />
          </ItemMedia>
          <ItemContent>
            <ItemDescription>Jenis kerja</ItemDescription>
            <ItemTitle>{user.hasShift ? "Shift (P / MDL / S / M)" : "Non-shift"}</ItemTitle>
          </ItemContent>
        </Item>
      </ItemGroup>

      <ItemGroup className="rounded-xl border bg-card">
        <Item render={<button onClick={() => setPinOpen(true)} />}>
          <ItemMedia variant="icon">
            <KeyRound />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Ganti PIN</ItemTitle>
          </ItemContent>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Item>
        <ItemSeparator />
        <Item render={<button onClick={() => setLogoutOpen(true)} />} className="text-destructive">
          <ItemMedia variant="icon" className="bg-destructive/10 text-destructive">
            <LogOut />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Keluar</ItemTitle>
          </ItemContent>
        </Item>
      </ItemGroup>

      <p className="text-center text-xs text-muted-foreground">Data diri hanya bisa diubah oleh admin.</p>

      <ResponsiveDialog
        open={pinOpen}
        onOpenChange={setPinOpen}
        title="Ganti PIN"
        description="Perangkat lain yang sedang login akan otomatis keluar."
      >
        {pinOpen && <ChangePinForm onDone={() => setPinOpen(false)} />}
      </ResponsiveDialog>

      <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Keluar dari akun?</AlertDialogTitle>
            <AlertDialogDescription>Kamu perlu nomor HP dan PIN untuk masuk lagi.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={logout}>
              Keluar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
