"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Lock, ArrowRight, KeyRound, Sparkles, Sun, Moon } from "lucide-react";
import { useAuth } from "./auth-provider";
import { useTheme } from "./theme-provider";
import { useToast } from "./toast-provider";
import { BrandMark } from "./illustrations";
import { Button, FieldLabel, Input } from "./ui";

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
    <div className="min-h-screen bg-canvas flex flex-col justify-between px-4 py-6 sm:px-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandMark className="w-8 h-8" />
          <div>
            <span className="font-semibold text-base tracking-tight text-ink">
              心愿有期
            </span>
            <span className="text-xs text-ink-tertiary ml-2">Wishday</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          className="p-2 rounded-xl border border-line bg-surface text-ink-secondary hover:text-ink transition-colors"
          aria-label="切换浅色或深色模式"
        >
          {resolvedTheme === "dark" ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>

      <main className="max-w-md w-full mx-auto my-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="card-surface rounded-2xl p-6 sm:p-8"
        >
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-soft text-ink-secondary text-xs mb-3">
              <Lock className="w-3 h-3 text-terracotta" />
              <span>双人私密空间 · 不开放公开注册</span>
            </div>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">
              每一个心愿，都有值得期待的日子
            </h1>
            <p className="text-sm text-ink-secondary mt-2 leading-6">
              记录日常想要的小物，在彼此的生日与纪念日悄悄准备惊喜，把实现的心愿存成生活回忆。
            </p>
          </div>

          {(canInit || canJoin) && (
            <div className="flex p-1 rounded-xl bg-soft border border-line mb-6">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setErrorMsg(null);
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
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
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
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
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-terracotta-soft border border-terracotta/25 text-xs text-terracotta leading-5">
              {errorMsg}
            </div>
          )}

          {tab === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <FieldLabel required>账号</FieldLabel>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入你的登录账号"
                  autoComplete="username"
                  required
                />
              </div>
              <div>
                <FieldLabel required>密码</FieldLabel>
                <Input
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
                className="w-full"
                disabled={submitting}
              >
                <span>{submitting ? "正在进入..." : "进入我们的小世界"}</span>
                <ArrowRight className="w-4 h-4" />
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
                className="w-full"
                disabled={submitting}
              >
                <span>
                  {submitting
                    ? "正在创建..."
                    : canInit
                    ? "创建空间并生成伴侣邀请码"
                    : "验证邀请码并加入"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          )}

          {demoEnabled && (
            <div className="mt-6 pt-5 border-t border-line">
              <div className="flex items-center gap-1.5 text-xs text-ink-secondary mb-3">
                <Sparkles className="w-3.5 h-3.5 text-terracotta" />
                <span>演示体验入口（快速对比双人独立视角与秘密送礼隔离）</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin("ayan")}
                >
                  以「阿言」登录
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleDemoLogin("xiaoman")}
                >
                  以「小满」登录
                </Button>
              </div>
            </div>
          )}
        </motion.div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-ink-tertiary">
        心愿有期 Wishday · 仅限受邀伴侣访问的私人空间
      </footer>
    </div>
  );
}
