import "server-only"
import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from "crypto"
import { promisify } from "util"

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>

export const PIN_RE = /^\d{6}$/

/** PIN yang terlalu mudah ditebak */
export function isWeakPin(pin: string) {
  return /^(\d)\1{5}$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)
}

export function generatePin() {
  let pin: string
  do pin = String(randomInt(0, 1_000_000)).padStart(6, "0")
  while (isWeakPin(pin))
  return pin
}

export async function hashPin(pin: string) {
  const salt = randomBytes(16)
  const key = await scrypt(pin, salt, 32)
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`
}

export async function verifyPin(pin: string, stored: string | null) {
  if (!stored) return false
  const [, saltHex, keyHex] = stored.split("$")
  const key = await scrypt(pin, Buffer.from(saltHex, "hex"), 32)
  const expected = Buffer.from(keyHex, "hex")
  return key.length === expected.length && timingSafeEqual(key, expected)
}
