"use client";

import React, { useCallback, useEffect, useState } from "react";
import { LayoutGrid, List, Plus, Search, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  Button,
  EmptyState,
  Input,
  Select,
  SkeletonCard,
} from "@/components/ui";
import { GiftBoxIllustration } from "@/components/illustrations";
import { WishCard, WishKindFilter, type WishDTO } from "@/components/wish-card";
import { WishDetailModal } from "@/components/wish-detail-modal";
import { WishFormModal } from "@/components/wish-form-modal";
import { NEED_TYPES, getFilterCategories, WISH_STATUSES } from "@/lib/constants";

export default function MyWishesPage() {
  const [wishes, setWishes] = useState<WishDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"grid" | "list">("grid");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("WISHING");
  const [kind, setKind] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [needType, setNeedType] = useState("ALL");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");
  const [showFilters, setShowFilters] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingWish, setEditingWish] = useState<WishDTO | null>(null);
  const [detailWish, setDetailWish] = useState<WishDTO | null>(null);

  const fetchWishes = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        scope: "mine",
        status,
        category,
        kind,
        needType,
        sort,
      });
      if (search.trim()) qs.set("search", search.trim());
      if (maxPrice.trim()) qs.set("maxPrice", maxPrice.trim());
      const res = await fetch(`/api/wishes?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWishes(data.wishes ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [status, kind, category, needType, sort, search, maxPrice]);

  useEffect(() => {
    const timer = setTimeout(fetchWishes, 180);
    return () => clearTimeout(timer);
  }, [fetchWishes]);

  useEffect(() => {
    const handler = () => fetchWishes();
    window.addEventListener("wishday:refresh", handler);
    return () => window.removeEventListener("wishday:refresh", handler);
  }, [fetchWishes]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">我的心愿</h1>
          <div className="flex p-0.5 rounded-xl bg-soft border border-line">
            <button
              type="button"
              onClick={() => setView("grid")}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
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
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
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

        {/* 状态标签 + 视图切换 + 搜索筛选 */}
        <div className="space-y-4">
          <WishKindFilter value={kind} onChange={value => { setKind(value); setCategory("ALL"); }} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { value: "WISHING", label: "心愿中" },
                { value: "PAUSED", label: "暂时搁置" },
                { value: "FULFILLED", label: "已实现" },
                { value: "ALL", label: "全部" },
              ].map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatus(tab.value)}
                  className={`filter-tab ${
                    status === tab.value
                      ? "bg-terracotta text-on-accent"
                      : "text-ink-secondary hover:bg-soft hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex w-full md:w-auto gap-2 items-center">
              <div className="relative flex-1 md:w-64">
                <Search className="size-4 text-ink-tertiary absolute left-3.5 top-3" />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="搜索心愿"
                  placeholder="搜索名称、地点、食材或备注"
                  className="pl-10"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowFilters((v) => !v)}
                aria-expanded={showFilters}
              >
                <SlidersHorizontal className="size-4" />
                筛选排序
              </Button>
            </div>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="ALL">全部分类</option>
                {getFilterCategories(kind).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>

              <Select value={needType} onChange={(e) => setNeedType(e.target.value)}>
                <option value="ALL">全部需求类型</option>
                {NEED_TYPES.map((n) => (
                  <option key={n.value} value={n.value}>
                    {n.label}
                  </option>
                ))}
              </Select>

              <Input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="最高预算不超过（元）"
              />

              <Select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="newest">按添加时间最新</option>
                <option value="priority">按想要程度从高到低</option>
                <option value="priceAsc">按价格从低到高</option>
                <option value="priceDesc">按价格从高到低</option>
              </Select>
            </div>
          )}
        </div>

        {/* 列表展示 */}
        {loading ? (
          <div className="wish-grid">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : wishes.length === 0 ? (
          <EmptyState
            illustration={<GiftBoxIllustration className="w-24 h-24" />}
            title={
              status === "ALL" && !search
                ? "还没有写下任何心愿"
                : "没有符合当前条件的心愿"
            }
            description={
              status === "ALL" && !search
                ? "无论是一个想喝的手冲壶，还是一件日常想替换的衣物，都可以先放进来。"
                : `试试切换「${WISH_STATUSES.map((s) => s.label).join(" / ")}」或清空筛选关键词。`
            }
            action={
              <Button type="button" onClick={() => setFormOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>添加一条心愿</span>
              </Button>
            }
          />
        ) : view === "grid" ? (
          <div className="wish-grid">
            {wishes.map((w) => (
              <WishCard
                key={w.id}
                wish={w}
                mode="mine"
                view="grid"
                onSelect={setDetailWish}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {wishes.map((w) => (
              <WishCard
                key={w.id}
                wish={w}
                mode="mine"
                view="list"
                onSelect={setDetailWish}
              />
            ))}
          </div>
        )}
      </div>

      <WishFormModal
        open={formOpen || Boolean(editingWish)}
        onClose={() => {
          setFormOpen(false);
          setEditingWish(null);
        }}
        initialData={editingWish}
        onSaved={fetchWishes}
      />

      <WishDetailModal
        wish={detailWish}
        mode="mine"
        open={Boolean(detailWish)}
        onClose={() => setDetailWish(null)}
        onEdit={(w) => setEditingWish(w)}
        onChanged={fetchWishes}
      />
    </AppShell>
  );
}
