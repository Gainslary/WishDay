import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateSharedItemSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.sharedItem.findFirst({
    where: { id, spaceId: ctx.space.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "项目不存在" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = updateSharedItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "参数无效" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const item = await prisma.sharedItem.update({
      where: { id: existing.id },
      data: {
        ...(d.title !== undefined && { title: d.title }),
        ...(d.imageUrl !== undefined && { imageUrl: d.imageUrl }),
        ...(d.category !== undefined && { category: d.category }),
        ...(d.estimatedBudget !== undefined && { estimatedBudget: d.estimatedBudget }),
        ...(d.actualSpend !== undefined && { actualSpend: d.actualSpend }),
        ...(d.purchaseUrl !== undefined && { purchaseUrl: d.purchaseUrl }),
        ...(d.priority !== undefined && { priority: d.priority }),
        ...(d.status !== undefined && {
          status: d.status,
          completedAt: d.status === "COMPLETED" ? existing.completedAt ?? new Date() : null,
        }),
        ...(d.notes !== undefined && { notes: d.notes }),
      },
      include: {
        creator: { select: { id: true, nickname: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ item });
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
  const existing = await prisma.sharedItem.findFirst({
    where: { id, spaceId: ctx.space.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "项目不存在" }, { status: 404 });
  }

  await prisma.sharedItem.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
