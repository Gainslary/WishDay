"use client";

import React, { useState } from "react";
import { Lock, KeyRound, Sun, Moon } from "lucide-react";
import { useAuth } from "./auth-provider";
import { useTheme } from "./theme-provider";
import { useToast } from "./toast-provider";
import { BrandMark, WishdayCats } from "./illustrations";
import { Button, FieldLabel, Input, UserAvatar } from "./ui";

export function AuthScreen() {
  const { registrationStatus, refreshSession } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { showToast } = useToast();

  const canInit = registrationStatus?.canInitializeFirstUser ?? false;
  const canJoin = registrationStatus?.canJoinWithInvite ?? false;
  const demoEnabled = registrationStatus?.demoModeEnabled ?? false;

  const [tab, setTab] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [spaceName, setSpaceName] = useState("我们的小世界");
  const [setupKey, setSetupKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "登录失败");
        return;
      }
      showToast(`欢迎回家，${data.user.nickname}`);
      await refreshSession();
    } catch {
      setErrorMsg("网络异常，请重试");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          nickname,
          inviteCode: canInit ? undefined : inviteCode,
          spaceName: canInit ? spaceName : undefined,
          setupKey: setupKey || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "注册失败");
        return;
      }
      showToast(data.message || "加入成功");
      await refreshSession();
    } catch {
      setErrorMsg("网络异常，请重试");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoUsername: string) => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: demoUsername }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "演示账号不可用");
        return;
      }
      showToast(`已进入${data.nickname}的视角`);
      await refreshSession();
    } catch {
      setErrorMsg("演示登录失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col justify-between p-5 sm:px-8 sm:py-7">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BrandMark className="size-9" />
          <span className="text-lg font-bold tracking-wide">心愿有期</span>
          <span lang="en" className="text-base font-semibold text-terracotta">Wishday</span>
        </div>
        <button
          type="button"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          className="p-2.5 rounded-full text-ink-secondary hover:bg-soft hover:text-ink transition-colors cursor-pointer"
          aria-label="切换浅色或深色模式"
        >
          {resolvedTheme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </button>
      </header>

      <main className="w-full max-w-sm lg:max-w-5xl mx-auto my-5 sm:my-10 grid items-center gap-5 sm:gap-8 lg:grid-cols-[1fr_25rem] lg:gap-16 xl:gap-24">
        <div className="text-center">
          <WishdayCats className="w-44 sm:w-56 lg:w-full lg:max-w-[26rem] mx-auto" />
          <p className="hidden lg:block mt-5 font-note text-[26px] tracking-wider">
            每一个心愿，都有值得期待的日子
          </p>
        </div>

        <div className="sm:rounded-3xl sm:bg-surface sm:p-8 lg:p-10 sm:shadow-(--shadow-float)">
          <div className="mb-6 text-center lg:text-left">
            <h1 className="text-2xl lg:text-[28px] font-semibold tracking-wide">
              {tab === "login" ? "欢迎回家" : canInit ? "创建双人空间" : "加入伴侣的空间"}
            </h1>
            <p className="mt-2 font-note text-base text-ink-secondary lg:hidden">
              每一个心愿，都有值得期待的日子
            </p>
          </div>

          {(canInit || canJoin) && (
            <div className="flex p-1 rounded-xl bg-soft mb-6">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setErrorMsg(null);
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  tab === "login"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                账号登录
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setErrorMsg(null);
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  tab === "register"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {canInit ? "开启我们的空间" : "凭邀请码加入"}
              </button>
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="mb-4 px-3.5 py-2.5 rounded-xl bg-terracotta-soft border border-terracotta/25 text-xs text-terracotta leading-5">
              {errorMsg}
            </div>
          )}

          {tab === "login" ? (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <FieldLabel htmlFor="login-account">账号</FieldLabel>
                <Input
                  id="login-account"
                  className="h-11"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入账号"
                  autoComplete="username"
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="login-password">密码</FieldLabel>
                <Input
                  id="login-password"
                  className="h-11"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  autoComplete="current-password"
                  required
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="w-full mt-1 h-12 text-[15px] font-semibold"
                disabled={submitting}
              >
                <span>{submitting ? "正在进入..." : "进入我们的小世界"}</span>
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              {canInit ? (
                <div>
                  <FieldLabel hint="可随时在设置修改">空间名称</FieldLabel>
                  <Input
                    value={spaceName}
                    onChange={(e) => setSpaceName(e.target.value)}
                    placeholder="例如：阿言与小满的小世界"
                  />
                </div>
              ) : (
                <div>
                  <FieldLabel required hint="向已加入的伴侣获取">
                    伴侣邀请码
                  </FieldLabel>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-ink-tertiary absolute left-3.5 top-3" />
                    <Input
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="请输入 8 位邀请码"
                      className="pl-10 uppercase font-mono tracking-wider"
                      required
                    />
                  </div>
                </div>
              )}

              {registrationStatus?.requiresSetupKey && canInit && (
                <div>
                  <FieldLabel required>空间初始化口令</FieldLabel>
                  <Input
                    type="password"
                    value={setupKey}
                    onChange={(e) => setSetupKey(e.target.value)}
                    placeholder="管理员设置的初始化口令"
                    required
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel required>昵称</FieldLabel>
                  <Input
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="彼此对你的称呼"
                    required
                  />
                </div>
                <div>
                  <FieldLabel required>登录账号</FieldLabel>
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="字母或数字"
                    required
                  />
                </div>
              </div>

              <div>
                <FieldLabel required hint="至少 6 位">
                  设置密码
                </FieldLabel>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入至少 6 位密码"
                  required
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full text-[15px]"
                disabled={submitting}
              >
                <span>
                  {submitting
                    ? "正在创建..."
                    : canInit
                    ? "创建空间并生成伴侣邀请码"
                    : "验证邀请码并加入"}
                </span>
              </Button>
            </form>
          )}

          {demoEnabled && (
            <div className="mt-7">
              <p className="flex items-center gap-3 text-xs text-ink-tertiary before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
                体验演示账号
              </p>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => handleDemoLogin("ayan")}
                >
                  <UserAvatar src="/avatars/warm-tea.svg" name="" size="sm" className="size-6" />
                  阿言
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => handleDemoLogin("xiaoman")}
                >
                  <UserAvatar src="/avatars/warm-sun.svg" name="" size="sm" className="size-6" />
                  小满
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="flex items-center justify-center gap-1.5 text-xs text-ink-tertiary">
        <Lock className="size-3.5" />
        仅你和受邀的伴侣可以访问
      </footer>
    </div>
  );
}
