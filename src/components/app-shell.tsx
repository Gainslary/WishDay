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
  Settings,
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
  { href: "/", label: "小世界", icon: Home },
  { href: "/wishes", label: "我的心愿", icon: Sparkles },
  { href: "/partner", label: "TA 的心愿", icon: HeartHandshake },
  { href: "/shared", label: "共同生活", icon: ShoppingBag },
  { href: "/secret", label: "秘密送礼", icon: Lock },
  { href: "/dates", label: "日期", icon: CalendarHeart },
  { href: "/memories", label: "回忆", icon: BookOpen },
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
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-4 xl:gap-6 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50 rounded-xl"
            >
              <BrandMark className="w-8 h-8" />
              <div className="leading-tight">
                <span className="font-semibold text-base text-ink block whitespace-nowrap">
                  心愿有期
                </span>
                <span className="text-[11px] text-ink-tertiary hidden xl:block">
                  Wishday
                </span>
              </div>
            </Link>

            <nav
              aria-label="主导航"
              className="hidden lg:flex items-center gap-0.5 xl:gap-1"
            >
              {DESKTOP_NAV.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "px-2.5 xl:px-3 py-1.5 rounded-xl text-[13px] xl:text-sm font-medium flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap shrink-0",
                      active
                        ? item.href === "/secret"
                          ? "bg-secret-soft text-secret"
                          : "bg-soft text-ink"
                        : "text-ink-secondary hover:text-ink hover:bg-soft/60"
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0",
                        active && item.href === "/secret"
                          ? "text-secret"
                          : active
                          ? "text-terracotta"
                          : ""
                      )}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* 移动端顶部直达回忆和日期 */}
            <div className="flex lg:hidden items-center gap-1">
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
                <CalendarHeart className="w-4 h-4" />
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
                <BookOpen className="w-4 h-4" />
                <span className="hidden sm:inline">回忆</span>
              </Link>
            </div>

            {registrationStatus?.demoModeEnabled &&
              (user.username === "ayan" || user.username === "xiaoman") && (
                <button
                  type="button"
                  onClick={handleQuickDemoSwitch}
                  disabled={switchingDemo}
                  className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 xl:px-3 rounded-xl bg-soft border border-line text-xs text-ink-secondary hover:text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="切换演示账号对比各自看到的秘密送礼与心愿视角"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-terracotta shrink-0" />
                  <span>切至{partner?.nickname || "伴侣"}</span>
                </button>
              )}

            <Button
              type="button"
              size="sm"
              onClick={() => setQuickAddOpen(true)}
              className="h-9 px-3 sm:px-3.5 rounded-xl"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">记心愿</span>
            </Button>

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="w-9 h-9 rounded-xl border border-line bg-surface text-ink-secondary hover:text-ink flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="切换浅色或深色主题"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <Link
              href="/settings"
              className={cn(
                "flex items-center gap-1.5 p-1 md:pl-1 md:pr-2.5 rounded-full border transition-colors shrink-0",
                pathname === "/settings"
                  ? "bg-soft border-line-strong"
                  : "bg-surface border-line hover:bg-soft"
              )}
              aria-label="个人设置"
            >
              <UserAvatar src={user.avatarUrl} name={user.nickname} size="sm" />
              <span className="text-xs font-medium text-ink hidden md:inline max-w-[64px] truncate">
                {user.nickname}
              </span>
              <Settings className="w-3.5 h-3.5 text-ink-tertiary hidden md:inline" />
            </Link>
          </div>
        </div>
      </header>

      {/* 主内容区（移动端底部预留导航安全区） */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-12">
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
