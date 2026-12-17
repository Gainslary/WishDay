import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const ctx = await getAuthContext();
  const userCount = await prisma.user.count();
  const space = await prisma.coupleSpace.findFirst({
    select: {
      id: true,
      _count: { select: { members: true } },
    },
  });

  const registrationStatus = {
    hasUsers: userCount > 0,
    canInitializeFirstUser: userCount === 0,
    canJoinWithInvite: Boolean(space && space._count.members < 2),
    demoModeEnabled: process.env.NEXT_PUBLIC_DEMO_MODE === "true",
    requiresSetupKey: Boolean(process.env.SETUP_ACCESS_KEY),
  };

  if (!ctx) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      partner: null,
      space: null,
      registrationStatus,
    });
  }

  return NextResponse.json({
    authenticated: true,
    user: ctx.user,
    partner: ctx.partner,
    space: ctx.space,
    registrationStatus,
  });
}
