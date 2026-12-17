import fs from "node:fs/promises";
import path from "node:path";
import {
  ensureUploadDir,
  generateAssetFilename,
  getSafeExtForMime,
} from "./storage";

const MAX_REMOTE_IMAGE_BYTES = 8 * 1024 * 1024;

function isPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".local") ||
    h.endsWith(".internal")
  ) {
    return true;
  }
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(h);
}

export interface DownloadedRemoteImage {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}

/**
 * 尝试将电商 CDN 外部封面图下载到本地持久化目录，彻底解决防盗链 403 与外链失效问题。
 * 失败时返回 null，调用方可优雅回退到原始 URL。
 */
export async function downloadRemoteImageToLocal(
  imageUrl: string
): Promise<DownloadedRemoteImage | null> {
  try {
    const parsed = new URL(imageUrl);
    if (!["http:", "https:"].includes(parsed.protocol) || isPrivateHost(parsed.hostname)) {
      return null;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(parsed.toString(), {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        },
      });
      if (!res.ok) return null;

      const rawMime = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      const ext = getSafeExtForMime(rawMime);
      if (!ext) return null;

      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length <= 200 || buf.length > MAX_REMOTE_IMAGE_BYTES) return null;

      const dir = await ensureUploadDir();
      const filename = generateAssetFilename(ext);
      await fs.writeFile(path.join(dir, filename), buf);

      return {
        url: `/api/uploads/${filename}`,
        filename,
        mimeType: rawMime,
        size: buf.length,
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}
