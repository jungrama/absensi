"use client"

import { useMemo, useState } from "react"
import { History } from "lucide-react"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { AttendanceList } from "@/components/attendance-list"
import { PageHeader } from "@/components/page-header"
import { useNow } from "@/components/use-now"
import { useSession } from "@/lib/session"

type Range = "7" | "30" | "all"

export default function HistoryPage() {
  const { attendance } = useSession()
  const [range, setRange] = useState<Range>("30")
  const now = useNow(60_000)

  const { items, days, total } = useMemo(() => {
    const all = attendance ?? []
    const since = range === "all" ? 0 : now.getTime() - Number(range) * 86400_000
    const items = all.filter((a) => new Date(a.createdAt).getTime() >= since)
    const thisMonth = all.filter((a) => {
      const d = new Date(a.createdAt)
      return a.type === "masuk" && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    })
    const days = new Set(thisMonth.map((a) => new Date(a.createdAt).toDateString())).size
    return { items, days, total: all.length }
  }, [attendance, range, now])

  return (
    <>
      <PageHeader title="Riwayat" description="Semua absen masuk & pulang kamu" />

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">Hadir bulan ini</p>
          <p className="text-2xl font-semibold tabular-nums">
            {attendance ? days : "–"} <span className="text-sm font-normal text-muted-foreground">hari</span>
          </p>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">Total absen</p>
          <p className="text-2xl font-semibold tabular-nums">{attendance ? total : "–"}</p>
        </div>
      </div>

      <ToggleGroup
        value={[range]}
        onValueChange={(v: string[]) => v[0] && setRange(v[0] as Range)}
        variant="outline"
        className="w-full *:flex-1"
      >
        <ToggleGroupItem value="7">7 hari</ToggleGroupItem>
        <ToggleGroupItem value="30">30 hari</ToggleGroupItem>
        <ToggleGroupItem value="all">Semua</ToggleGroupItem>
      </ToggleGroup>

      {!attendance ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty className="rounded-xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <History />
            </EmptyMedia>
            <EmptyTitle>Tidak ada absensi</EmptyTitle>
            <EmptyDescription>Belum ada absen pada rentang waktu ini.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <AttendanceList items={items} />
      )}
    </>
  )
}
