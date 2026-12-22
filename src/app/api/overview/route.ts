import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeDateCountdown } from "@/lib/dates";
import { getTimeGreeting, safeJsonParseArray, safeJsonParseObject, type WishMeta, type WishLink } from "@/lib/constants";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const [myLatestWishes, partnerLatestWishes, pendingSharedItems, dates, recentMemories] =
    await Promise.all([
      prisma.wish.findMany({
        where: {
          spaceId: ctx.space.id,
          ownerId: ctx.user.id,
          status: "WISHING",
        },
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
      ctx.partner
        ? prisma.wish.findMany({
            where: {
              spaceId: ctx.space.id,
              ownerId: ctx.partner.id,
              visibility: "PARTNER",
              status: "WISHING",
            },
            orderBy: { createdAt: "desc" },
            take: 4,
          })
        : Promise.resolve([]),
      prisma.sharedItem.findMany({
        where: {
          spaceId: ctx.space.id,
          status: { in: ["PENDING", "SAVING"] },
        },
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
      prisma.importantDate.findMany({
        where: { spaceId: ctx.space.id },
      }),
      prisma.memory.findMany({
        where: { spaceId: ctx.space.id },
        include: {
          author: { select: { id: true, nickname: true, avatarUrl: true } },
        },
        orderBy: [{ achievedDate: "desc" }, { createdAt: "desc" }],
        take: 3,
      }),
    ]);

  const upcomingDates = dates
    .map((d) => ({
      ...d,
      countdown: computeDateCountdown(d.dateStr, d.isRecurring),
    }))
    .filter((d) => !d.countdown.isPastOneTime)
    .sort((a, b) => a.countdown.daysLeft - b.countdown.daysLeft);

  return NextResponse.json({
    greeting: getTimeGreeting(),
    user: ctx.user,
    partner: ctx.partner,
    space: ctx.space,
    nextDate: upcomingDates[0] ?? null,
    upcomingDates: upcomingDates.slice(0, 4),
    myLatestWishes: myLatestWishes.map((w) => ({
      ...w,
      meta: safeJsonParseObject<WishMeta>(w.meta, {}),
      images: safeJsonParseArray<string>(w.images),
      links: safeJsonParseArray<WishLink>(w.links),
    })),
    partnerLatestWishes: partnerLatestWishes.map((w) => ({
      ...w,
      meta: safeJsonParseObject<WishMeta>(w.meta, {}),
      images: safeJsonParseArray<string>(w.images),
      links: safeJsonParseArray<WishLink>(w.links),
    })),
    pendingSharedItems,
    recentMemories: recentMemories.map((m) => ({
      ...m,
      photos: safeJsonParseArray<string>(m.photos),
    })),
  });
}
