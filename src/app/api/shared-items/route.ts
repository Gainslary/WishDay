import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSharedItemSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");

  const items = await prisma.sharedItem.findMany({
    where: {
      spaceId: ctx.space.id,
      ...(status && status !== "ALL" ? { status } : {}),
      ...(category && category !== "ALL" ? { category } : {}),
    },
    include: {
      creator: {
        select: { id: true, nickname: true, avatarUrl: true },
      },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createSharedItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请检查填写信息" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const item = await prisma.sharedItem.create({
      data: {
        spaceId: ctx.space.id,
        creatorId: ctx.user.id,
        title: d.title,
        imageUrl: d.imageUrl ?? null,
        category: d.category,
        estimatedBudget: d.estimatedBudget ?? null,
        actualSpend: d.actualSpend ?? null,
        purchaseUrl: d.purchaseUrl ?? null,
        priority: d.priority,
        status: d.status,
        notes: d.notes ?? null,
        completedAt: d.status === "COMPLETED" ? new Date() : null,
      },
      include: {
        creator: { select: { id: true, nickname: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "创建失败" }, { status: 500 });
  }
}
