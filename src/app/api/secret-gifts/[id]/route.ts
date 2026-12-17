import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateSecretGiftSchema } from "@/lib/validators";

export async function PATCH(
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
      giverId: ctx.user.id, // 严格只查自己的送礼计划
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "记录不存在" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = updateSecretGiftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "参数无效" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.occasionId) {
      const occasion = await prisma.importantDate.findFirst({
        where: { id: d.occasionId, spaceId: ctx.space.id },
      });
      if (!occasion) {
        return NextResponse.json({ error: "关联的重要日期不存在" }, { status: 400 });
      }
    }

    const updated = await prisma.secretGiftPlan.update({
      where: { id: existing.id },
      data: {
        ...(d.giftTitle !== undefined && { giftTitle: d.giftTitle }),
        ...(d.giftImage !== undefined && { giftImage: d.giftImage }),
        ...(d.stage !== undefined && { stage: d.stage }),
        ...(d.plannedDate !== undefined && { plannedDate: d.plannedDate || null }),
        ...(d.actualPrice !== undefined && { actualPrice: d.actualPrice }),
        ...(d.purchaseChannel !== undefined && { purchaseChannel: d.purchaseChannel }),
        ...(d.purchaseUrl !== undefined && { purchaseUrl: d.purchaseUrl }),
        ...(d.occasionId !== undefined && { occasionId: d.occasionId || null }),
        ...(d.secretNote !== undefined && { secretNote: d.secretNote }),
      },
      include: {
        targetWish: {
          select: {
            id: true,
            title: true,
            coverImage: true,
            priceMin: true,
            priceMax: true,
            specs: true,
            links: true,
            status: true,
          },
        },
        occasion: {
          select: { id: true, title: true, dateStr: true, isRecurring: true },
        },
      },
    });

    return NextResponse.json({ plan: updated });
  } catch {
    return NextResponse.json({ error: "更新失败" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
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
  });

  if (!existing) {
    return NextResponse.json({ error: "记录不存在" }, { status: 404 });
  }

  await prisma.secretGiftPlan.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
