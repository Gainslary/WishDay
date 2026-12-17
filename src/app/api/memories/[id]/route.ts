import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.memory.findFirst({
    where: { id, spaceId: ctx.space.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "回忆记录不存在" }, { status: 404 });
  }
  if (existing.authorId !== ctx.user.id) {
    return NextResponse.json({ error: "仅创建者可删除该条回忆" }, { status: 403 });
  }

  await prisma.memory.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
