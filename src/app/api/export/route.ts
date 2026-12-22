import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { safeJsonParseArray, safeJsonParseObject, type WishMeta, type WishLink } from "@/lib/constants";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const [myWishes, partnerWishes, sharedItems, importantDates, memories, mySecretGifts] =
    await Promise.all([
      prisma.wish.findMany({
        where: { spaceId: ctx.space.id, ownerId: ctx.user.id },
        orderBy: { createdAt: "desc" },
      }),
      ctx.partner
        ? prisma.wish.findMany({
            where: {
              spaceId: ctx.space.id,
              ownerId: ctx.partner.id,
              visibility: "PARTNER",
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      prisma.sharedItem.findMany({
        where: { spaceId: ctx.space.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.importantDate.findMany({
        where: { spaceId: ctx.space.id },
        orderBy: { dateStr: "asc" },
      }),
      prisma.memory.findMany({
        where: { spaceId: ctx.space.id },
        orderBy: { achievedDate: "desc" },
      }),
      // 严禁导出伴侣的秘密送礼计划，仅导出当前用户自己创建的
      prisma.secretGiftPlan.findMany({
        where: { spaceId: ctx.space.id, giverId: ctx.user.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    exportedBy: ctx.user.username,
    space: {
      name: ctx.space.name,
      anniversaryDate: ctx.space.anniversaryDate,
      loveDate: ctx.space.loveDate,
    },
    myWishes: myWishes.map((w) => ({
      ...w,
      meta: safeJsonParseObject<WishMeta>(w.meta, {}),
      images: safeJsonParseArray<string>(w.images),
      links: safeJsonParseArray<WishLink>(w.links),
    })),
    partnerWishes: partnerWishes.map((w) => ({
      ...w,
      meta: safeJsonParseObject<WishMeta>(w.meta, {}),
      images: safeJsonParseArray<string>(w.images),
      links: safeJsonParseArray<WishLink>(w.links),
    })),
    sharedItems,
    importantDates,
    memories: memories.map((m) => ({
      ...m,
      photos: safeJsonParseArray<string>(m.photos),
    })),
    mySecretGifts,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="wishday-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
