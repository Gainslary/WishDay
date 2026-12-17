import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createImportantDateSchema } from "@/lib/validators";
import { computeDateCountdown } from "@/lib/dates";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const rows = await prisma.importantDate.findMany({
    where: { spaceId: ctx.space.id },
    include: {
      relatedUser: {
        select: { id: true, nickname: true, avatarUrl: true },
      },
    },
  });

  const dates = rows
    .map((d) => ({
      ...d,
      countdown: computeDateCountdown(d.dateStr, d.isRecurring),
    }))
    .sort((a, b) => {
      if (a.countdown.isPastOneTime && !b.countdown.isPastOneTime) return 1;
      if (!a.countdown.isPastOneTime && b.countdown.isPastOneTime) return -1;
      return a.countdown.daysLeft - b.countdown.daysLeft;
    });

  return NextResponse.json({ dates });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createImportantDateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请检查日期信息" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const item = await prisma.importantDate.create({
      data: {
        spaceId: ctx.space.id,
        creatorId: ctx.user.id,
        title: d.title,
        dateStr: d.dateStr,
        type: d.type,
        isRecurring: d.isRecurring,
        relatedUserId: d.relatedUserId || null,
        budgetHint: d.budgetHint ?? null,
        notes: d.notes ?? null,
      },
      include: {
        relatedUser: { select: { id: true, nickname: true, avatarUrl: true } },
      },
    });

    return NextResponse.json(
      {
        date: {
          ...item,
          countdown: computeDateCountdown(item.dateStr, item.isRecurring),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "创建重要日期失败" }, { status: 500 });
  }
}
