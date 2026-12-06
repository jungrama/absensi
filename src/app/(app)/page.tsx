"use client"

import { useState } from "react"
import Link from "next/link"
import { ChevronRight, Clock, FileText, History, LogIn, LogOut, MapPin } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Skeleton } from "@/components/ui/skeleton"
import { PhotoDialog, TypeBadge } from "@/components/attendance-list"
import { LeaveFormDialog } from "@/components/leave-form"
import { initials } from "@/components/page-header"
import { useNow } from "@/components/use-now"
import { suggestedType, useSession } from "@/lib/session"
import type { Attendance } from "@/lib/types"

const time = (d: Date | string) =>
  new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(d)).replace(".", ":")

function greeting(hour: number) {
  if (hour < 11) return "Selamat pagi"
  if (hour < 15) return "Selamat siang"
  if (hour < 19) return "Selamat sore"
  return "Selamat malam"
}

export default function HomePage() {
  const { user, attendance, leaves, openCamera } = useSession()
  const now = useNow()
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [selected, setSelected] = useState<Attendance | null>(null)

  const today = now.toDateString()
  const todays = (attendance ?? []).filter((a) => new Date(a.createdAt).toDateString() === today)
  const firstIn = todays.findLast((a) => a.type === "masuk")
  const lastOut = todays.find((a) => a.type === "pulang")
  const next = suggestedType(attendance)
  const pending = leaves?.filter((l) => l.status === "pending") ?? []

  return (
    <>
      <header className="flex items-center gap-3">
        <Avatar size="lg">
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initials(user.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{greeting(now.getHours())},</p>
          <h1 className="truncate text-lg leading-tight font-semibold">{user.name}</h1>
        </div>
      </header>

      <Card className="overflow-hidden border-0 bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-lg">
        <CardContent className="space-y-5">
          <div>
            <p className="text-sm opacity-80">
              {new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now)}
            </p>
            <p className="text-5xl font-semibold tracking-tight tabular-nums">
              {time(now)}
              <span className="ml-1 text-2xl opacity-60">{String(now.getSeconds()).padStart(2, "0")}</span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Masuk", icon: LogIn, value: firstIn },
              { label: "Pulang", icon: LogOut, value: lastOut },
            ].map(({ label, icon: Icon, value }) => (
              <div key={label} className="rounded-xl bg-white/12 px-3 py-2.5">
                <p className="flex items-center gap-1.5 text-xs opacity-80">
                  <Icon className="size-3.5" /> {label}
                </p>
                <p className="text-xl font-semibold tabular-nums">
                  {attendance ? (value ? time(value.createdAt) : "--:--") : "…"}
                </p>
              </div>
            ))}
          </div>
          <Button
            size="lg"
            variant="secondary"
            className="h-12 w-full text-base font-semibold shadow-sm"
            onClick={() => openCamera(next)}
            disabled={!attendance}
          >
            {next === "masuk" ? <LogIn /> : <LogOut />} Absen {next === "masuk" ? "Masuk" : "Pulang"}
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" className="h-auto flex-col gap-1.5 rounded-xl py-4" onClick={() => setLeaveOpen(true)}>
          <FileText className="size-5 text-amber-600" />
          <span>Ajukan Izin/Sakit</span>
        </Button>
        <Button variant="outline" className="h-auto flex-col gap-1.5 rounded-xl py-4" nativeButton={false} render={<Link href="/riwayat" />}>
          <History className="size-5 text-sky-600" />
          <span>Riwayat Absen</span>
        </Button>
      </div>

      {pending.length > 0 && (
        <Item variant="muted" render={<Link href="/izin" />} className="bg-amber-50 dark:bg-amber-950/30">
          <ItemMedia variant="icon" className="bg-amber-100 text-amber-700 dark:bg-amber-900/50">
            <Clock />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{pending.length} pengajuan menunggu persetujuan</ItemTitle>
            <ItemDescription>Ketuk untuk melihat status</ItemDescription>
          </ItemContent>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Item>
      )}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Aktivitas terakhir</h2>
          <Link href="/riwayat" className="text-sm text-primary">
            Lihat semua
          </Link>
        </div>
        {!attendance ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 rounded-xl" />
            ))}
          </div>
        ) : attendance.length === 0 ? (
          <Empty className="rounded-xl border border-dashed py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MapPin />
              </EmptyMedia>
              <EmptyTitle>Belum ada absensi</EmptyTitle>
              <EmptyDescription>Tekan tombol kamera di bawah untuk absen pertama kali.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup className="gap-2">
            {attendance.slice(0, 4).map((a) => (
              <Item key={a.id} variant="outline" className="bg-card" render={<button onClick={() => setSelected(a)} />}>
                <ItemMedia variant="image" className="size-12 rounded-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photos/${a.photo}`} alt="" loading="lazy" />
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="gap-2">
                    <TypeBadge type={a.type} />
                    <span className="tabular-nums">{time(a.createdAt)}</span>
                    <span className="font-normal text-muted-foreground">
                      {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(a.createdAt))}
                    </span>
                  </ItemTitle>
                  <ItemDescription className="line-clamp-1">{a.address || "Alamat tidak tersedia"}</ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        )}
      </section>

      <LeaveFormDialog open={leaveOpen} onOpenChange={setLeaveOpen} />
      <PhotoDialog item={selected} onClose={() => setSelected(null)} />
    </>
  )
}
