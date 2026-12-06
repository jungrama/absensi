"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Fingerprint, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Spinner } from "@/components/ui/spinner"

export default function LoginPage() {
  const router = useRouter()
  const [phone, setPhone] = useState("")
  const [pin, setPin] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  // sudah login → langsung ke beranda
  useEffect(() => {
    fetch("/api/me", { cache: "no-store" }).then((r) => r.ok && router.replace("/"))
  }, [router])

  async function login(pinValue = pin) {
    if (busyRef.current) return
    if (!phone.trim()) return setError("Isi nomor HP dulu")
    if (pinValue.length !== 6) return setError("PIN harus 6 angka")
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, pin: pinValue }),
      })
      if (res.ok) return router.replace("/")
      const data = await res.json().catch(() => ({}))
      setError(data.error ?? "Gagal masuk")
      setPin("")
    } catch {
      setError("Tidak ada koneksi internet")
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6 py-[max(2rem,env(safe-area-inset-top))]">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
          <Fingerprint className="size-7" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Absensi</h1>
          <p className="text-sm text-muted-foreground">Masuk dengan nomor HP dan PIN dari admin</p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          login()
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="phone">Nomor HP</FieldLabel>
            <InputGroup className="h-11">
              <InputGroupAddon>
                <Phone />
              </InputGroupAddon>
              <InputGroupInput
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0812 3456 7890"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="text-base"
                autoFocus
              />
            </InputGroup>
          </Field>
          <Field data-invalid={!!error || undefined}>
            <FieldLabel htmlFor="pin">PIN</FieldLabel>
            <InputOTP
              id="pin"
              maxLength={6}
              inputMode="numeric"
              pattern="^\d*$"
              autoComplete="current-password"
              value={pin}
              onChange={(v) => {
                setPin(v)
                setError(null)
              }}
              onComplete={(v: string) => login(v)}
              containerClassName="justify-between"
            >
              <InputOTPGroup className="w-full justify-between gap-2 *:data-[slot=input-otp-slot]:size-12 *:data-[slot=input-otp-slot]:rounded-lg *:data-[slot=input-otp-slot]:border *:data-[slot=input-otp-slot]:text-lg">
                {Array.from({ length: 6 }, (_, i) => (
                  <InputOTPSlot key={i} index={i} masked aria-invalid={!!error || undefined} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            {error ? <FieldError>{error}</FieldError> : <FieldDescription>Lupa PIN? Hubungi admin.</FieldDescription>}
          </Field>
          <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={busy}>
            {busy && <Spinner />} Masuk
          </Button>
        </FieldGroup>
      </form>
    </main>
  )
}
