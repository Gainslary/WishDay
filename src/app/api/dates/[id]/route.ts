import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateImportantDateSchema } from "@/lib/validators";
import { computeDateCountdown } from "@/lib/dates";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.importantDate.findFirst({
    where: { id, spaceId: ctx.space.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "日期不存在" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = updateImportantDateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "参数无效" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const item = await prisma.importantDate.update({
      where: { id: existing.id },
      data: {
        ...(d.title !== undefined && { title: d.title }),
        ...(d.dateStr !== undefined && { dateStr: d.dateStr }),
        ...(d.type !== undefined && { type: d.type }),
        ...(d.isRecurring !== undefined && { isRecurring: d.isRecurring }),
        ...(d.relatedUserId !== undefined && { relatedUserId: d.relatedUserId || null }),
        ...(d.budgetHint !== undefined && { budgetHint: d.budgetHint }),
        ...(d.notes !== undefined && { notes: d.notes }),
      },
      include: {
        relatedUser: { select: { id: true, nickname: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({
      date: {
        ...item,
        countdown: computeDateCountdown(item.dateStr, item.isRecurring),
      },
    });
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
  const existing = await prisma.importantDate.findFirst({
    where: { id, spaceId: ctx.space.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "日期不存在" }, { status: 404 });
  }

  await prisma.importantDate.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
