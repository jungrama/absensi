import { isAdmin } from "@/lib/admin-auth"
import { currentUser } from "@/lib/user-auth"

// Proxy reverse-geocoding ke Nominatim (OpenStreetMap).
export async function GET(req: Request) {
  if (!(await isAdmin()) && !(await currentUser())) return new Response("Unauthorized", { status: 401 })
  const sp = new URL(req.url).searchParams
  const lat = Number(sp.get("lat"))
  const lng = Number(sp.get("lng"))
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return Response.json({ error: "Koordinat tidak valid" }, { status: 400 })
  }
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id&zoom=18`,
      { headers: { "User-Agent": "absensi-app/1.0" } }
    )
    if (!res.ok) throw new Error(String(res.status))
    const data = (await res.json()) as { display_name?: string }
    return Response.json({ address: data.display_name ?? "" })
  } catch {
    return Response.json({ address: "" })
  }
}
