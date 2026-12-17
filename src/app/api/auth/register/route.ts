import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateInviteCode, setSessionCookie, signSessionToken } from "@/lib/auth";
import { BUILTIN_AVATARS } from "@/lib/constants";

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, "账号至少需要 2 个字符")
    .max(32, "账号不能超过 32 个字符")
    .regex(/^[a-zA-Z0-9_.-]+$/, "账号仅支持字母、数字、下划线和点"),
  password: z.string().min(6, "密码至少需要 6 位").max(72),
  nickname: z.string().trim().min(1, "请填写你的昵称").max(30),
  inviteCode: z.string().trim().optional(),
  setupKey: z.string().trim().optional(),
  spaceName: z.string().trim().max(40).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请检查填写信息" },
        { status: 400 }
      );
    }

    const username = parsed.data.username.toLowerCase();
    const { password, nickname, inviteCode, setupKey, spaceName } = parsed.data;

    const existingUser = await prisma.user.findUnique({ where: { username } });
    if (existingUser) {
      return NextResponse.json(
        { error: "该账号已被使用，请换一个" },
        { status: 409 }
      );
    }

    const totalUsers = await prisma.user.count();
    const passwordHash = await bcrypt.hash(password, 10);

    // 情况一：系统尚无任何用户，首位用户初始化唯一私密空间
    if (totalUsers === 0) {
      const requiredSetupKey = process.env.SETUP_ACCESS_KEY;
      if (requiredSetupKey && setupKey !== requiredSetupKey) {
        return NextResponse.json(
          { error: "空间初始化口令不正确" },
          { status: 403 }
        );
      }

      const newInviteCode = generateInviteCode();
      const user = await prisma.$transaction(async (tx) => {
        const space = await tx.coupleSpace.create({
          data: {
            name: spaceName?.trim() || "我们的小世界",
            inviteCode: newInviteCode,
          },
        });
        return tx.user.create({
          data: {
            username,
            passwordHash,
            nickname,
            avatarUrl: BUILTIN_AVATARS[0],
            spaceId: space.id,
          },
        });
      });

      const token = await signSessionToken({
        userId: user.id,
        username: user.username,
      });
      await setSessionCookie(token);

      return NextResponse.json({
        ok: true,
        inviteCode: newInviteCode,
        message: "空间已创建，把邀请码分享给另一半即可加入",
      });
    }

    // 情况二：系统已有用户，必须凭有效伴侣邀请码加入，且空间成员上限严格为 2 人
    if (!inviteCode) {
      return NextResponse.json(
        { error: "本应用不开放公开注册，请输入伴侣提供的邀请码加入" },
        { status: 403 }
      );
    }

    const targetSpace = await prisma.coupleSpace.findUnique({
      where: { inviteCode: inviteCode.toUpperCase() },
      include: { _count: { select: { members: true } } },
    });

    if (!targetSpace) {
      return NextResponse.json(
        { error: "邀请码无效或已刷新，请向伴侣确认最新邀请码" },
        { status: 403 }
      );
    }

    if (targetSpace._count.members >= 2) {
      return NextResponse.json(
        { error: "该私密空间已满两位成员，不允许新账号加入" },
        { status: 403 }
      );
    }

    const user = await prisma.user.create({
      data: {
        username,
        passwordHash,
        nickname,
        avatarUrl: BUILTIN_AVATARS[1],
        spaceId: targetSpace.id,
      },
    });

    const token = await signSessionToken({
      userId: user.id,
      username: user.username,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      ok: true,
      message: "欢迎来到你们的小世界",
    });
  } catch {
    return NextResponse.json(
      { error: "注册失败，请稍后重试" },
      { status: 500 }
    );
  }
}
