"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Plus,
  ArrowRight,
  CalendarHeart,
  Sparkles,
  HeartHandshake,
  ShoppingBag,
  BookOpen,
  Copy,
  Check,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import {
  Button,
  Badge,
  UserAvatar,
  SkeletonCard,
  EmptyState,
} from "@/components/ui";
import {
  CalendarDoodleIllustration,
  GiftBoxIllustration,
} from "@/components/illustrations";
import { WishCard, type WishDTO } from "@/components/wish-card";
import { WishDetailModal } from "@/components/wish-detail-modal";
import { WishFormModal } from "@/components/wish-form-modal";
import { formatPriceRange, getDateTypeLabel, getSharedPriorityLabel } from "@/lib/constants";
import { formatChineseDate } from "@/lib/dates";

interface OverviewData {
  greeting: string;
  nextDate: {
    id: string;
    title: string;
    dateStr: string;
    type: string;
    budgetHint: number | null;
    countdown: {
      nextDateStr: string;
      daysLeft: number;
      isToday: boolean;
      yearsCount: number | null;
    };
  } | null;
  myLatestWishes: WishDTO[];
  partnerLatestWishes: WishDTO[];
  pendingSharedItems: {
    id: string;
    title: string;
    category: string;
    estimatedBudget: number | null;
    priority: string;
    status: string;
  }[];
  recentMemories: {
    id: string;
    title: string;
    achievedDate: string;
    photos: string[];
    giverType: string;
    giverName: string | null;
    occasionTitle: string | null;
    message: string | null;
    reflection: string | null;
  }[];
}

