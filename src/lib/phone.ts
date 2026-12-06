/** Normalisasi nomor HP Indonesia ke format 62xxxxxxxxx. null kalau tidak valid. */
export function normalizePhone(input: string): string | null {
  let d = input.replace(/\D/g, "")
  if (d.startsWith("0")) d = "62" + d.slice(1)
  else if (d.startsWith("8")) d = "62" + d
  if (!/^628\d{7,11}$/.test(d)) return null
  return d
}

/** 6281234567890 → 0812-3456-7890 */
export function formatPhone(phone: string | null | undefined) {
  if (!phone) return ""
  const local = phone.startsWith("62") ? "0" + phone.slice(2) : phone
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3")
}
