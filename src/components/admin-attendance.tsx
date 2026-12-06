"use client"

import { useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Camera, LogIn, LogOut, MapPin } from "lucide-react"
import { useAdminData } from "@/components/admin-data"
import { PageHeader } from "@/components/admin-shell"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCoord, formatDateTime, osmLink } from "@/lib/format"
import type { Attendance, AttendanceType } from "@/lib/types"

const PAGE = 100
const ALL = "__all__"

export function AttendanceTypeBadge({ type }: { type: AttendanceType }) {
  return type === "masuk" ? (
    <Badge className="bg-emerald-600 text-white">
      <LogIn /> Masuk
    </Badge>
  ) : (
    <Badge className="bg-orange-500 text-white">
      <LogOut /> Pulang
    </Badge>
  )
}

function Thumb({ photo, onClick }: { photo: string; onClick: () => void }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <button onClick={onClick} className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted" aria-label="Lihat foto">
      {!loaded && <Skeleton className="absolute inset-0" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/photos/${photo}`} alt="" loading="lazy" onLoad={() => setLoaded(true)} className="size-full object-cover" />
    </button>
  )
}

export function AdminPhotoDialog({ item, onClose }: { item: Attendance | null; onClose: () => void }) {
  return (
    <ResponsiveDialog
      open={!!item}
      onOpenChange={(o) => !o && onClose()}
      title={item?.userName ?? ""}
      description={item ? formatDateTime(item.createdAt) : undefined}
      className="sm:max-w-2xl"
    >
      {item && (
        <div className="space-y-3 text-sm">
          <AttendanceTypeBadge type={item.type} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/photos/${item.photo}`} alt="Foto absen" className="w-full rounded-lg bg-muted" />
          <p>{item.address || "Alamat tidak tersedia"}</p>
          <a
            href={osmLink(item.lat, item.lng)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:underline"
          >
            <MapPin className="size-3.5" /> {formatCoord(item.lat, item.lng)}
            {item.accuracy != null && ` (±${Math.round(item.accuracy)} m)`}
          </a>
        </div>
      )}
    </ResponsiveDialog>
  )
}

export function AdminAttendance() {
  const { users, attendance } = useAdminData()
  const router = useRouter()
  const params = useSearchParams()
  const userFilter = params.get("user") ?? ALL
  const [type, setType] = useState<string>(ALL)
  const [limit, setLimit] = useState(PAGE)
  const [selected, setSelected] = useState<Attendance | null>(null)

  const setUser = (v: string) => {
    setLimit(PAGE)
    router.replace(v === ALL ? "/admin/absensi" : `/admin/absensi?user=${encodeURIComponent(v)}`, { scroll: false })
  }

  const rows = useMemo(
    () =>
      attendance.filter((a) => (userFilter === ALL || a.userId === userFilter) && (type === ALL || a.type === type)),
    [attendance, userFilter, type]
  )
  const visible = rows.slice(0, limit)

  const userItems = [{ value: ALL, label: "Semua karyawan" }, ...users.map((u) => ({ value: u.id, label: u.name }))]
  const typeItems = [
    { value: ALL, label: "Semua jenis" },
    { value: "masuk", label: "Masuk" },
    { value: "pulang", label: "Pulang" },
  ]

  return (
    <>
      <PageHeader title="Semua Absensi" description={`${rows.length} catatan absen dengan foto & lokasi.`} />

      <div className="flex flex-wrap gap-2">
        <Select items={userItems} value={userFilter} onValueChange={(v) => setUser(String(v ?? ALL))}>
          <SelectTrigger className="w-full sm:w-60">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {userItems.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select items={typeItems} value={type} onValueChange={(v) => setType(String(v ?? ALL))}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {typeItems.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent>
          {rows.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Camera />
                </EmptyMedia>
                <EmptyTitle>Belum ada absensi</EmptyTitle>
                <EmptyDescription>Absensi karyawan akan muncul di sini.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <ul className="divide-y md:hidden">
                {visible.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2.5">
                    <Thumb photo={a.photo} onClick={() => setSelected(a)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{a.userName}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(a.createdAt)}</p>
                      <p className="truncate text-xs text-muted-foreground">{a.address || "-"}</p>
                    </div>
                    <AttendanceTypeBadge type={a.type} />
                  </li>
                ))}
              </ul>
              <Table className="hidden md:table">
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
                  {visible.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <Thumb photo={a.photo} onClick={() => setSelected(a)} />
                      </TableCell>
                      <TableCell className="font-medium">{a.userName}</TableCell>
                      <TableCell>
                        <AttendanceTypeBadge type={a.type} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDateTime(a.createdAt)}</TableCell>
                      <TableCell className="max-w-sm whitespace-normal">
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
              {rows.length > limit && (
                <div className="pt-3 text-center">
                  <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
                    Tampilkan lebih banyak ({rows.length - limit} lagi)
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <AdminPhotoDialog item={selected} onClose={() => setSelected(null)} />
    </>
  )
}
