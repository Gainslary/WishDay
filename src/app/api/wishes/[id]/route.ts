import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateWishSchema } from "@/lib/validators";
import { safeJsonParseArray, safeJsonParseObject, type WishMeta, type WishLink } from "@/lib/constants";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const wish = await prisma.wish.findFirst({
    where: { id, spaceId: ctx.space.id },
    include: {
      owner: { select: { id: true, nickname: true, avatarUrl: true } },
    },
  });

  if (!wish) {
    return NextResponse.json({ error: "心愿不存在" }, { status: 404 });
  }

  if (wish.ownerId !== ctx.user.id && wish.visibility === "PRIVATE") {
    return NextResponse.json({ error: "心愿不存在" }, { status: 404 });
  }

  // 若看的是伴侣的心愿，只允许查询“我自己的秘密送礼计划”
  let mySecretPlan = null;
  if (wish.ownerId !== ctx.user.id) {
    mySecretPlan = await prisma.secretGiftPlan.findFirst({
      where: {
        spaceId: ctx.space.id,
        giverId: ctx.user.id,
        targetWishId: wish.id,
      },
      select: { id: true, stage: true },
    });
  }

  return NextResponse.json({
    wish: {
      ...wish,
      meta: safeJsonParseObject<WishMeta>(wish.meta, {}),
      images: safeJsonParseArray<string>(wish.images),
      links: safeJsonParseArray<WishLink>(wish.links),
      mySecretPlan,
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.wish.findFirst({
    where: { id, spaceId: ctx.space.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "心愿不存在" }, { status: 404 });
  }
  if (existing.ownerId !== ctx.user.id) {
    return NextResponse.json({ error: "仅本人可修改自己的心愿" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = updateWishSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "更新参数有误" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const nextImages = d.images !== undefined ? d.images : undefined;
    const nextCover =
      d.coverImage !== undefined
        ? d.coverImage
        : nextImages
        ? nextImages[0] ?? null
        : undefined;

    const updated = await prisma.wish.update({
      where: { id: existing.id },
      data: {
        ...(d.kind !== undefined && { kind: d.kind }),
        ...(d.meta !== undefined && { meta: JSON.stringify(d.meta) }),
        ...(d.title !== undefined && { title: d.title }),
        ...(nextCover !== undefined && { coverImage: nextCover }),
        ...(nextImages !== undefined && { images: JSON.stringify(nextImages) }),
        ...(d.priceMin !== undefined && { priceMin: d.priceMin }),
        ...(d.priceMax !== undefined && { priceMax: d.priceMax }),
        ...(d.links !== undefined && { links: JSON.stringify(d.links) }),
        ...(d.category !== undefined && { category: d.category }),
        ...(d.desireLevel !== undefined && { desireLevel: d.desireLevel }),
        ...(d.needType !== undefined && { needType: d.needType }),
        ...(d.status !== undefined && {
          status: d.status,
          fulfilledAt: d.status === "FULFILLED" ? existing.fulfilledAt ?? new Date() : null,
        }),
        ...(d.specs !== undefined && { specs: d.specs }),
        ...(d.reason !== undefined && { reason: d.reason }),
        ...(d.expectedDate !== undefined && { expectedDate: d.expectedDate || null }),
        ...(d.visibility !== undefined && { visibility: d.visibility }),
      },
      include: {
        owner: { select: { id: true, nickname: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({
      wish: {
        ...updated,
        meta: safeJsonParseObject<WishMeta>(updated.meta, {}),
        images: safeJsonParseArray<string>(updated.images),
        links: safeJsonParseArray<WishLink>(updated.links),
      },
    });
  } catch {
    return NextResponse.json({ error: "更新失败，请重试" }, { status: 500 });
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
  const existing = await prisma.wish.findFirst({
    where: { id, spaceId: ctx.space.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "心愿不存在" }, { status: 404 });
  }
  if (existing.ownerId !== ctx.user.id) {
    return NextResponse.json({ error: "仅本人可删除自己的心愿" }, { status: 403 });
  }

  await prisma.wish.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
