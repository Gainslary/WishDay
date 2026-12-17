import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deliverSecretGiftSchema } from "@/lib/validators";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.secretGiftPlan.findFirst({
    where: {
      id,
      spaceId: ctx.space.id,
      giverId: ctx.user.id,
    },
    include: {
      occasion: { select: { id: true, title: true } },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "秘密计划不存在" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = deliverSecretGiftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "参数无效" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const photos =
      d.photos.length > 0
        ? d.photos
        : existing.giftImage
        ? [existing.giftImage]
        : [];

    // 若照片中包含通过 /api/uploads/ 上传的私有图片，主动公开为空间共享可见
    const filenames = photos
      .map((u) => {
        const m = /^\/api\/uploads\/([a-zA-Z0-9._-]+)$/.exec(u);
        return m ? m[1] : null;
      })
      .filter((x): x is string => Boolean(x));

    const result = await prisma.$transaction(async (tx) => {
      const updatedPlan = await tx.secretGiftPlan.update({
        where: { id: existing.id },
        data: {
          stage: "DELIVERED",
          deliveredAt: new Date(),
        },
      });

      if (filenames.length > 0) {
        await tx.uploadedAsset.updateMany({
          where: {
            filename: { in: filenames },
            uploaderId: ctx.user.id,
            spaceId: ctx.space!.id,
          },
          data: { scope: "SPACE" },
        });
      }

      if (existing.targetWishId && d.markWishFulfilled) {
        await tx.wish.updateMany({
          where: {
            id: existing.targetWishId,
            spaceId: ctx.space!.id,
          },
          data: {
            status: "FULFILLED",
            fulfilledAt: new Date(),
          },
        });
      }

      let resolvedOccasionTitle = d.occasionTitle ?? existing.occasion?.title ?? null;
      const resolvedOccasionId = d.occasionId ?? existing.occasionId ?? null;
      if (resolvedOccasionId && !resolvedOccasionTitle) {
        const occ = await tx.importantDate.findFirst({
          where: { id: resolvedOccasionId, spaceId: ctx.space!.id },
          select: { title: true },
        });
        resolvedOccasionTitle = occ?.title ?? null;
      }

      const memory = await tx.memory.create({
        data: {
          spaceId: ctx.space!.id,
          wishId: existing.targetWishId ?? null,
          authorId: ctx.user.id,
          title: existing.giftTitle,
          achievedDate: d.achievedDate,
          photos: JSON.stringify(photos),
          giverType: "PARTNER",
          giverName: ctx.user.nickname,
          occasionId: resolvedOccasionId,
          occasionTitle: resolvedOccasionTitle,
          message: d.message ?? null,
          reflection: d.reflection ?? null,
        },
      });

      return { updatedPlan, memory };
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "公开回忆失败，请重试" }, { status: 500 });
  }
}
