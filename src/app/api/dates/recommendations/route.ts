import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDesireWeight, safeJsonParseArray, safeJsonParseObject, type WishMeta, type WishLink } from "@/lib/constants";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  if (!ctx.partner) {
    return NextResponse.json({ recommendations: [] });
  }

  const { searchParams } = new URL(request.url);
  const maxBudget = searchParams.get("maxBudget")
    ? Number(searchParams.get("maxBudget"))
    : null;
  const needType = searchParams.get("needType");
  const minDesire = searchParams.get("minDesire") ?? "SLIGHT";

  const wishes = await prisma.wish.findMany({
    where: {
      spaceId: ctx.space.id,
      ownerId: ctx.partner.id,
      visibility: "PARTNER",
      status: "WISHING",
      ...(needType && needType !== "ALL" ? { needType } : {}),
    },
  });

  const minWeight = getDesireWeight(minDesire);

  // 规则筛选：仅基于伴侣心愿自身属性，绝不泄露秘密送礼记录
  const recommendations = wishes
    .filter((w) => {
      if (getDesireWeight(w.desireLevel) < minWeight) return false;
      if (maxBudget != null && Number.isFinite(maxBudget) && maxBudget > 0) {
        const price = w.priceMin ?? w.priceMax;
        if (price != null && price > maxBudget) return false;
      }
      return true;
    })
    .sort((a, b) => {
      // 心愿礼物与生活改善优先，其次按想要程度
      const aGiftBonus = a.needType === "GIFT" ? 2 : a.needType === "UPGRADE" ? 1 : 0;
      const bGiftBonus = b.needType === "GIFT" ? 2 : b.needType === "UPGRADE" ? 1 : 0;
      return (
        getDesireWeight(b.desireLevel) +
        bGiftBonus -
        (getDesireWeight(a.desireLevel) + aGiftBonus)
      );
    })
    .slice(0, 8)
    .map((w) => ({
      ...w,
      meta: safeJsonParseObject<WishMeta>(w.meta, {}),
      images: safeJsonParseArray<string>(w.images),
      links: safeJsonParseArray<WishLink>(w.links),
    }));

  return NextResponse.json({ recommendations });
}
