export function formatDateTime(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  }).format(d)
}

export function formatCoord(lat: number, lng: number) {
  return `Lat ${lat.toFixed(6)}°  Long ${lng.toFixed(6)}°`
}

export function osmLink(lat: number, lng: number) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`
}
