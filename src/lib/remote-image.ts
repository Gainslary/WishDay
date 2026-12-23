import fs from "node:fs/promises";
import path from "node:path";
import { fetchPublicResource } from "./public-resource";
import {
  ensureUploadDir,
  generateAssetFilename,
  getSafeExtForMime,
} from "./storage";

export interface DownloadedRemoteImage {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}

// 排除 CDN 以图片 MIME 返回的错误页面。
export function matchesImageType(body: Buffer, ext: string) {
  if (body.length < 12) return false;
  switch (ext) {
    case ".jpg": return body.readUInt16BE(0) === 0xffd8;
    case ".png": return body.readUInt32BE(0) === 0x89504e47;
    case ".gif": return /^GIF8[79]a/.test(body.toString("ascii", 0, 6));
    case ".webp": return body.toString("ascii", 0, 4) === "RIFF" && body.toString("ascii", 8, 12) === "WEBP";
    default: return false;
  }
}

export async function downloadRemoteImageToLocal(
  imageUrl: string,
  signal: AbortSignal = AbortSignal.timeout(5000),
  referer?: string
): Promise<DownloadedRemoteImage | null> {
  try {
    const url = new URL(imageUrl);
    const source = /(^|\.)hdslb\.com$/.test(url.hostname) ? "https://www.bilibili.com/"
      : /(^|\.)chuimg\.com$/.test(url.hostname) ? "https://www.xiachufang.com/" : referer;
    const { body, contentType } = await fetchPublicResource(url, "image", signal, undefined,
      source ? { headers: { Referer: source } } : undefined);
    const mimeType = contentType.split(";")[0].trim().toLowerCase();
    const ext = getSafeExtForMime(mimeType);
    if (!ext || body.length <= 200 || !matchesImageType(body, ext)) return null;

    const dir = await ensureUploadDir();
    const filename = generateAssetFilename(ext);
    await fs.writeFile(path.join(dir, filename), body, { signal });
    return { url: `/api/uploads/${filename}`, filename, mimeType, size: body.length };
  } catch {
    return null;
  }
}
