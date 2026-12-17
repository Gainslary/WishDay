import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseProductShareInput } from "@/lib/link-parser";
import { downloadRemoteImageToLocal } from "@/lib/remote-image";

const parseSchema = z.object({
  input: z.string().trim().min(1, "请粘贴商品链接或分享文本").max(2000),
});

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = parseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "内容无效" },
        { status: 400 }
      );
    }

    const result = await parseProductShareInput(parsed.data.input);

    // 尝试将抓到的前 2 张外部封面图本地化转存，防止电商 CDN 防盗链裂图
    if (result.images.length > 0) {
      const localized: string[] = [];
      for (const imgUrl of result.images.slice(0, 2)) {
        const saved = await downloadRemoteImageToLocal(imgUrl);
        if (saved) {
          await prisma.uploadedAsset.create({
            data: {
              filename: saved.filename,
              originalName: "parsed-cover",
              mimeType: saved.mimeType,
              size: saved.size,
              uploaderId: ctx.user.id,
              spaceId: ctx.space.id,
              scope: "SPACE",
            },
          });
          localized.push(saved.url);
        } else {
          localized.push(imgUrl);
        }
      }
      result.images = localized;
      result.coverImage = localized[0] ?? result.coverImage;
    }

    return NextResponse.json({ result });
  } catch {
    return NextResponse.json(
      { error: "解析失败，请直接手动填写物品信息" },
      { status: 500 }
    );
  }
}
