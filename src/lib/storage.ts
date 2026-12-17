import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const DEFAULT_UPLOAD_DIR = path.resolve(process.cwd(), "storage", "uploads");

export function getUploadDir(): string {
  const configured = process.env.UPLOAD_DIR;
  if (!configured) return DEFAULT_UPLOAD_DIR;
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
}

export async function ensureUploadDir(): Promise<string> {
  const dir = getUploadDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function getSafeExtForMime(mimeType: string): string | null {
  return ALLOWED_MIME_EXT[mimeType.toLowerCase()] ?? null;
}

export function generateAssetFilename(ext: string): string {
  return `${Date.now()}-${crypto.randomUUID()}${ext}`;
}

export function resolveSafeAssetPath(filename: string): string | null {
  // 严格校验单段文件名，防止目录穿越
  if (!/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes("..")) {
    return null;
  }
  const dir = getUploadDir();
  const resolved = path.resolve(/*turbopackIgnore: true*/ dir, filename);
  if (!resolved.startsWith(dir + path.sep)) {
    return null;
  }
  return resolved;
}
