import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSecretGiftSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const stage = searchParams.get("stage");

  // 严格强制 giverId === ctx.user.id，伴侣永远无法读取
  const plans = await prisma.secretGiftPlan.findMany({
    where: {
      spaceId: ctx.space.id,
      giverId: ctx.user.id,
      ...(stage && stage !== "ALL" ? { stage } : {}),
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
        select: {
          id: true,
          title: true,
          dateStr: true,
          isRecurring: true,
        },
      },
    },
    orderBy: [{ createdAt: "desc" }],
  });

  return NextResponse.json({ plans });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  if (!ctx.partner) {
    return NextResponse.json(
      { error: "请先绑定伴侣账号后再使用秘密送礼计划" },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createSecretGiftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请检查送礼计划信息" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // 若关联了伴侣心愿，校验该心愿确属当前空间伴侣且公开可见
    if (d.targetWishId) {
      const targetWish = await prisma.wish.findFirst({
        where: {
          id: d.targetWishId,
          spaceId: ctx.space.id,
          ownerId: ctx.partner.id,
          visibility: "PARTNER",
        },
      });
      if (!targetWish) {
        return NextResponse.json({ error: "未找到对应的伴侣心愿" }, { status: 404 });
      }
      // 防止同一个心愿被重复加入未送出的秘密计划
      const duplicate = await prisma.secretGiftPlan.findFirst({
        where: {
          spaceId: ctx.space.id,
          giverId: ctx.user.id,
          targetWishId: d.targetWishId,
          stage: { not: "DELIVERED" },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: "该心愿已经在你的秘密送礼计划中了", plan: duplicate },
          { status: 409 }
        );
      }
    }

    if (d.occasionId) {
      const occasion = await prisma.importantDate.findFirst({
        where: { id: d.occasionId, spaceId: ctx.space.id },
      });
      if (!occasion) {
        return NextResponse.json({ error: "关联的重要日期不存在" }, { status: 400 });
      }
    }

    const plan = await prisma.secretGiftPlan.create({
      data: {
        spaceId: ctx.space.id,
        giverId: ctx.user.id,
        recipientId: ctx.partner.id,
        targetWishId: d.targetWishId ?? null,
        giftTitle: d.giftTitle,
        giftImage: d.giftImage ?? null,
        stage: d.stage,
        plannedDate: d.plannedDate || null,
        actualPrice: d.actualPrice ?? null,
        purchaseChannel: d.purchaseChannel ?? null,
        purchaseUrl: d.purchaseUrl ?? null,
        occasionId: d.occasionId || null,
        secretNote: d.secretNote ?? null,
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

    return NextResponse.json({ plan }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "保存秘密送礼计划失败" }, { status: 500 });
  }
}
