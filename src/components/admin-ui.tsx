"use client"

import type { ReactNode } from "react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

/** Pilihan tunggal bergaya segmented control (di atas ToggleGroup shadcn). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  itemClassName,
  size = "default",
}: {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: ReactNode; title?: string }[]
  className?: string
  itemClassName?: string
  size?: "sm" | "default" | "lg"
}) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(v: unknown[]) => {
        const next = v[0] as T | undefined
        if (next) onChange(next)
      }}
      variant="outline"
      size={size}
      spacing={0}
      className={cn("w-full", className)}
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          title={o.title}
          className={cn(
            "flex-1 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground",
            itemClassName
          )}
        >
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** Baris tombol aksi di bawah form dalam ResponsiveDialog. */
export function DialogActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto", className)}>
      {children}
    </div>
  )
}
