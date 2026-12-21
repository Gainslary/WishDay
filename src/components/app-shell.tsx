"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Sparkles,
  HeartHandshake,
  ShoppingBag,
  Lock,
  CalendarHeart,
  BookOpen,
  Plus,
  Sun,
  Moon,
  ArrowLeftRight,
} from "lucide-react";
import { useAuth } from "./auth-provider";
import { useTheme } from "./theme-provider";
import { useToast } from "./toast-provider";
import { AuthScreen } from "./auth-screen";
import { BrandMark } from "./illustrations";
import { Button, UserAvatar } from "./ui";
import { WishFormModal } from "./wish-form-modal";
import { cn } from "@/lib/utils";

const DESKTOP_NAV = [
  { href: "/", label: "小世界" },
  { href: "/wishes", label: "我的心愿" },
  { href: "/partner", label: "TA 的心愿" },
  { href: "/shared", label: "共同生活" },
  { href: "/secret", label: "秘密送礼" },
  { href: "/dates", label: "日期" },
  { href: "/memories", label: "回忆" },
];

const MOBILE_BOTTOM_NAV = [
  { href: "/", label: "小世界", icon: Home },
  { href: "/wishes", label: "我的", icon: Sparkles },
  { href: "/partner", label: "TA 的", icon: HeartHandshake },
  { href: "/shared", label: "共同", icon: ShoppingBag },
  { href: "/secret", label: "秘密", icon: Lock },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { loading, authenticated, user, partner, registrationStatus, refreshSession } =
    useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { showToast } = useToast();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [switchingDemo, setSwitchingDemo] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <BrandMark className="w-10 h-10 animate-pulse" />
          <p className="text-sm text-ink-secondary">正在打开你们的小世界...</p>
        </div>
      </div>
    );
  }

  if (!authenticated || !user) {
    return <AuthScreen />;
  }

  const handleQuickDemoSwitch = async () => {
    if (!registrationStatus?.demoModeEnabled) return;
    const targetUsername = user.username === "ayan" ? "xiaoman" : "ayan";
    setSwitchingDemo(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: targetUsername }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`已切换为「${data.nickname}」视角`);
        await refreshSession();
        window.dispatchEvent(new CustomEvent("wishday:refresh"));
      }
    } finally {
      setSwitchingDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* 桌面端顶部栏 */}
      <header className="sticky top-0 z-30 border-b border-line/75 bg-surface/95 backdrop-blur-md">
        <div className="max-w-[1248px] mx-auto px-4 sm:px-6 h-15 sm:h-[72px] flex items-center justify-between gap-1">
          <div className="flex items-center gap-7 xl:gap-12 min-w-0">
            <Link
              href="/"
              aria-label="心愿有期"
              className="flex items-center gap-1.5 shrink-0 rounded-lg"
            >
              <BrandMark className="size-8 sm:size-9" />
              <span className="font-bold text-base sm:text-lg tracking-wide whitespace-nowrap max-[350px]:hidden">
                心愿有期
              </span>
            </Link>

            <nav aria-label="主导航" className="hidden lg:flex items-center gap-5 xl:gap-8">
              {DESKTOP_NAV.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative py-2 text-sm xl:text-[15px] transition-colors whitespace-nowrap",
                      active
                        ? "font-semibold text-terracotta after:absolute after:-bottom-0.5 after:left-1/2 after:-translate-x-1/2 after:w-5 after:h-[3px] after:rounded-full after:bg-current"
                        : "text-ink-secondary hover:text-ink"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
            {/* 移动端顶部直达回忆和日期 */}
            <div className="flex lg:hidden items-center">
              <Link
                href="/dates"
                className={cn(
                  "p-2 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap",
                  pathname === "/dates"
                    ? "bg-soft text-terracotta"
                    : "text-ink-secondary hover:bg-soft"
                )}
                aria-label="重要日期"
              >
                <CalendarHeart className="size-[18px]" />
                <span className="hidden sm:inline">日期</span>
              </Link>
              <Link
                href="/memories"
                className={cn(
                  "p-2 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap",
                  pathname === "/memories"
                    ? "bg-soft text-terracotta"
                    : "text-ink-secondary hover:bg-soft"
                )}
                aria-label="我们的回忆"
              >
                <BookOpen className="size-[18px]" />
                <span className="hidden sm:inline">回忆</span>
              </Link>
            </div>

            {registrationStatus?.demoModeEnabled &&
              (user.username === "ayan" || user.username === "xiaoman") && (
                <button
                  type="button"
                  onClick={handleQuickDemoSwitch}
                  disabled={switchingDemo}
                  className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs text-ink-secondary hover:bg-soft hover:text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="切换演示账号对比各自看到的秘密送礼与心愿视角"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-terracotta shrink-0" />
                  <span>切至{partner?.nickname || "伴侣"}</span>
                </button>
              )}

            <Button
              type="button"
              size="sm"
              aria-label="记心愿"
              onClick={() => setQuickAddOpen(true)}
              className="size-9 sm:w-auto px-0 sm:px-4 sm:text-sm rounded-full sm:rounded-xl mx-1"
            >
              <Plus className="size-[18px]" />
              <span className="hidden sm:inline">记心愿</span>
            </Button>

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="size-9 rounded-full text-ink-secondary hover:text-ink hover:bg-soft flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="切换浅色或深色主题"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="size-[18px]" />
              ) : (
                <Moon className="size-[18px]" />
              )}
            </button>

            <Link
              href="/settings"
              className={cn(
                "flex items-center gap-2 p-1 md:pr-2 rounded-full transition-colors shrink-0",
                pathname === "/settings"
                  ? "bg-soft ring-1 ring-line-strong"
                  : "hover:bg-soft"
              )}
              aria-label="个人设置"
              title="个人设置"
            >
              <UserAvatar src={user.avatarUrl} name={user.nickname} size="sm" className="sm:size-8" />
              <span className="text-sm font-medium text-ink hidden md:inline max-w-[64px] truncate">
                {user.nickname}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* 主内容区（移动端底部预留导航安全区） */}
      <main className="flex-1 max-w-[1248px] w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-24 lg:pb-12">
        {children}
      </main>

      {/* 移动端原生 App 风格底部导航 */}
      <nav
        aria-label="移动端导航"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl transition-colors",
                  active
                    ? item.href === "/secret"
                      ? "text-secret"
                      : "text-terracotta"
                    : "text-ink-tertiary hover:text-ink"
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <WishFormModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onSaved={() => {
          window.dispatchEvent(new CustomEvent("wishday:refresh"));
        }}
      />
    </div>
  );
}
