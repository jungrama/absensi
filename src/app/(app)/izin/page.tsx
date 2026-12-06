"use client"

import { useState } from "react"
import { FileText, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { LeaveFormDialog } from "@/components/leave-form"
import { MyLeaves } from "@/components/my-leaves"
import { PageHeader } from "@/components/page-header"
import { useSession } from "@/lib/session"
import type { LeaveStatus } from "@/lib/types"

type Filter = LeaveStatus | "all"

export default function LeavePage() {
  const { leaves } = useSession()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<Filter>("all")
  const items = (leaves ?? []).filter((l) => filter === "all" || l.status === filter)
  const count = (s: LeaveStatus) => leaves?.filter((l) => l.status === s).length ?? 0

  return (
    <>
      <PageHeader
        title="Izin & Sakit"
        description="Ajukan dan pantau status pengajuanmu"
        action={
          <Button onClick={() => setOpen(true)}>
            <Plus /> Ajukan
          </Button>
        }
      />

      <ToggleGroup
        value={[filter]}
        onValueChange={(v: string[]) => v[0] && setFilter(v[0] as Filter)}
        variant="outline"
        size="sm"
        className="w-full *:flex-1"
      >
        <ToggleGroupItem value="all">Semua</ToggleGroupItem>
        <ToggleGroupItem value="pending">Menunggu{count("pending") ? ` (${count("pending")})` : ""}</ToggleGroupItem>
        <ToggleGroupItem value="approved">Disetujui</ToggleGroupItem>
        <ToggleGroupItem value="rejected">Ditolak</ToggleGroupItem>
      </ToggleGroup>

      {!leaves ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty className="rounded-xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileText />
            </EmptyMedia>
            <EmptyTitle>Belum ada pengajuan</EmptyTitle>
            <EmptyDescription>Sakit atau ada keperluan? Ajukan izin di sini, admin akan meninjau.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => setOpen(true)}>
              <Plus /> Ajukan Izin / Sakit
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <MyLeaves items={items} />
      )}

      <LeaveFormDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
