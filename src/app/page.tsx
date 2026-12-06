"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Camera, FileHeart, Loader2, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CameraCapture } from "@/components/camera-capture"
import { AttendanceList } from "@/components/attendance-list"
import { LeaveFormDialog } from "@/components/leave-form"
import { MyLeaves } from "@/components/my-leaves"
import { registerUser, saveLocalUser, useLocalUser, type LocalUser } from "@/lib/local-user"
import type { Attendance, LeaveRequest } from "@/lib/types"

function NameForm({ initial, onDone }: { initial?: LocalUser; onDone?: () => void }) {
  const [name, setName] = useState(initial?.name ?? "")
  const [saving, setSaving] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    setSaving(true)
    const user = { id: initial?.id ?? crypto.randomUUID(), name: clean }
    try {
      await registerUser(user)
      saveLocalUser(user)
      onDone?.()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="name">Nama lengkap</Label>
        <Input id="name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Budi Santoso" />
      </div>
      <Button type="submit" className="w-full" disabled={saving || !name.trim()}>
        {saving && <Loader2 className="animate-spin" />} Simpan
      </Button>
    </form>
  )
}

function Dashboard({ user }: { user: LocalUser }) {
  const [items, setItems] = useState<Attendance[] | null>(null)
  const [camera, setCamera] = useState(false)
  const [editing, setEditing] = useState(false)

  const [leaves, setLeaves] = useState<LeaveRequest[] | null>(null)
  const [leaveOpen, setLeaveOpen] = useState(false)

  const load = useCallback(
    () =>
      fetch(`/api/attendance?userId=${encodeURIComponent(user.id)}`)
        .then((res) => res.json())
        .then((data) => setItems(data.items ?? []))
        .catch(() => toast.error("Gagal memuat rekap")),
    [user.id]
  )

  const loadLeaves = useCallback(
    () =>
      fetch(`/api/leave?userId=${encodeURIComponent(user.id)}`)
        .then((res) => res.json())
        .then((data) => setLeaves(data.items ?? []))
        .catch(() => toast.error("Gagal memuat pengajuan")),
    [user.id]
  )

  useEffect(() => {
    // Pastikan user terdaftar di server (mis. kalau data server di-reset), lalu muat rekap.
    registerUser(user)
      .catch(() => {})
      .then(() => Promise.all([load(), loadLeaves()]))
  }, [user, load, loadLeaves])

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardDescription>Halo,</CardDescription>
          <CardTitle className="flex items-center gap-2 text-2xl">
            {user.name}
            <Button variant="ghost" size="icon-sm" onClick={() => setEditing((v) => !v)} aria-label="Ubah nama">
              <Pencil />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {editing && <NameForm initial={user} onDone={() => setEditing(false)} />}
          <Button size="lg" className="h-12 w-full text-base" onClick={() => setCamera(true)}>
            <Camera /> Mulai Absen
          </Button>
          <Button size="lg" variant="outline" className="h-11 w-full" onClick={() => setLeaveOpen(true)}>
            <FileHeart /> Ajukan Izin / Sakit
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pengajuan Izin / Sakit</CardTitle>
          <CardDescription>{leaves ? `${leaves.length} pengajuan` : "Memuat…"}</CardDescription>
        </CardHeader>
        <CardContent>
          {leaves ? (
            <MyLeaves items={leaves} userId={user.id} onChanged={loadLeaves} />
          ) : (
            <Loader2 className="mx-auto my-4 animate-spin text-muted-foreground" />
          )}
        </CardContent>
      </Card>

      <LeaveFormDialog user={user} open={leaveOpen} onOpenChange={setLeaveOpen} onSaved={loadLeaves} />

      <Card>
        <CardHeader>
          <CardTitle>Rekap Absensi</CardTitle>
          <CardDescription>{items ? `${items.length} catatan` : "Memuat…"}</CardDescription>
        </CardHeader>
        <CardContent>
          {items ? (
            <AttendanceList items={items} />
          ) : (
            <Loader2 className="mx-auto my-6 animate-spin text-muted-foreground" />
          )}
        </CardContent>
      </Card>

      {camera && (
        <CameraCapture
          user={user}
          onClose={() => setCamera(false)}
          onSaved={() => {
            setCamera(false)
            load()
          }}
        />
      )}
    </div>
  )
}

export default function Home() {
  const user = useLocalUser()

  return (
    <main className="mx-auto w-full max-w-lg flex-1 p-4 sm:py-10">
      <h1 className="mb-4 text-center text-lg font-semibold">Absensi</h1>
      {user === undefined ? null : user ? (
        <Dashboard user={user} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Selamat datang 👋</CardTitle>
            <CardDescription>Masukkan nama kamu dulu. Nama disimpan di perangkat ini.</CardDescription>
          </CardHeader>
          <CardContent>
            <NameForm />
          </CardContent>
        </Card>
      )}
    </main>
  )
}
