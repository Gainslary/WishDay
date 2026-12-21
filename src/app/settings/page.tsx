"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  Upload,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useTheme, type ThemeMode } from "@/components/theme-provider";
import { useToast } from "@/components/toast-provider";
import {
  Badge,
  Button,
  FieldLabel,
  Input,
  UserAvatar,
} from "@/components/ui";
import { BUILTIN_AVATARS } from "@/lib/constants";

export default function SettingsPage() {
  const { user, partner, space, refreshSession, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [nickname, setNickname] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [birthday, setBirthday] = useState("");
  const [bio, setBio] = useState("");

  const [spaceName, setSpaceName] = useState("");
  const [anniversaryDate, setAnniversaryDate] = useState("");
  const [loveDate, setLoveDate] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [copied, setCopied] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSpace, setSavingSpace] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (user) {
      setNickname(user.nickname);
      setAvatarUrl(user.avatarUrl ?? "");
      setBirthday(user.birthday ?? "");
      setBio(user.bio ?? "");
    }
    if (space) {
      setSpaceName(space.name);
      setAnniversaryDate(space.anniversaryDate ?? "");
      setLoveDate(space.loveDate ?? "");
    }
  }, [user, space]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scope", "SPACE");
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      setAvatarUrl(data.url);
      showToast("头像已上传，点击保存资料即可生效");
    } else {
      showToast(data.error || "头像上传失败", "error");
    }
    e.target.value = "";
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: nickname.trim(),
          avatarUrl: avatarUrl || null,
          birthday: birthday || null,
          bio: bio.trim() || null,
          themePreference: theme,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "保存失败", "error");
        return;
      }
      showToast("个人资料已更新");
      await refreshSession();
    } finally {
      setSavingProfile(false);
    }
  };

  const saveSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSpace(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spaceName: spaceName.trim(),
          anniversaryDate: anniversaryDate || null,
          loveDate: loveDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "保存失败", "error");
        return;
      }
      showToast("空间与纪念日设置已更新");
      await refreshSession();
    } finally {
      setSavingSpace(false);
    }
  };

  const regenerateInviteCode = async () => {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ regenerateInviteCode: true }),
    });
    if (res.ok) {
      showToast("已生成新的伴侣邀请码");
      await refreshSession();
    }
  };

  const copyCode = async () => {
    if (!space?.inviteCode) return;
    await navigator.clipboard.writeText(space.inviteCode);
    setCopied(true);
    showToast("邀请码已复制到剪贴板");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleThemeSelect = async (mode: ThemeMode) => {
    setTheme(mode);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ themePreference: mode }),
    });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) return;
    setSavingPwd(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "修改密码失败", "error");
        return;
      }
      showToast("密码已修改成功");
      setCurrentPassword("");
      setNewPassword("");
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-ink tracking-tight">设置</h1>
          <p className="text-sm text-ink-secondary mt-1">
            管理你的个人资料、伴侣绑定、主题偏好、数据备份与账户安全
          </p>
        </div>

        {/* 个人资料 */}
        <section className="card-surface rounded-2xl p-6 space-y-5">
          <h2 className="text-base font-semibold text-ink">个人资料</h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <UserAvatar
                src={avatarUrl}
                name={nickname || user?.nickname || "我"}
                size="xl"
              />
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {BUILTIN_AVATARS.map((av) => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => setAvatarUrl(av)}
                      className={`w-10 h-10 rounded-full overflow-hidden border-2 cursor-pointer transition-transform ${
                        avatarUrl === av
                          ? "border-terracotta scale-105"
                          : "border-line hover:border-line-strong"
                      }`}
                    >
                      <img src={av} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line bg-soft text-xs text-ink cursor-pointer hover:bg-muted">
                    <Upload className="w-3.5 h-3.5" />
                    <span>上传照片</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <p className="text-xs text-ink-tertiary">
                  选择内置暖色插画头像或上传自己的照片
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>我的昵称</FieldLabel>
                <Input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  required
                />
              </div>
              <div>
                <FieldLabel hint="会自动同步到重要日期">生日</FieldLabel>
                <Input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel>一句话状态 / 个性签名</FieldLabel>
              <Input
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="例如：最近迷上居家手冲咖啡和周末逛集市"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? "保存中..." : "保存个人资料"}
              </Button>
            </div>
          </form>
        </section>

        {/* 伴侣绑定与空间信息 */}
        <section className="card-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              双人空间与伴侣绑定
            </h2>
            {partner ? (
              <Badge tone="sage">
                <UserCheck className="w-3 h-3" />
                <span>已与 {partner.nickname} 绑定</span>
              </Badge>
            ) : (
              <Badge tone="terracotta">等待伴侣加入</Badge>
            )}
          </div>

          {partner ? (
            <div className="p-4 rounded-xl bg-soft border border-line flex items-center gap-3.5">
              <UserAvatar
                src={partner.avatarUrl}
                name={partner.nickname}
                size="md"
              />
              <div>
                <div className="text-sm font-medium text-ink">
                  伴侣：{partner.nickname}（@{partner.username}）
                </div>
                <div className="text-xs text-ink-secondary mt-0.5">
                  {partner.birthday
                    ? `生日：${partner.birthday}`
                    : "伴侣尚未设置生日"}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-soft border border-line space-y-3">
              <p className="text-xs text-ink-secondary leading-5">
                本空间严格限制最多两位成员。把下面的专属邀请码发送给你的另一半，TA 在登录页点击「凭邀请码加入」即可绑定进这个小世界。
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <div className="px-4 py-2 rounded-xl bg-surface border border-line font-mono text-base font-semibold tracking-widest text-terracotta">
                  {space?.inviteCode}
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={copyCode}>
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-sage" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>复制邀请码</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={regenerateInviteCode}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>刷新邀请码</span>
                </Button>
              </div>
            </div>
          )}

          <form onSubmit={saveSpace} className="space-y-4">
            <div>
              <FieldLabel required>空间名称</FieldLabel>
              <Input
                value={spaceName}
                onChange={(e) => setSpaceName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel>结婚纪念日</FieldLabel>
                <Input
                  type="date"
                  value={anniversaryDate}
                  onChange={(e) => setAnniversaryDate(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel>恋爱纪念日</FieldLabel>
                <Input
                  type="date"
                  value={loveDate}
                  onChange={(e) => setLoveDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="secondary" disabled={savingSpace}>
                {savingSpace ? "保存中..." : "更新空间信息"}
              </Button>
            </div>
          </form>
        </section>

        {/* 外观与主题 */}
        <section className="card-surface rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-ink">外观主题</h2>
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: "light" as ThemeMode, label: "雾白浅色", icon: Sun },
              { value: "dark" as ThemeMode, label: "暖炭深色", icon: Moon },
              { value: "system" as ThemeMode, label: "跟随系统", icon: Monitor },
            ].map((item) => {
              const Icon = item.icon;
              const active = theme === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleThemeSelect(item.value)}
                  className={`p-3.5 rounded-xl border flex flex-col items-center gap-2 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-terracotta-soft border-terracotta text-terracotta"
                      : "bg-soft border-line text-ink-secondary hover:text-ink"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 数据备份与导出 */}
        <section className="card-surface rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink">数据导出与备份</h2>
            <p className="text-xs text-ink-secondary mt-1 leading-5">
              导出你们的心愿清单、共同生活清单、重要日期、回忆记录，以及仅你自己的秘密送礼记录（JSON 格式）。
            </p>
          </div>
          <a href="/api/export" className="shrink-0">
            <Button type="button" variant="secondary">
              <Download className="w-4 h-4" />
              <span>导出全部数据</span>
            </Button>
          </a>
        </section>

        {/* 账户安全与退出 */}
        <section className="card-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-terracotta" />
            <h2 className="text-base font-semibold text-ink">账户安全</h2>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel>当前密码</FieldLabel>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="输入当前登录密码"
                />
              </div>
              <div>
                <FieldLabel>新密码（至少 6 位）</FieldLabel>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="输入新的登录密码"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button type="button" variant="danger" onClick={logout}>
                <LogOut className="w-4 h-4" />
                <span>退出当前账号</span>
              </Button>
              <Button
                type="submit"
                variant="secondary"
                disabled={savingPwd || !currentPassword || newPassword.length < 6}
              >
                <KeyRound className="w-4 h-4" />
                <span>{savingPwd ? "修改中..." : "修改密码"}</span>
              </Button>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
