import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { generateInviteCode, getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateSettingsSchema = z.object({
  nickname: z.string().trim().min(1).max(30).optional(),
  avatarUrl: z.string().trim().max(500).nullable().optional(),
  birthday: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal("")),
  bio: z.string().trim().max(160).nullable().optional(),
  themePreference: z.enum(["light", "dark", "system"]).optional(),
  spaceName: z.string().trim().min(1).max(40).optional(),
  anniversaryDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal("")),
  loveDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal("")),
  regenerateInviteCode: z.boolean().optional(),
  bindInviteCode: z.string().trim().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).max(72).optional(),
});

export async function PATCH(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "设置参数格式有误" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // 密码修改校验
    let nextPasswordHash: string | undefined;
    if (d.newPassword) {
      if (!d.currentPassword) {
        return NextResponse.json({ error: "请先输入当前密码" }, { status: 400 });
      }
      const userRow = await prisma.user.findUnique({
        where: { id: ctx.user.id },
        select: { passwordHash: true },
      });
      const ok = userRow && (await bcrypt.compare(d.currentPassword, userRow.passwordHash));
      if (!ok) {
        return NextResponse.json({ error: "当前密码不正确" }, { status: 400 });
      }
      nextPasswordHash = await bcrypt.hash(d.newPassword, 10);
    }

    // 如果未绑定空间但提交了 bindInviteCode，执行绑定
    if (d.bindInviteCode && !ctx.space) {
      const targetSpace = await prisma.coupleSpace.findUnique({
        where: { inviteCode: d.bindInviteCode.toUpperCase() },
        include: { _count: { select: { members: true } } },
      });
      if (!targetSpace) {
        return NextResponse.json({ error: "邀请码无效" }, { status: 404 });
      }
      if (targetSpace._count.members >= 2) {
        return NextResponse.json({ error: "该空间已有两位成员" }, { status: 403 });
      }
      await prisma.user.update({
        where: { id: ctx.user.id },
        data: { spaceId: targetSpace.id },
      });
    }

    await prisma.user.update({
      where: { id: ctx.user.id },
      data: {
        ...(d.nickname !== undefined && { nickname: d.nickname }),
        ...(d.avatarUrl !== undefined && { avatarUrl: d.avatarUrl }),
        ...(d.birthday !== undefined && { birthday: d.birthday || null }),
        ...(d.bio !== undefined && { bio: d.bio }),
        ...(d.themePreference !== undefined && { themePreference: d.themePreference }),
        ...(nextPasswordHash && { passwordHash: nextPasswordHash }),
      },
    });

    if (ctx.space) {
      const newCode = d.regenerateInviteCode ? generateInviteCode() : undefined;
      if (
        d.spaceName !== undefined ||
        d.anniversaryDate !== undefined ||
        d.loveDate !== undefined ||
        newCode
      ) {
        await prisma.coupleSpace.update({
          where: { id: ctx.space.id },
          data: {
            ...(d.spaceName !== undefined && { spaceName: undefined, name: d.spaceName }),
            ...(d.anniversaryDate !== undefined && {
              anniversaryDate: d.anniversaryDate || null,
            }),
            ...(d.loveDate !== undefined && { loveDate: d.loveDate || null }),
            ...(newCode && { inviteCode: newCode }),
          },
        });
      }

      // 若更新了个人生日且空间内尚无自己的生日重要日期，或更新关联生日日期
      if (d.birthday) {
        const existingBday = await prisma.importantDate.findFirst({
          where: {
            spaceId: ctx.space.id,
            type: "BIRTHDAY",
            relatedUserId: ctx.user.id,
          },
        });
        const displayName = d.nickname ?? ctx.user.nickname;
        if (existingBday) {
          await prisma.importantDate.update({
            where: { id: existingBday.id },
            data: { dateStr: d.birthday, title: `${displayName}的生日` },
          });
        } else {
          await prisma.importantDate.create({
            data: {
              spaceId: ctx.space.id,
              creatorId: ctx.user.id,
              title: `${displayName}的生日`,
              dateStr: d.birthday,
              type: "BIRTHDAY",
              isRecurring: true,
              relatedUserId: ctx.user.id,
            },
          });
        }
      }
    }

    const updated = await getAuthContext();
    return NextResponse.json({
      ok: true,
      user: updated?.user,
      partner: updated?.partner,
      space: updated?.space,
    });
  } catch {
    return NextResponse.json({ error: "保存设置失败" }, { status: 500 });
  }
}