export default function HomePage() {
  const { user, partner, space } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingWish, setEditingWish] = useState<WishDTO | null>(null);
  const [selectedWish, setSelectedWish] = useState<{
    wish: WishDTO;
    mode: "mine" | "partner";
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/overview", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
    const handler = () => loadOverview();
    window.addEventListener("wishday:refresh", handler);
    return () => window.removeEventListener("wishday:refresh", handler);
  }, [loadOverview]);

  const copyInviteCode = async () => {
    if (!space?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(space.inviteCode);
      setCopiedCode(true);
      showToast("伴侣邀请码已复制");
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showToast("请手动长按复制邀请码", "info");
    }
  };

  return (
    <AppShell>
      <div className="space-y-8">
        {/* 顶部双人名片与温馨问候 + 最近重要日期 */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 card-surface rounded-2xl p-6 flex flex-col justify-between gap-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex -space-x-3">
                  <UserAvatar
                    src={user?.avatarUrl}
                    name={user?.nickname || "我"}
                    size="lg"
                    className="ring-2 ring-surface"
                  />
                  {partner ? (
                    <UserAvatar
                      src={partner.avatarUrl}
                      name={partner.nickname}
                      size="lg"
                      className="ring-2 ring-surface"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-soft border border-dashed border-line-strong flex items-center justify-center text-xs text-ink-tertiary ring-2 ring-surface">
                      待加入
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
                      {space?.name || "我们的小世界"}
                    </h1>
                  </div>
                  <p className="text-sm text-ink-secondary mt-0.5">
                    {user?.nickname}
                    {partner ? ` 与 ${partner.nickname}` : "（等待伴侣加入）"}
                  </p>
                </div>
              </div>

              <Button type="button" onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>记一个心愿</span>
              </Button>
            </div>

            <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-ink-secondary leading-6">
                {data?.greeting || "今天也记得把心仪的小物记在这里"}
              </p>

              {!partner && space?.inviteCode && (
                <button
                  type="button"
                  onClick={copyInviteCode}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-soft border border-line text-xs text-ink hover:border-terracotta/50 transition-colors cursor-pointer shrink-0"
                >
                  <span>邀请码：</span>
                  <span className="font-mono font-semibold tracking-wider text-terracotta">
                    {space.inviteCode}
                  </span>
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-sage" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-ink-tertiary" />
                  )}
                </button>
              )}
            </div>
          </motion.div>

          {/* 最近重要日期倒计时 */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 card-soft rounded-2xl p-6 flex flex-col justify-between gap-4"
          >
            {loading ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-5 w-24 rounded-full bg-muted" />
                <div className="h-6 w-44 rounded-lg bg-muted" />
                <div className="h-4 w-32 rounded-md bg-muted" />
                <div className="pt-4 border-t border-line flex items-end justify-between">
                  <div className="h-9 w-20 rounded-lg bg-muted" />
                  <div className="h-8 w-28 rounded-lg bg-muted" />
                </div>
              </div>
            ) : data?.nextDate ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <Badge tone="terracotta">
                      <CalendarHeart className="w-3 h-3" />
                      <span>{getDateTypeLabel(data.nextDate.type)}</span>
                    </Badge>
                    <h2 className="text-lg font-semibold text-ink pt-1">
                      {data.nextDate.title}
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      {formatChineseDate(data.nextDate.countdown.nextDateStr)}
                      {data.nextDate.countdown.yearsCount
                        ? ` · 第 ${data.nextDate.countdown.yearsCount} 年`
                        : ""}
                    </p>
                  </div>
                  <CalendarDoodleIllustration className="w-16 h-16 shrink-0" />
                </div>

                <div className="flex items-end justify-between pt-2 border-t border-line">
                  <div>
                    <span className="text-xs text-ink-tertiary block">距离这天还有</span>
                    {data.nextDate.countdown.isToday ? (
                      <span className="text-2xl font-semibold text-terracotta">
                        就是今天
                      </span>
                    ) : (
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-semibold text-ink tabular-nums">
                          {data.nextDate.countdown.daysLeft}
                        </span>
                        <span className="text-sm text-ink-secondary">天</span>
                      </div>
                    )}
                  </div>
                  <Link href="/dates">
                    <Button type="button" variant="secondary" size="sm">
                      <span>挑礼物与日程</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-4 my-auto">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    还没有设定纪念日
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1 leading-5">
                    添加彼此的生日或结婚纪念日，首页会温柔提醒倒计时。
                  </p>
                  <Link href="/dates" className="inline-block mt-3">
                    <Button type="button" variant="secondary" size="sm">
                      添加重要日期
                    </Button>
                  </Link>
                </div>
                <CalendarDoodleIllustration className="w-16 h-16 shrink-0" />
              </div>
            )}
          </motion.div>
        </section>

        {/* 我的最新心愿 */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-terracotta" />
              <h2 className="text-lg font-semibold text-ink">我的最新心愿</h2>
            </div>
            <Link
              href="/wishes"
              className="text-sm text-ink-secondary hover:text-terracotta inline-flex items-center gap-1 transition-colors"
            >
              <span>全部心愿</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : data && data.myLatestWishes.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.myLatestWishes.map((w) => (
                <WishCard
                  key={w.id}
                  wish={w}
                  mode="mine"
                  onSelect={(wish) => setSelectedWish({ wish, mode: "mine" })}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              illustration={<GiftBoxIllustration className="w-20 h-20" />}
              title="你的心愿清单还是空的"
              description="随时把最近种草、日常缺的小物或期待的礼物记下来，让重要的人有迹可循。"
              action={
                <Button type="button" onClick={() => setCreateOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>记下第一个心愿</span>
                </Button>
              }
            />
          )}
        </section>

        {/* TA 的最新心愿 */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-sage" />
              <h2 className="text-lg font-semibold text-ink">
                {partner ? `${partner.nickname} 的最新心愿` : "TA 的最新心愿"}
              </h2>
            </div>
            <Link
              href="/partner"
              className="text-sm text-ink-secondary hover:text-terracotta inline-flex items-center gap-1 transition-colors"
            >
              <span>逛逛 TA 的清单</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : !partner ? (
            <div className="card-surface rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-ink">等待另一半加入空间</h3>
                <p className="text-xs text-ink-secondary mt-1">
                  把邀请码发给伴侣完成注册绑定后，这里就会同步显示 TA 公开的心愿清单。
                </p>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={copyInviteCode}>
                <Copy className="w-3.5 h-3.5" />
                <span>复制邀请码 {space?.inviteCode}</span>
              </Button>
            </div>
          ) : data && data.partnerLatestWishes.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.partnerLatestWishes.map((w) => (
                <WishCard
                  key={w.id}
                  wish={w}
                  mode="partner"
                  onSelect={(wish) => setSelectedWish({ wish, mode: "partner" })}
                />
              ))}
            </div>
          ) : (
            <div className="card-surface rounded-2xl p-6 text-sm text-ink-secondary">
              {partner.nickname} 还没有添加新的心愿，提醒 TA 把最近想买的东西写进来吧。
            </div>
          )}
        </section>

        {/* 共同生活待添置 + 最近实现的回忆 */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 共同生活待添置 */}
          <div className="card-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-terracotta" />
                <h2 className="text-base font-semibold text-ink">共同生活待添置</h2>
              </div>
              <Link
                href="/shared"
                className="text-xs text-ink-secondary hover:text-terracotta inline-flex items-center gap-1"
              >
                <span>管理清单</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-14 rounded-xl bg-soft" />
                <div className="h-14 rounded-xl bg-soft" />
              </div>
            ) : data && data.pendingSharedItems.length > 0 ? (
              <div className="space-y-2.5">
                {data.pendingSharedItems.map((item) => (
                  <Link
                    key={item.id}
                    href="/shared"
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-soft/70 border border-line hover:border-line-strong transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink truncate">
                        {item.title}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] text-ink-tertiary">
                          {item.category}
                        </span>
                        <Badge
                          tone={item.priority === "URGENT" ? "terracotta" : "neutral"}
                        >
                          {getSharedPriorityLabel(item.priority)}
                        </Badge>
                      </div>
                    </div>
                    <span className="text-sm font-medium text-ink tabular-nums shrink-0">
                      {formatPriceRange(item.estimatedBudget, null)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-secondary py-4">
                家里近期需要补充的小物或大件计划都已搞定，去共同清单添加下一件吧。
              </p>
            )}
          </div>

          {/* 最近实现的心愿回忆 */}
          <div className="card-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-sage" />
                <h2 className="text-base font-semibold text-ink">最近实现的心愿</h2>
              </div>
              <Link
                href="/memories"
                className="text-xs text-ink-secondary hover:text-terracotta inline-flex items-center gap-1"
              >
                <span>回忆时间线</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-16 rounded-xl bg-soft" />
                <div className="h-16 rounded-xl bg-soft" />
              </div>
            ) : data && data.recentMemories.length > 0 ? (
              <div className="space-y-3">
                {data.recentMemories.map((m) => (
                  <Link
                    key={m.id}
                    href="/memories"
                    className="flex items-center gap-3.5 p-3 rounded-xl bg-soft/70 border border-line hover:border-line-strong transition-colors"
                  >
                    {m.photos[0] ? (
                      <img
                        src={m.photos[0]}
                        alt={m.title}
                        className="w-14 h-14 rounded-lg object-cover border border-line shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-sage-soft text-sage flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-medium text-ink truncate">
                          {m.title}
                        </h3>
                        <span className="text-[11px] text-ink-tertiary shrink-0 tabular-nums">
                          {m.achievedDate}
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary mt-0.5 truncate">
                        {m.occasionTitle ? `${m.occasionTitle} · ` : ""}
                        {m.giverType === "PARTNER"
                          ? `${m.giverName || "伴侣"}赠送`
                          : m.giverType === "TOGETHER"
                          ? "我们一起达成"
                          : "自己实现"}
                      </p>
                      {(m.message || m.reflection) && (
                        <p className="text-xs text-ink-tertiary mt-1 truncate">
                          “{m.message || m.reflection}”
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-secondary py-4">
                当一个心愿实现后归档为回忆，它就会温柔地留在这里。
              </p>
            )}
          </div>
        </section>
      </div>

      <WishFormModal
        open={createOpen || Boolean(editingWish)}
        onClose={() => {
          setCreateOpen(false);
          setEditingWish(null);
        }}
        initialData={editingWish}
        onSaved={loadOverview}
      />

      <WishDetailModal
        wish={selectedWish?.wish ?? null}
        mode={selectedWish?.mode ?? "mine"}
        open={Boolean(selectedWish)}
        onClose={() => setSelectedWish(null)}
        onEdit={(w) => setEditingWish(w)}
        onChanged={loadOverview}
      />
    </AppShell>
  );
}
