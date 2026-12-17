import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveSafeAssetPath } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "未授权访问" }, { status: 401 });
  }

  const { filename } = await context.params;
  const safePath = resolveSafeAssetPath(filename);
  if (!safePath) {
    return NextResponse.json({ error: "文件无效" }, { status: 400 });
  }

  const asset = await prisma.uploadedAsset.findUnique({
    where: { filename },
  });

  if (!asset || asset.spaceId !== ctx.space.id) {
    return NextResponse.json({ error: "资源不存在" }, { status: 404 });
  }

  // 秘密送礼图片仅上传者本人可读，严禁伴侣访问
  if (asset.scope === "SECRET" && asset.uploaderId !== ctx.user.id) {
    return NextResponse.json({ error: "无权查看该隐私图片" }, { status: 403 });
  }

  try {
    const data = await fs.readFile(safePath);
    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "文件已丢失" }, { status: 404 });
  }
}
