"use client"

import { AdminDataProvider } from "@/components/admin-data"
import { AdminShell } from "@/components/admin-shell"

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminDataProvider>
      <AdminShell>{children}</AdminShell>
    </AdminDataProvider>
  )
}
