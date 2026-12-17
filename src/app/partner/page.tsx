"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Check,
  Lock,
  Search,
  LayoutGrid,
  List,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import {
  Button,
  EmptyState,
  Input,
  Select,
  SkeletonCard,
  UserAvatar,
} from "@/components/ui";
import { GiftBoxIllustration } from "@/components/illustrations";
import { WishCard, type WishDTO } from "@/components/wish-card";
import { WishDetailModal } from "@/components/wish-detail-modal";
import { DESIRE_LEVELS, WISH_CATEGORIES } from "@/lib/constants";

export default function PartnerWishesPage() {
  const { partner, space } = useAuth();
  const { showToast } = useToast();

  const [wishes, setWishes] = useState<WishDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState("WISHING");
  const [sort, setSort] = useState("priority");
  const [selectedWish, setSelectedWish] = useState<WishDTO | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchPartnerWishes = useCallback(async () => {
    if (!partner) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        scope: "partner",
        status,
        category,
        sort,
      });
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/wishes?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWishes(data.wishes ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [partner, status, category, sort, search]);

  useEffect(() => {
    const timer = setTimeout(fetchPartnerWishes, 180);
    return () => clearTimeout(timer);
  }, [fetchPartnerWishes]);

  useEffect(() => {
    const handler = () => fetchPartnerWishes();
    window.addEventListener("wishday:refresh", handler);
    return () => window.removeEventListener("wishday:refresh", handler);
  }, [fetchPartnerWishes]);

  const handleQuickSecret = async (wish: WishDTO) => {
    try {
      const res = await fetch("/api/secret-gifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetWishId: wish.id,
          giftTitle: wish.title,
          giftImage: wish.coverImage || wish.images[0] || null,
          stage: "SAVED",
          plannedDate: wish.expectedDate || null,
          purchaseUrl: wish.links[0]?.url || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "加入秘密计划失败", "error");
        return;
      }
      showToast(`已悄悄将「${wish.title}」存入你的秘密送礼计划`);
      fetchPartnerWishes();
    } catch {
      showToast("操作失败，请重试", "error");
    }
  };

  const copyCode = async () => {
    if (!space?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(space.inviteCode);
      setCopied(true);
      showToast("邀请码已复制");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("请手动复制邀请码", "info");
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {partner && (
              <UserAvatar src={partner.avatarUrl} name={partner.nickname} size="lg" />
            )}
            <div>
              <h1 className="text-2xl font-semibold text-ink tracking-tight">
                {partner ? `${partner.nickname} 的心愿清单` : "TA 的心愿清单"}
              </h1>
              <p className="text-sm text-ink-secondary mt-0.5">
                {partner?.bio || "挑选心仪礼物悄悄加入秘密送礼计划，TA 不会察觉"}
              </p>
            </div>
          </div>

          <Link href="/secret">
            <Button type="button" variant="secret" size="sm">
              <Lock className="w-3.5 h-3.5" />
              <span>我的秘密送礼</span>
            </Button>
          </Link>
        </div>

        {!partner ? (
          <EmptyState
            illustration={<GiftBoxIllustration className="w-24 h-24" />}
            title="还没有绑定伴侣账号"
            description="把下面的专属邀请码发给另一半，对方使用邀请码注册登录后，这里就会展现 TA 的心愿清单。"
            action={
              <Button type="button" onClick={copyCode}>
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>复制邀请码：{space?.inviteCode}</span>
              </Button>
            }
          />
        ) : (
          <>
            <div className="card-surface rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { value: "WISHING", label: "TA 正在期待" },
                    { value: "FULFILLED", label: "已实现" },
                    { value: "ALL", label: "全部" },
                  ].map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setStatus(tab.value)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                        status === tab.value
                          ? "bg-sage text-white"
                          : "bg-soft text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex p-0.5 rounded-xl bg-soft border border-line">
                    <button
                      type="button"
                      onClick={() => setView("grid")}
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        view === "grid"
                          ? "bg-surface text-ink shadow-xs"
                          : "text-ink-tertiary hover:text-ink"
                      }`}
                      aria-label="卡片视图"
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setView("list")}
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        view === "list"
                          ? "bg-surface text-ink shadow-xs"
                          : "text-ink-tertiary hover:text-ink"
                      }`}
                      aria-label="列表视图"
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-ink-tertiary absolute left-3.5 top-3" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="搜索 TA 想要的东西..."
                    className="pl-10"
                  />
                </div>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="ALL">全部分类</option>
                  {WISH_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <Select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="priority">
                    按想要程度优先（{DESIRE_LEVELS[3].label}优先）
                  </option>
                  <option value="newest">按最新添加</option>
                  <option value="priceAsc">按价格从低到高</option>
                  <option value="priceDesc">按价格从高到低</option>
                </Select>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : wishes.length === 0 ? (
              <EmptyState
                illustration={<Sparkles className="w-10 h-10 text-sage" />}
                title="暂时没有匹配的心愿"
                description="可以切换筛选条件，或提醒伴侣把最近的小心愿写进来。"
              />
            ) : view === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {wishes.map((w) => (
                  <WishCard
                    key={w.id}
                    wish={w}
                    mode="partner"
                    view="grid"
                    onSelect={setSelectedWish}
                    onQuickSecret={handleQuickSecret}
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {wishes.map((w) => (
                  <WishCard
                    key={w.id}
                    wish={w}
                    mode="partner"
                    view="list"
                    onSelect={setSelectedWish}
                    onQuickSecret={handleQuickSecret}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <WishDetailModal
        wish={selectedWish}
        mode="partner"
        open={Boolean(selectedWish)}
        onClose={() => setSelectedWish(null)}
        onChanged={fetchPartnerWishes}
      />
    </AppShell>
  );
}
