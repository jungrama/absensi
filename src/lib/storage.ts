import "server-only"
import { promises as fs } from "fs"
import path from "path"
import { get, put } from "@vercel/blob"

/**
 * Penyimpanan foto.
 * - Ada BLOB_READ_WRITE_TOKEN (Vercel) → Vercel Blob.
 * - Tidak ada → folder lokal data/photos (untuk development).
 */
const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN
const access = (process.env.BLOB_ACCESS === "public" ? "public" : "private") as "public" | "private"
const LOCAL_DIR = path.join(process.cwd(), "data", "photos")

export async function savePhoto(name: string, data: Buffer) {
  if (blobEnabled()) {
    await put(`photos/${name}`, data, { access, contentType: "image/jpeg", addRandomSuffix: false })
    return
  }
  await fs.mkdir(LOCAL_DIR, { recursive: true })
  await fs.writeFile(path.join(LOCAL_DIR, name), data)
}

export async function readPhoto(name: string): Promise<BodyInit | null> {
  if (blobEnabled()) {
    const res = await get(`photos/${name}`, { access })
    return res?.statusCode === 200 ? res.stream : null
  }
  try {
    return new Uint8Array(await fs.readFile(path.join(LOCAL_DIR, name)))
  } catch {
    return null
  }
}
