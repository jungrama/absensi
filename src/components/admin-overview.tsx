"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, CalendarCheck, Clock, FileHeart, UserX, Users } from "lucide-react"
import { initials, useAdminData } from "@/components/admin-data"
import { PageHeader } from "@/components/admin-shell"
import { LeaveTypeBadge, leaveRange } from "@/components/leave-shared"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { buildRecap, dateKey, parseDateKey, STATUS_LABEL } from "@/lib/recap"
import { cn } from "@/lib/utils"

function Stat({
  label,
  value,
  icon: Icon,
  hint,
  className,
}: {
  label: string
  value: number
  icon: React.ComponentType<{ className?: string }>
  hint?: string
  className?: string
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums">{value}</CardTitle>
        <CardAction>
          <div className={cn("flex size-9 items-center justify-center rounded-lg bg-muted", className)}>
            <Icon className="size-4" />
          </div>
        </CardAction>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardHeader>
    </Card>
  )
}

export function AdminOverview() {
  const { users, attendance, leaves, overrides } = useAdminData()
  // dihitung sekali saat halaman dibuka (client), bukan saat prerender
  const [today] = useState(() => dateKey(new Date()))

  const rows = useMemo(() => {
    const recap = buildRecap(users, attendance, today, today, { leaves, overrides })
    const byId = new Map(users.map((u) => [u.id, u]))
    return recap.rows.map((r) => ({ user: byId.get(r.userId)!, cell: r.cells[today] }))
  }, [users, attendance, leaves, overrides, today])

  const present = rows.filter((r) => r.cell.status === "hadir")
  const onLeave = rows.filter((r) => r.cell.status === "izin" || r.cell.status === "sakit")
  const absent = rows.filter((r) => r.cell.status === "off")
  const pending = leaves.filter((l) => l.status === "pending")
  const cannotLogin = users.filter((u) => !u.phone || !u.hasPin).length

  return (
    <>
      <PageHeader
        title="Ringkasan"
        description={new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(parseDateKey(today))}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total karyawan" value={users.length} icon={Users} hint={cannotLogin ? `${cannotLogin} belum bisa login` : undefined} />
        <Stat label="Hadir hari ini" value={present.length} icon={CalendarCheck} className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" />
        <Stat label="Izin / sakit" value={onLeave.length} icon={FileHeart} className="bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300" />
        <Stat label="Menunggu persetujuan" value={pending.length} icon={Clock} className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" />
      </div>

      {cannotLogin > 0 && (
        <Card size="sm" className="border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
          <CardHeader>
            <CardTitle className="text-sm">{cannotLogin} karyawan belum punya nomor HP / PIN</CardTitle>
            <CardDescription>Atur nomor HP dan reset PIN supaya mereka bisa login.</CardDescription>
            <CardAction>
              <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/admin/karyawan" />}>
                Atur <ArrowRight />
              </Button>
            </CardAction>
          </CardHeader>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Kehadiran hari ini</CardTitle>
            <CardDescription>
              {present.length} hadir · {onLeave.length} izin/sakit · {absent.length} belum absen
            </CardDescription>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Users />
                  </EmptyMedia>
                  <EmptyTitle>Belum ada karyawan</EmptyTitle>
                  <EmptyDescription>Tambahkan karyawan di menu Karyawan.</EmptyDescription>
                </EmptyHeader>
                <Button size="sm" nativeButton={false} render={<Link href="/admin/karyawan" />}>
                  Tambah karyawan
                </Button>
              </Empty>
            ) : (
              <ul className="divide-y">
                {[...present, ...onLeave, ...absent].map(({ user, cell }) => (
                  <li key={user.id} className="flex items-center gap-3 py-2.5">
                    <Avatar className="size-8">
                      <AvatarFallback className="text-xs">{initials(user.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.department || "Tanpa divisi"}</p>
                    </div>
                    {cell.status === "hadir" ? (
                      <div className="text-right text-xs tabular-nums">
                        <p>
                          Masuk <span className="font-medium">{cell.in ?? "–"}</span>
                        </p>
                        <p className="text-muted-foreground">Pulang {cell.out ?? "–"}</p>
                      </div>
                    ) : cell.status === "off" ? (
                      <Badge variant="outline" className="text-muted-foreground">
                        <UserX /> Belum absen
                      </Badge>
                    ) : (
                      <Badge className={cell.status === "sakit" ? "bg-sky-600 text-white" : "bg-amber-500 text-white"}>
                        {STATUS_LABEL[cell.status]}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pengajuan menunggu</CardTitle>
            <CardDescription>Izin & sakit yang perlu ditinjau</CardDescription>
            <CardAction>
              <Button size="sm" variant="ghost" nativeButton={false} render={<Link href="/admin/izin" />}>
                Semua <ArrowRight />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {pending.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Tidak ada pengajuan yang menunggu. 🎉</p>
            ) : (
              <ul className="divide-y">
                {pending.slice(0, 6).map((l) => (
                  <li key={l.id}>
                    <Link href="/admin/izin" className="flex items-center gap-3 py-2.5 hover:opacity-80">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{l.userName}</p>
                        <p className="truncate text-xs text-muted-foreground">{leaveRange(l)}</p>
                      </div>
                      <LeaveTypeBadge type={l.type} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
