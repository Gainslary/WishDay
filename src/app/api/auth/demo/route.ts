import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, signSessionToken } from "@/lib/auth";

const demoSchema = z.object({
  username: z.string().trim().min(1),
});

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
    return NextResponse.json(
      { error: "演示快捷登录已关闭" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = demoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "参数无效" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { username: parsed.data.username.toLowerCase() },
    });

    if (!user) {
      return NextResponse.json(
        { error: "演示账号不存在，请先初始化演示数据" },
        { status: 404 }
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      username: user.username,
    });
    await setSessionCookie(token);

    return NextResponse.json({ ok: true, nickname: user.nickname });
  } catch {
    return NextResponse.json({ error: "切换失败" }, { status: 500 });
  }
}
