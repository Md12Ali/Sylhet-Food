import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "./env";
import { badRequest } from "./api";

const ALLOWED = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["application/pdf", ".pdf"],
]);
const MAX_BYTES = 5 * 1024 * 1024;

/** Magic-byte sniffing — never trust the client-declared MIME type alone. */
function sniff(buf: Buffer): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (buf.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  return null;
}

/**
 * Stores identity/business documents in PRIVATE storage (outside /public).
 * They are only ever streamed back through an admin-authorised route.
 * For production on multiple instances, replace with a private S3/R2 bucket + signed URLs.
 */
export async function savePrivateFile(file: File, folder: "restaurants" | "riders"): Promise<{ key: string; mime: string }> {
  if (file.size === 0) throw badRequest("Empty file.");
  if (file.size > MAX_BYTES) throw badRequest("File too large (max 5 MB).");
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniff(buf);
  if (!mime || !ALLOWED.has(mime)) throw badRequest("Only JPG, PNG, WEBP or PDF files are allowed.");
  const key = `${folder}/${crypto.randomUUID()}${ALLOWED.get(mime)}`;
  const full = path.resolve(env.privateStorageDir, key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, buf, { mode: 0o600 });
  return { key, mime };
}

export async function readPrivateFile(key: string): Promise<Buffer> {
  const root = path.resolve(env.privateStorageDir);
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw badRequest("Invalid key.");
  return fs.readFile(full);
}
