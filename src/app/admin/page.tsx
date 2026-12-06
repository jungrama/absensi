"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Loader2, LogOut, MapPin, Pencil, RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PhotoDialog, TypeBadge } from "@/components/attendance-list"
import { AdminRecap } from "@/components/admin-recap"
import { AdminLeaves } from "@/components/admin-leaves"
import { AdminSchedule } from "@/components/admin-schedule"
import { UserSettingsDialog } from "@/components/user-settings-dialog"
import { DEFAULT_SHIFTS } from "@/lib/shifts"
import { formatDateTime, osmLink } from "@/lib/format"
import type { Attendance, LeaveRequest, RecapOverride, ScheduleRemark, ShiftDef, User } from "@/lib/types"

type AdminUser = User & { total: number; lastAt: string | null }
type Data = {
  users: AdminUser[]
  attendance: Attendance[]
  leaves: LeaveRequest[]
  overrides: RecapOverride[]
  shifts: ShiftDef[]
  remarks: ScheduleRemark[]
  todayCount: number
}

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    })
    setBusy(false)
    if (res.ok) onLogin()
    else toast.error("Password salah")
  }

  return (
    <Card className="mx-auto mt-10 max-w-sm">
      <CardHeader>
        <CardTitle>Login Admin</CardTitle>
        <CardDescription>Masukkan password admin untuk melihat semua absensi.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="pw">Password</Label>
            <Input id="pw" type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={busy || !password}>
            {busy && <Loader2 className="animate-spin" />} Masuk
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export default function AdminPage() {
  const [state, setState] = useState<"loading" | "login" | "ready">("loading")
  const [data, setData] = useState<Data | null>(null)
  const [tab, setTab] = useState("recap")
  const [filterUser, setFilterUser] = useState<AdminUser | null>(null)
  const [selected, setSelected] = useState<Attendance | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [editUser, setEditUser] = useState<AdminUser | null>(null)

  const fetchData = useCallback(
    () =>
      fetch("/api/admin/data", { cache: "no-store" })
        .then(async (res) => {
          if (res.status === 401) return setState("login")
          const json = (await res.json()) as Omit<Data, "todayCount">
          const today = new Date().toDateString()
          const todayCount = new Set(
            json.attendance.filter((a) => new Date(a.createdAt).toDateString() === today).map((a) => a.userId)
          ).size
          setData({ ...json, todayCount })
          setState("ready")
        })
        .catch(() => toast.error("Gagal memuat data"))
        .finally(() => setRefreshing(false)),
    []
  )

  const load = useCallback(() => {
    setRefreshing(true)
    return fetchData()
  }, [fetchData])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const rows = useMemo(
    () => (data?.attendance ?? []).filter((a) => !filterUser || a.userId === filterUser.id),
    [data, filterUser]
  )

  const todayCount = data?.todayCount ?? 0
  const departments = useMemo(
    () => [...new Set((data?.users ?? []).map((u) => u.department.trim()).filter(Boolean))].sort(),
    [data]
  )
  const pendingCount = data?.leaves.filter((l) => l.status === "pending").length ?? 0

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" })
    setData(null)
    setState("login")
  }

  if (state === "loading") return <Loader2 className="mx-auto mt-20 animate-spin text-muted-foreground" />
  if (state === "login") return <LoginForm onLogin={load} />

  return (
    <main className="mx-auto w-full max-w-7xl space-y-4 p-4 sm:py-8">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Dashboard Admin</h1>
          <p className="text-sm text-muted-foreground">
            <Link href="/" className="underline-offset-4 hover:underline">
              ← Halaman absen
            </Link>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load} disabled={refreshing}>
            <RefreshCw className={refreshing ? "animate-spin" : ""} /> Refresh
          </Button>
          <Button variant="ghost" onClick={logout}>
            <LogOut /> Keluar
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          ["Total pengguna", data?.users.length ?? 0],
          ["Total absensi", data?.attendance.length ?? 0],
          ["Absen hari ini", todayCount],
        ].map(([label, value]) => (
          <Card key={label} size="sm">
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <TabsList>
          <TabsTrigger value="recap">Rekap</TabsTrigger>
          <TabsTrigger value="schedule">Jadwal</TabsTrigger>
          <TabsTrigger value="leaves">
            Izin/Sakit
            {pendingCount > 0 && (
              <span className="ml-1 rounded-full bg-red-600 px-1.5 text-[10px] leading-4 font-semibold text-white">
                {pendingCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="users">Pengguna</TabsTrigger>
          <TabsTrigger value="attendance">Semua Absensi</TabsTrigger>
        </TabsList>

        <TabsContent value="recap">
          <AdminRecap
            users={data?.users ?? []}
            attendance={data?.attendance ?? []}
            leaves={data?.leaves ?? []}
            overrides={data?.overrides ?? []}
            onChanged={fetchData}
          />
        </TabsContent>

        <TabsContent value="schedule">
          <AdminSchedule
            users={data?.users ?? []}
            attendance={data?.attendance ?? []}
            leaves={data?.leaves ?? []}
            overrides={data?.overrides ?? []}
            remarks={data?.remarks ?? []}
            shifts={data?.shifts ?? DEFAULT_SHIFTS}
            onChanged={fetchData}
          />
        </TabsContent>

        <TabsContent value="leaves">
          <AdminLeaves leaves={data?.leaves ?? []} onChanged={fetchData} />
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama</TableHead>
                    <TableHead>Divisi</TableHead>
                    <TableHead>Shift</TableHead>
                    <TableHead className="text-right">Jumlah absen</TableHead>
                    <TableHead>Absen terakhir</TableHead>
                    <TableHead>Terdaftar</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.users.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                        Belum ada pengguna.
                      </TableCell>
                    </TableRow>
                  )}
                  {data?.users.map((u) => (
                    <TableRow
                      key={u.id}
                      className="cursor-pointer"
                      onClick={() => {
                        setFilterUser(u)
                        setTab("attendance")
                      }}
                    >
                      <TableCell className="font-medium">{u.name}</TableCell>
                      <TableCell>{u.department || <span className="text-muted-foreground">-</span>}</TableCell>
                      <TableCell>
                        {u.hasShift ? <Badge variant="secondary">Shift</Badge> : <span className="text-muted-foreground">Non-shift</span>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{u.total}</TableCell>
                      <TableCell>{u.lastAt ? formatDateTime(u.lastAt) : "-"}</TableCell>
                      <TableCell>{new Date(u.createdAt).toLocaleDateString("id-ID")}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation()
                            setEditUser(u)
                          }}
                        >
                          <Pencil /> Atur
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            {filterUser && (
              <CardHeader>
                <div>
                  <Badge variant="secondary" className="gap-1">
                    {filterUser.name}
                    <button onClick={() => setFilterUser(null)} aria-label="Hapus filter">
                      <X className="size-3" />
                    </button>
                  </Badge>
                </div>
              </CardHeader>
            )}
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Foto</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Lokasi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                        Belum ada absensi.
                      </TableCell>
                    </TableRow>
                  )}
                  {rows.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <button onClick={() => setSelected(a)}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/api/photos/${a.photo}`}
                            alt=""
                            loading="lazy"
                            className="size-12 rounded-md bg-muted object-cover"
                          />
                        </button>
                      </TableCell>
                      <TableCell className="font-medium">{a.userName}</TableCell>
                      <TableCell>
                        <TypeBadge type={a.type} />
                      </TableCell>
                      <TableCell className="whitespace-normal">{formatDateTime(a.createdAt)}</TableCell>
                      <TableCell className="max-w-xs whitespace-normal">
                        <p className="line-clamp-2">{a.address || "-"}</p>
                        <a
                          href={osmLink(a.lat, a.lng)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline"
                        >
                          <MapPin className="size-3" /> Lihat di peta
                        </a>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <PhotoDialog item={selected} onClose={() => setSelected(null)} />
      <UserSettingsDialog
        user={editUser}
        departments={departments}
        onClose={() => setEditUser(null)}
        onSaved={fetchData}
      />
    </main>
  )
}
