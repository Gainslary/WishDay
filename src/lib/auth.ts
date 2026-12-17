import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "wishday_session";

function getSecretKey(): Uint8Array {
  const raw = process.env.AUTH_SECRET;
  if (!raw || raw.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("环境变量 AUTH_SECRET 未配置或长度不足 16 位，拒绝启动会话服务");
    }
    // 仅开发阶段未设 env 时派生一次性进程级随机密钥，绝不硬编码固定密钥
    const g = globalThis as unknown as { __wishdayDevSecret?: string };
    if (!g.__wishdayDevSecret) {
      g.__wishdayDevSecret = crypto.randomBytes(32).toString("hex");
    }
    return new TextEncoder().encode(g.__wishdayDevSecret);
  }
  return new TextEncoder().encode(raw);
}

export interface SessionPayload {
  userId: string;
  username: string;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    sub: payload.userId,
    username: payload.username,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || typeof payload.username !== "string") return null;
    return {
      userId: payload.sub,
      username: payload.username,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface SafeUser {
  id: string;
  username: string;
  nickname: string;
  avatarUrl: string | null;
  birthday: string | null;
  bio: string | null;
  themePreference: string;
  spaceId: string | null;
  createdAt: Date;
}

export interface AuthContext {
  user: SafeUser;
  partner: SafeUser | null;
  space: {
    id: string;
    name: string;
    inviteCode: string;
    anniversaryDate: string | null;
    loveDate: string | null;
  } | null;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const userRecord = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      username: true,
      nickname: true,
      avatarUrl: true,
      birthday: true,
      bio: true,
      themePreference: true,
      spaceId: true,
      createdAt: true,
      space: {
        select: {
          id: true,
          name: true,
          inviteCode: true,
          anniversaryDate: true,
          loveDate: true,
          members: {
            select: {
              id: true,
              username: true,
              nickname: true,
              avatarUrl: true,
              birthday: true,
              bio: true,
              themePreference: true,
              spaceId: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });

  if (!userRecord) return null;

  const { space, ...user } = userRecord;
  const partner =
    space?.members.find((m) => m.id !== user.id) ?? null;

  return {
    user,
    partner,
    space: space
      ? {
          id: space.id,
          name: space.name,
          inviteCode: space.inviteCode,
          anniversaryDate: space.anniversaryDate,
          loveDate: space.loveDate,
        }
      : null,
  };
}

export function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}
