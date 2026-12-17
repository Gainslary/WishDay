import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ensureUploadDir,
  generateAssetFilename,
  getSafeExtForMime,
  MAX_UPLOAD_BYTES,
} from "@/lib/storage";

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawScope = formData.get("scope");
    const scope = rawScope === "SECRET" ? "SECRET" : "SPACE";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "请选择图片文件" }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "图片大小不能超过 10 MB" },
        { status: 400 }
      );
    }

    const ext = getSafeExtForMime(file.type);
    if (!ext) {
      return NextResponse.json(
        { error: "仅支持 JPG、PNG、WebP 或 GIF 图片" },
        { status: 400 }
      );
    }

    const uploadDir = await ensureUploadDir();
    const filename = generateAssetFilename(ext);
    const destPath = path.join(uploadDir, filename);

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(destPath, buffer);

    await prisma.uploadedAsset.create({
      data: {
        filename,
        originalName: file.name.slice(0, 120),
        mimeType: file.type,
        size: file.size,
        uploaderId: ctx.user.id,
        spaceId: ctx.space.id,
        scope,
      },
    });

    return NextResponse.json(
      {
        url: `/api/uploads/${filename}`,
        filename,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "图片上传失败，请稍后重试" },
      { status: 500 }
    );
  }
}
