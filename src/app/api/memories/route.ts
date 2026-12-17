import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createMemorySchema } from "@/lib/validators";
import { safeJsonParseArray } from "@/lib/constants";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const rows = await prisma.memory.findMany({
    where: { spaceId: ctx.space.id },
    include: {
      author: { select: { id: true, nickname: true, avatarUrl: true } },
      wish: { select: { id: true, title: true, coverImage: true } },
    },
    orderBy: [{ achievedDate: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    memories: rows.map((m) => ({
      ...m,
      photos: safeJsonParseArray<string>(m.photos),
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
    const parsed = createMemorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请检查回忆内容" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.wishId) {
      const wish = await prisma.wish.findFirst({
        where: { id: d.wishId, spaceId: ctx.space.id },
      });
      if (!wish) {
        return NextResponse.json({ error: "关联心愿不存在" }, { status: 404 });
      }
      // 如果是本人标记实现并归档为回忆，自动把心愿状态置为 FULFILLED
      if (wish.ownerId === ctx.user.id && wish.status !== "FULFILLED") {
        await prisma.wish.update({
          where: { id: wish.id },
          data: { status: "FULFILLED", fulfilledAt: new Date() },
        });
      }
    }

    let resolvedOccasionTitle = d.occasionTitle ?? null;
    if (d.occasionId && !resolvedOccasionTitle) {
      const occ = await prisma.importantDate.findFirst({
        where: { id: d.occasionId, spaceId: ctx.space.id },
        select: { title: true },
      });
      resolvedOccasionTitle = occ?.title ?? null;
    }

    const memory = await prisma.memory.create({
      data: {
        spaceId: ctx.space.id,
        wishId: d.wishId ?? null,
        authorId: ctx.user.id,
        title: d.title,
        achievedDate: d.achievedDate,
        photos: JSON.stringify(d.photos),
        giverType: d.giverType,
        giverName:
          d.giverName ??
          (d.giverType === "SELF"
            ? ctx.user.nickname
            : d.giverType === "TOGETHER"
            ? "我们一起"
            : ctx.partner?.nickname ?? "伴侣"),
        occasionId: d.occasionId || null,
        occasionTitle: resolvedOccasionTitle,
        message: d.message ?? null,
        reflection: d.reflection ?? null,
      },
      include: {
        author: { select: { id: true, nickname: true, avatarUrl: true } },
        wish: { select: { id: true, title: true, coverImage: true } },
      },
    });

    return NextResponse.json(
      {
        memory: {
          ...memory,
          photos: safeJsonParseArray<string>(memory.photos),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "保存回忆失败" }, { status: 500 });
  }
}
