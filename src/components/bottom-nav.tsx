"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Camera, FileText, History, House, UserRound } from "lucide-react"
import { useSession } from "@/lib/session"
import { cn } from "@/lib/utils"

const ITEMS = [
  { href: "/", label: "Beranda", icon: House },
  { href: "/riwayat", label: "Riwayat", icon: History },
  null, // tombol absen di tengah
  { href: "/izin", label: "Izin", icon: FileText },
  { href: "/profil", label: "Profil", icon: UserRound },
] as const

export function BottomNav() {
  const pathname = usePathname()
  const { openCamera, leaves } = useSession()
  const pending = leaves?.filter((l) => l.status === "pending").length ?? 0

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg supports-backdrop-filter:bg-background/75">
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        {ITEMS.map((item) => {
          if (!item) {
            return (
              <div key="absen" className="flex justify-center">
                <button
                  onClick={() => openCamera()}
                  aria-label="Absen sekarang"
                  className="-mt-7 flex size-15 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition active:scale-95"
                >
                  <Camera className="size-6" />
                </button>
              </div>
            )
          }
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                  active && "bg-primary/10"
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
              </span>
              {item.label}
              {item.href === "/izin" && pending > 0 && (
                <span className="absolute top-1.5 right-[calc(50%-1.25rem)] flex size-4 items-center justify-center rounded-full bg-amber-500 text-[10px] text-white">
                  {pending}
                </span>
              )}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
