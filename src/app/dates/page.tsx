"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarHeart,
  Plus,
  Gift,
  Edit3,
  Trash2,
  Repeat,
  Sparkles,
  Filter,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import {
  Badge,
  Button,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  Select,
  SkeletonCard,
  Textarea,
} from "@/components/ui";
import { CalendarDoodleIllustration } from "@/components/illustrations";
import { WishCard, type WishDTO } from "@/components/wish-card";
import { WishDetailModal } from "@/components/wish-detail-modal";
import {
  DATE_TYPES,
  DESIRE_LEVELS,
  NEED_TYPES,
  getDateTypeLabel,
} from "@/lib/constants";
import { formatChineseDate } from "@/lib/dates";

interface ImportantDateDTO {
  id: string;
  title: string;
  dateStr: string;
  type: string;
  isRecurring: boolean;
  relatedUserId: string | null;
  budgetHint: number | null;
  notes: string | null;
  countdown: {
    nextDateStr: string;
    daysLeft: number;
    isToday: boolean;
    isPastOneTime: boolean;
    yearsCount: number | null;
  };
}

export default function ImportantDatesPage() {
  const { user, partner } = useAuth();
  const { showToast } = useToast();

  const [dates, setDates] = useState<ImportantDateDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDateId, setSelectedDateId] = useState<string | null>(null);

  // 规则推荐筛选器
  const [budgetFilter, setBudgetFilter] = useState("");
  const [needTypeFilter, setNeedTypeFilter] = useState("ALL");
  const [minDesireFilter, setMinDesireFilter] = useState("SLIGHT");
  const [recommendations, setRecommendations] = useState<WishDTO[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [detailWish, setDetailWish] = useState<WishDTO | null>(null);

  // 编辑 / 新建日期弹窗
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ImportantDateDTO | null>(null);
  const [title, setTitle] = useState("");
  const [dateStr, setDateStr] = useState("");
  const [type, setType] = useState("CUSTOM");
  const [isRecurring, setIsRecurring] = useState(true);
  const [budgetHint, setBudgetHint] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadDates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dates", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const list: ImportantDateDTO[] = data.dates ?? [];
        setDates(list);
        if (list.length > 0) {
          setSelectedDateId((prev) => prev || list[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDates();
  }, [loadDates]);

  const selectedDate = dates.find((d) => d.id === selectedDateId) ?? dates[0] ?? null;

  useEffect(() => {
    if (selectedDate?.budgetHint != null) {
      setBudgetFilter(String(selectedDate.budgetHint));
    } else {
      setBudgetFilter("");
    }
  }, [selectedDate?.id, selectedDate?.budgetHint]);

  const loadRecommendations = useCallback(async () => {
    if (!partner) return;
    setLoadingRecs(true);
    try {
      const qs = new URLSearchParams({
        needType: needTypeFilter,
        minDesire: minDesireFilter,
      });
      if (budgetFilter.trim()) qs.set("maxBudget", budgetFilter.trim());
      const res = await fetch(`/api/dates/recommendations?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setRecommendations(data.recommendations ?? []);
      }
    } finally {
      setLoadingRecs(false);
    }
  }, [partner, budgetFilter, needTypeFilter, minDesireFilter]);

  useEffect(() => {
    const timer = setTimeout(loadRecommendations, 180);
    return () => clearTimeout(timer);
  }, [loadRecommendations]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setDateStr("");
    setType("CUSTOM");
    setIsRecurring(true);
    setBudgetHint("");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (d: ImportantDateDTO) => {
    setEditing(d);
    setTitle(d.title);
    setDateStr(d.dateStr);
    setType(d.type);
    setIsRecurring(d.isRecurring);
    setBudgetHint(d.budgetHint != null ? String(d.budgetHint) : "");
    setNotes(d.notes ?? "");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dateStr) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        dateStr,
        type,
        isRecurring,
        budgetHint: budgetHint ? Number(budgetHint) : null,
        notes: notes.trim() || null,
      };
      const res = await fetch(editing ? `/api/dates/${editing.id}` : "/api/dates", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "保存失败", "error");
        return;
      }
      showToast(editing ? "已更新重要日期" : "已添加重要日期");
      setModalOpen(false);
      loadDates();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/dates/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("已删除该日期");
      if (selectedDateId === id) setSelectedDateId(null);
      loadDates();
    }
  };

  const handleQuickSecret = async (wish: WishDTO) => {
    const res = await fetch("/api/secret-gifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetWishId: wish.id,
        giftTitle: wish.title,
        giftImage: wish.coverImage || wish.images[0] || null,
        stage: "PLANNED",
        plannedDate: selectedDate?.countdown.nextDateStr || null,
        occasionId: selectedDate?.id || null,
        purchaseUrl: wish.links[0]?.canonicalUrl || wish.links[0]?.url || null,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showToast(
        `已为「${selectedDate?.title || "重要日子"}」悄悄预留礼物：${wish.title}`
      );
      loadRecommendations();
    } else {
      showToast(data.error || "加入秘密计划失败", "error");
    }
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">
              重要日期与送礼灵感
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              记下生日、纪念日与节日，按预算和心意挑一件适合{partner?.nickname || "TA"}的礼物
            </p>
          </div>
          <Button type="button" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            <span>添加重要日期</span>
          </Button>
        </div>

        {/* 日期卡片列表 */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : dates.length === 0 ? (
          <EmptyState
            illustration={<CalendarDoodleIllustration className="w-24 h-24" />}
            title="还没有记录重要日期"
            description="把彼此的生日、恋爱纪念日、结婚纪念日或情人节加进来，提前为惊喜做准备。"
            action={
              <Button type="button" onClick={openCreate}>
                <Plus className="w-4 h-4" />
                <span>记下第一个重要日期</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {dates.map((d) => {
              const isSelected = selectedDate?.id === d.id;
              return (
                <div
                  key={d.id}
                  onClick={() => setSelectedDateId(d.id)}
                  className={`card-surface rounded-2xl p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all ${
                    isSelected
                      ? "border-terracotta ring-2 ring-terracotta/15"
                      : "hover:border-line-strong"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Badge tone="terracotta">{getDateTypeLabel(d.type)}</Badge>
                        {d.isRecurring && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-ink-tertiary">
                            <Repeat className="w-3 h-3" />
                            每年
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-semibold text-ink pt-1">
                        {d.title}
                      </h3>
                      <p className="text-xs text-ink-secondary">
                        {formatChineseDate(d.countdown.nextDateStr)}
                        {d.countdown.yearsCount
                          ? `（第 ${d.countdown.yearsCount} 年）`
                          : ""}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {d.countdown.isToday ? (
                        <span className="text-sm font-semibold text-terracotta">
                          今天
                        </span>
                      ) : d.countdown.isPastOneTime ? (
                        <span className="text-xs text-ink-tertiary">已过去</span>
                      ) : (
                        <>
                          <span className="text-2xl font-semibold text-ink tabular-nums">
                            {d.countdown.daysLeft}
                          </span>
                          <span className="text-xs text-ink-secondary ml-0.5">
                            天
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {d.notes && (
                    <p className="text-xs text-ink-secondary line-clamp-2">
                      {d.notes}
                    </p>
                  )}

                  <div className="pt-3 border-t border-line flex items-center justify-between text-xs">
                    <span className="text-ink-tertiary">
                      {d.budgetHint != null
                        ? `参考预算 ¥${d.budgetHint}`
                        : "未设参考预算"}
                    </span>
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openEdit(d)}
                        className="p-1.5 rounded-lg text-ink-tertiary hover:text-ink hover:bg-soft cursor-pointer"
                        aria-label="编辑日期"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(d.id)}
                        className="p-1.5 rounded-lg text-ink-tertiary hover:text-terracotta hover:bg-soft cursor-pointer"
                        aria-label="删除日期"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 节日选礼规则推荐区 */}
        {partner && (
          <section className="card-soft rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-terracotta" />
                  <h2 className="text-lg font-semibold text-ink">
                    {selectedDate
                      ? `为「${selectedDate.title}」挑选礼物`
                      : `从 ${partner.nickname} 的心愿中筛选合适礼物`}
                  </h2>
                </div>
                <p className="text-xs text-ink-secondary mt-1">
                  根据预算上限、想要程度与物品类型自动匹配 {partner.nickname} 正在期待的心愿
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                  <Filter className="w-3.5 h-3.5" />
                  <span>筛选：</span>
                </div>
                <Input
                  type="number"
                  min="0"
                  value={budgetFilter}
                  onChange={(e) => setBudgetFilter(e.target.value)}
                  placeholder="预算上限 (元)"
                  className="w-32 h-9 text-xs"
                />
                <Select
                  value={needTypeFilter}
                  onChange={(e) => setNeedTypeFilter(e.target.value)}
                  className="w-32 h-9 text-xs"
                >
                  <option value="ALL">全部类型</option>
                  {NEED_TYPES.map((n) => (
                    <option key={n.value} value={n.value}>
                      {n.label}
                    </option>
                  ))}
                </Select>
                <Select
                  value={minDesireFilter}
                  onChange={(e) => setMinDesireFilter(e.target.value)}
                  className="w-36 h-9 text-xs"
                >
                  {DESIRE_LEVELS.map((d) => (
                    <option key={d.value} value={d.value}>
                      至少「{d.label}」
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {loadingRecs ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : recommendations.length === 0 ? (
              <div className="card-surface rounded-xl p-6 text-center text-sm text-ink-secondary">
                {user?.nickname}，当前预算或心愿类型下暂时没有匹配到 {partner.nickname} 的心愿，试着放宽预算限制看看。
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {recommendations.map((w) => (
                  <WishCard
                    key={w.id}
                    wish={w}
                    mode="partner"
                    onSelect={setDetailWish}
                    onQuickSecret={handleQuickSecret}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* 添加 / 编辑重要日期弹窗 */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "编辑重要日期" : "添加重要日期"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel required>日子名称</FieldLabel>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：结婚三周年纪念日 / 小满生日"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>日期</FieldLabel>
              <Input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                required
              />
            </div>
            <div>
              <FieldLabel>类型</FieldLabel>
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                {DATE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <FieldLabel hint="元，可选">礼物参考预算</FieldLabel>
              <Input
                type="number"
                min="0"
                value={budgetHint}
                onChange={(e) => setBudgetHint(e.target.value)}
                placeholder="例如：1500"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="rounded accent-terracotta"
              />
              <span>每年自动重复倒计时</span>
            </label>
          </div>

          <div>
            <FieldLabel>纪念备注</FieldLabel>
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：想找一家安静的日料店庆祝，或者去郊外看枫叶"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              取消
            </Button>
            <Button type="submit" disabled={saving}>
              <CalendarHeart className="w-4 h-4" />
              <span>{saving ? "保存中..." : "保存重要日期"}</span>
            </Button>
          </div>
        </form>
      </Modal>

      <WishDetailModal
        wish={detailWish}
        mode="partner"
        open={Boolean(detailWish)}
        onClose={() => setDetailWish(null)}
        onChanged={loadRecommendations}
      />
    </AppShell>
  );
}
