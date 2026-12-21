"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  ChevronRight,
  CalendarHeart,
  Sparkles,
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
  WishdayCats,
  GiftBoxIllustration,
} from "@/components/illustrations";
import { WishCard, type WishDTO } from "@/components/wish-card";
import { WishDetailModal } from "@/components/wish-detail-modal";
import { WishFormModal } from "@/components/wish-form-modal";
import { formatPriceRange, getSharedPriorityLabel } from "@/lib/constants";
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
  return (
    <AppShell>
      <Overview />
    </AppShell>
  );
}

function Overview() {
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
    <>
      <div className="space-y-8 sm:space-y-10">
        <section className="grid grid-cols-[1fr_32%] lg:grid-cols-[1fr_26%_1fr] items-center gap-x-2 gap-y-4 rounded-3xl bg-sky-panel p-4 sm:px-8 sm:py-6 lg:py-4 xl:px-12">
          <div className="min-w-0 py-1 lg:py-4">
            <div className="flex items-center -space-x-2 mb-3">
              <UserAvatar src={user?.avatarUrl} name={user?.nickname || "我"} className="ring-2 ring-surface sm:size-11" />
              {partner ? (
                <UserAvatar src={partner.avatarUrl} name={partner.nickname} className="ring-2 ring-surface sm:size-11" />
              ) : (
                <span className="size-9 sm:size-11 rounded-full bg-surface border border-dashed border-line-strong grid place-items-center text-[10px] text-ink-tertiary">
                  待加入
                </span>
              )}
            </div>
            <h1 className="text-lg min-[380px]:text-xl sm:text-[28px] font-semibold leading-snug text-balance wrap-anywhere">
              {space?.name || "我们的小世界"}
            </h1>
            <p className="text-[13px] sm:text-[15px] text-ink-secondary mt-1.5 leading-relaxed text-balance">
              {data?.greeting || "今天有什么新心愿？"}
            </p>
            {!partner && space?.inviteCode && (
              <button
                type="button"
                onClick={copyInviteCode}
                className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-lg bg-surface text-xs hover:text-terracotta transition-colors cursor-pointer"
              >
                邀请码
                <span className="font-mono font-semibold tracking-wider text-terracotta">{space.inviteCode}</span>
                {copiedCode ? <Check className="size-3.5 text-sage" /> : <Copy className="size-3.5" />}
              </button>
            )}
          </div>

          <WishdayCats className="w-full max-w-[17rem] justify-self-center dark:brightness-90" />

          {/* 整张日历都可以进入挑礼物与日程页 */}
          <Link
            href="/dates"
            className="col-span-2 lg:col-span-1 lg:justify-self-end w-full lg:max-w-[320px] group flex items-center gap-3 sm:gap-5 rounded-2xl bg-surface/80 hover:bg-surface p-3 sm:p-5 transition-colors"
          >
            {loading ? (
              <div className="h-14 sm:h-[72px] w-full rounded-xl bg-soft animate-pulse" />
            ) : data?.nextDate ? (
              <>
                <div className="shrink-0 min-w-14 sm:min-w-[72px] text-center rounded-xl bg-surface shadow-sm ring-1 ring-line">
                  <div className="bg-terracotta text-on-accent text-[11px] sm:text-xs py-0.5 sm:py-1 rounded-t-xl">
                    {data.nextDate.countdown.isToday ? "今天" : "还有"}
                  </div>
                  <div className="h-9 sm:h-12 flex items-center justify-center gap-0.5 text-terracotta">
                    {data.nextDate.countdown.isToday ? (
                      <CalendarHeart className="size-6" />
                    ) : (
                      <>
                        <span className="px-0.5 text-xl sm:text-[26px] font-semibold tabular-nums">
                          {data.nextDate.countdown.daysLeft}
                        </span>
                        <span className="text-[11px] self-end mb-2 sm:mb-2.5">天</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] sm:text-lg font-semibold wrap-anywhere">
                    {data.nextDate.title}
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1">
                    {formatChineseDate(data.nextDate.countdown.nextDateStr)}
                    {data.nextDate.countdown.yearsCount && (data.nextDate.type === "BIRTHDAY"
                      ? ` · ${data.nextDate.countdown.yearsCount} 岁`
                      : ` · 第 ${data.nextDate.countdown.yearsCount} 年`)}
                  </p>
                  <span className="inline-flex items-center gap-1 mt-1.5 text-xs text-terracotta font-medium group-hover:underline">
                    挑礼物与日程
                    <ChevronRight className="size-3.5" />
                  </span>
                </div>
              </>
            ) : (
              <>
                <CalendarHeart className="size-6 text-terracotta shrink-0" />
                <div>
                  <h2 className="font-semibold text-sm">添加重要日期</h2>
                  <p className="text-xs text-ink-secondary mt-1">记下生日或纪念日，在这里看倒计时。</p>
                </div>
                <ChevronRight className="size-4 ml-auto shrink-0" />
              </>
            )}
          </Link>
        </section>

        {/* 我的最新心愿 */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-semibold text-ink">我的最新心愿</h2>
            <Link
              href="/wishes"
              className="text-[13px] text-ink-secondary hover:text-terracotta inline-flex items-center shrink-0 gap-0.5 transition-colors"
            >
              <span>全部心愿</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="wish-grid">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : data && data.myLatestWishes.length > 0 ? (
            <div className="wish-grid">
              {data.myLatestWishes.map((w) => (
                <WishCard
                  key={w.id}
                  wish={w}
                  compact
                  mode="mine"
                  onSelect={(wish) => setSelectedWish({ wish, mode: "mine" })}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              illustration={<GiftBoxIllustration className="w-20 h-20" />}
              title="你的心愿清单还是空的"
              description="把最近喜欢的东西记在这里，给对方一点送礼灵感。"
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
            <h2 className="text-lg sm:text-xl font-semibold text-ink wrap-anywhere">
              {partner ? `${partner.nickname}的最新心愿` : "TA 的最新心愿"}
            </h2>
            <Link
              href="/partner"
              className="text-[13px] text-ink-secondary hover:text-terracotta inline-flex items-center shrink-0 gap-0.5 transition-colors"
            >
              <span>全部心愿</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="wish-grid">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : !partner ? (
            <div className="card-surface rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-ink">等待另一半加入空间</h3>
                <p className="text-xs text-ink-secondary mt-1">
                  把邀请码发给伴侣，加入后就能看到彼此分享的心愿。
                </p>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={copyInviteCode}>
                <Copy className="w-3.5 h-3.5" />
                <span>复制邀请码 {space?.inviteCode}</span>
              </Button>
            </div>
          ) : data && data.partnerLatestWishes.length > 0 ? (
            <div className="wish-grid">
              {data.partnerLatestWishes.map((w) => (
                <WishCard
                  key={w.id}
                  wish={w}
                  compact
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
          <div className="space-y-2">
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
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-14 rounded-xl bg-soft" />
                <div className="h-14 rounded-xl bg-soft" />
              </div>
            ) : data && data.pendingSharedItems.length > 0 ? (
              <div className="divide-y divide-line">
                {data.pendingSharedItems.map((item) => (
                  <Link
                    key={item.id}
                    href="/shared"
                    className="flex items-center justify-between gap-3 py-4 hover:text-terracotta transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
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
          <div className="space-y-2">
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
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-16 rounded-xl bg-soft" />
                <div className="h-16 rounded-xl bg-soft" />
              </div>
            ) : data && data.recentMemories.length > 0 ? (
              <div className="divide-y divide-line">
                {data.recentMemories.map((m) => (
                  <Link
                    key={m.id}
                    href="/memories"
                    className="flex items-center gap-3.5 py-4 hover:text-terracotta transition-colors"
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
                        <h3 className="text-sm font-medium truncate">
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
    </>
  );
}
