import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createWishSchema } from "@/lib/validators";
import { getDesireWeight, safeJsonParseArray, type WishLink } from "@/lib/constants";

function serializeWish(w: {
  id: string;
  spaceId: string;
  ownerId: string;
  title: string;
  coverImage: string | null;
  images: string;
  priceMin: number | null;
  priceMax: number | null;
  links: string;
  category: string;
  desireLevel: string;
  needType: string;
  status: string;
  specs: string | null;
  reason: string | null;
  expectedDate: string | null;
  visibility: string;
  fulfilledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  owner?: { id: string; nickname: string; avatarUrl: string | null };
}) {
  return {
    id: w.id,
    spaceId: w.spaceId,
    ownerId: w.ownerId,
    owner: w.owner ?? null,
    title: w.title,
    coverImage: w.coverImage,
    images: safeJsonParseArray<string>(w.images),
    priceMin: w.priceMin,
    priceMax: w.priceMax,
    links: safeJsonParseArray<WishLink>(w.links),
    category: w.category,
    desireLevel: w.desireLevel,
    needType: w.needType,
    status: w.status,
    specs: w.specs,
    reason: w.reason,
    expectedDate: w.expectedDate,
    visibility: w.visibility,
    fulfilledAt: w.fulfilledAt,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
}

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const requestedScope = searchParams.get("scope");
  const scope = requestedScope === "partner" || requestedScope === "all" ? requestedScope : "mine";
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  const needType = searchParams.get("needType");
  const search = searchParams.get("search")?.trim();
  const maxPriceParam = searchParams.get("maxPrice");
  const minPriceParam = searchParams.get("minPrice");
  const sort = searchParams.get("sort") ?? "newest"; // newest | priority | priceAsc | priceDesc

  // 严格构造可见范围：只允许查本空间内，且他人心愿必须 visibility === "PARTNER"
  const ownerFilter =
    scope === "mine"
      ? { ownerId: ctx.user.id }
      : scope === "partner"
      ? ctx.partner
        ? { ownerId: ctx.partner.id, visibility: "PARTNER" }
        : { ownerId: "__NO_PARTNER__" }
      : {
          OR: [
            { ownerId: ctx.user.id },
            { ownerId: { not: ctx.user.id }, visibility: "PARTNER" },
          ],
        };

  const where: Record<string, unknown> = {
    spaceId: ctx.space.id,
    ...ownerFilter,
  };

  if (status && status !== "ALL") {
    where.status = status;
  }
  if (category && category !== "ALL") {
    where.category = category;
  }
  if (needType && needType !== "ALL") {
    where.needType = needType;
  }
  if (search) {
    where.OR = [
      ...(Array.isArray(where.OR) ? [] : []),
      { title: { contains: search } },
      { specs: { contains: search } },
      { reason: { contains: search } },
      { category: { contains: search } },
    ];
    // 当 scope === "all" 时同时要保留 visibility 约束，用 AND 组合更安全
    if (scope === "all") {
      delete where.OR;
      where.AND = [
        {
          OR: [
            { ownerId: ctx.user.id },
            { ownerId: { not: ctx.user.id }, visibility: "PARTNER" },
          ],
        },
        {
          OR: [
            { title: { contains: search } },
            { specs: { contains: search } },
            { reason: { contains: search } },
            { category: { contains: search } },
          ],
        },
      ];
    }
  }

  // 注意：绝不在这里 select 或 include secretPlans，防止任何送礼状态泄露给心愿拥有者
  const rows = await prisma.wish.findMany({
    where,
    include: {
      owner: {
        select: { id: true, nickname: true, avatarUrl: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const minPrice = minPriceParam ? Number(minPriceParam) : null;
  const maxPrice = maxPriceParam ? Number(maxPriceParam) : null;

  let filtered = rows.filter((row) => {
    const effectivePrice = row.priceMin ?? row.priceMax;
    if (minPrice != null && Number.isFinite(minPrice)) {
      if (effectivePrice == null || effectivePrice < minPrice) return false;
    }
    if (maxPrice != null && Number.isFinite(maxPrice)) {
      if (effectivePrice == null || effectivePrice > maxPrice) return false;
    }
    return true;
  });

  if (sort === "priority") {
    filtered = filtered.sort(
      (a, b) =>
        getDesireWeight(b.desireLevel) - getDesireWeight(a.desireLevel) ||
        b.createdAt.getTime() - a.createdAt.getTime()
    );
  } else if (sort === "priceAsc") {
    filtered = filtered.sort(
      (a, b) => (a.priceMin ?? a.priceMax ?? 9999999) - (b.priceMin ?? b.priceMax ?? 9999999)
    );
  } else if (sort === "priceDesc") {
    filtered = filtered.sort(
      (a, b) => (b.priceMax ?? b.priceMin ?? -1) - (a.priceMax ?? a.priceMin ?? -1)
    );
  }

  // 如果当前用户在看伴侣的心愿，可以附加“我自己的秘密送礼计划 ID”（仅 giverId === 当前用户时返回）
  let mySecretMap = new Map<string, { id: string; stage: string }>();
  if (scope === "partner" && filtered.length > 0) {
    const myPlans = await prisma.secretGiftPlan.findMany({
      where: {
        spaceId: ctx.space.id,
        giverId: ctx.user.id,
        targetWishId: { in: filtered.map((w) => w.id) },
      },
      select: { id: true, targetWishId: true, stage: true },
    });
    mySecretMap = new Map(
      myPlans
        .filter((p) => p.targetWishId)
        .map((p) => [p.targetWishId as string, { id: p.id, stage: p.stage }])
    );
  }

  return NextResponse.json({
    wishes: filtered.map((w) => ({
      ...serializeWish(w),
      mySecretPlan: scope === "partner" ? mySecretMap.get(w.id) ?? null : null,
    })),
  });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createWishSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请检查心愿内容" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const images = d.images.length > 0 ? d.images : d.coverImage ? [d.coverImage] : [];
    const coverImage = d.coverImage || images[0] || null;

    const wish = await prisma.wish.create({
      data: {
        spaceId: ctx.space.id,
        ownerId: ctx.user.id,
        title: d.title,
        coverImage,
        images: JSON.stringify(images),
        priceMin: d.priceMin ?? null,
        priceMax: d.priceMax ?? null,
        links: JSON.stringify(d.links),
        category: d.category,
        desireLevel: d.desireLevel,
        needType: d.needType,
        status: d.status,
        specs: d.specs ?? null,
        reason: d.reason ?? null,
        expectedDate: d.expectedDate || null,
        visibility: d.visibility,
        fulfilledAt: d.status === "FULFILLED" ? new Date() : null,
      },
      include: {
        owner: { select: { id: true, nickname: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ wish: serializeWish(wish) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "保存心愿失败，请重试" }, { status: 500 });
  }
}
