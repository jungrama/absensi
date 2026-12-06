import "server-only"
import { promises as fs } from "fs"
import path from "path"
import type { Attendance, User } from "./types"

const DATA_DIR = path.join(process.cwd(), "data")
export const PHOTO_DIR = path.join(DATA_DIR, "photos")
const DB_FILE = path.join(DATA_DIR, "db.json")

interface DB {
  users: User[]
  attendance: Attendance[]
}

async function ensure() {
  await fs.mkdir(PHOTO_DIR, { recursive: true })
}

export async function readDB(): Promise<DB> {
  await ensure()
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8")) as DB
  } catch {
    return { users: [], attendance: [] }
  }
}

// Antrian tulis sederhana supaya request bersamaan tidak saling menimpa.
let queue: Promise<unknown> = Promise.resolve()

export function updateDB<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const db = await readDB()
    const result = await fn(db)
    const tmp = DB_FILE + ".tmp"
    await fs.writeFile(tmp, JSON.stringify(db, null, 2))
    await fs.rename(tmp, DB_FILE)
    return result
  })
  queue = run.catch(() => {})
  return run
}
