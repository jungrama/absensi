import "server-only"
import { promises as fs } from "fs"
import path from "path"
import { del, get, put } from "@vercel/blob"

/**
 * Penyimpanan file (foto absen, surat sakit).
 * - Ada BLOB_READ_WRITE_TOKEN (Vercel) → Vercel Blob.
 * - Tidak ada → folder lokal data/ (untuk development).
 */
const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN
const access = (process.env.BLOB_ACCESS === "public" ? "public" : "private") as "public" | "private"
const LOCAL_DIR = path.join(process.cwd(), "data")

export async function saveFile(key: string, data: Buffer, contentType: string) {
  if (blobEnabled()) {
    await put(key, data, { access, contentType, addRandomSuffix: false })
    return
  }
  const file = path.join(LOCAL_DIR, key)
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, data)
}

export async function readFile(key: string): Promise<BodyInit | null> {
  if (blobEnabled()) {
    const res = await get(key, { access })
    return res?.statusCode === 200 ? res.stream : null
  }
  try {
    return new Uint8Array(await fs.readFile(path.join(LOCAL_DIR, key)))
  } catch {
    return null
  }
}

export const savePhoto = (name: string, data: Buffer) => saveFile(`photos/${name}`, data, "image/jpeg")
export const readPhoto = (name: string) => readFile(`photos/${name}`)

export async function deleteFiles(keys: string[]) {
  if (keys.length === 0) return
  if (blobEnabled()) {
    await del(keys)
    return
  }
  await Promise.all(keys.map((k) => fs.rm(path.join(LOCAL_DIR, k), { force: true })))
}
