import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { describeProduct, parseProductShareInput } from "@/lib/link-parser";
import { MAX_SHARE_LENGTH } from "@/lib/product-hints";
import { downloadRemoteImageToLocal } from "@/lib/remote-image";

const parseSchema = z.object({
  input: z.string().trim().min(1, "请粘贴商品链接或分享文本").max(MAX_SHARE_LENGTH, "分享内容过长，请只粘贴商品链接"),
  scope: z.enum(["SPACE", "SECRET"]).default("SPACE"),
});

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const spaceId = ctx.space.id;
  const parsed = parseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "内容无效" },
      { status: 400 }
    );
  }

  const { input, scope } = parsed.data;
  const result = await parseProductShareInput(input, request.signal);
  if (result.images.length) {
    // 两张图片共用一份等待时间。只返回已转存的图片，避免浏览器再次请求第三方。
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(3500)]);
    const localized = await Promise.allSettled(result.images.slice(0, 2).map(async (url) => {
      const saved = await downloadRemoteImageToLocal(url, signal);
      if (!saved) return null;
      await prisma.uploadedAsset.create({
        data: {
          filename: saved.filename,
          originalName: "parsed-cover",
          mimeType: saved.mimeType,
          size: saved.size,
          uploaderId: ctx.user.id,
          spaceId,
          scope,
        },
      });
      return saved.url;
    }));
    result.images = localized.flatMap(item => item.status === "fulfilled" && item.value ? [item.value] : []);
    result.coverImage = result.images[0] ?? null;
    Object.assign(result, describeProduct(result));
  }
  return NextResponse.json({ result });
}
