"use client";

import { productAnchorProps } from "@/lib/app-deep-link";

import { ProductImport, useProductImport } from "@/components/product-import";
import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  PiggyBank,
  Plus,
  ShoppingBag,
  Trash2,
  Edit3,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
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
import { GiftBoxIllustration } from "@/components/illustrations";
import {
  formatPriceRange,
  getSharedPriorityLabel,
  getSharedStatusLabel,
  SHARED_CATEGORIES,
  SHARED_PRIORITIES,
  SHARED_STATUSES,
} from "@/lib/constants";

interface SharedItemDTO {
  id: string;
  title: string;
  imageUrl: string | null;
  category: string;
  estimatedBudget: number | null;
  actualSpend: number | null;
  purchaseUrl: string | null;
  priority: string;
  status: string;
  notes: string | null;
  completedAt: string | null;
  createdAt: string;
  creator: { id: string; nickname: string; avatarUrl: string | null };
}

export default function SharedListPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<SharedItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SharedItemDTO | null>(null);
  const [saving, setSaving] = useState(false);

  const importer = useProductImport("SPACE");
  const { product, pending, linkTitle } = importer;
  const [manualTitle, setTitle] = useState<string>();
  const title = manualTitle ?? product.title ?? "";
  const [manualImageUrl, setImageUrl] = useState<string>();
  const imageUrl = manualImageUrl ?? product.coverImage ?? "";
  const [category, setCategory] = useState<string>(SHARED_CATEGORIES[0]);
  const [manualEstimatedBudget, setEstimatedBudget] = useState<string>();
  const estimatedBudget = manualEstimatedBudget ?? product.price?.toString() ?? "";
  const [actualSpend, setActualSpend] = useState("");
  const [manualPurchaseUrl, setPurchaseUrl] = useState<string>();
  const importedUrl = product.canonicalUrl ?? product.url;
  const purchaseUrl = manualPurchaseUrl ?? importedUrl ?? "";
  const [priority, setPriority] = useState("NORMAL");
  const [status, setStatus] = useState("PENDING");
  const [notes, setNotes] = useState("");

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        category: categoryFilter,
      });
      const res = await fetch(`/api/shared-items?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    fetchItems();
    const handler = () => fetchItems();
    window.addEventListener("wishday:refresh", handler);
    return () => window.removeEventListener("wishday:refresh", handler);
  }, [fetchItems]);

  const closeForm = () => {
    importer.change("");
    setModalOpen(false);
  };

  const openCreate = () => {
    setEditing(null);
    setTitle(undefined);
    setImageUrl(undefined);
    setCategory(SHARED_CATEGORIES[0]);
    setEstimatedBudget(undefined);
    setActualSpend("");
    setPurchaseUrl(undefined);
    setPriority("NORMAL");
    setStatus("PENDING");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (item: SharedItemDTO) => {
    setEditing(item);
    setTitle(item.title);
    setImageUrl(item.imageUrl ?? "");
    setCategory(item.category);
    setEstimatedBudget(
      item.estimatedBudget != null ? String(item.estimatedBudget) : ""
    );
    setActualSpend(item.actualSpend != null ? String(item.actualSpend) : "");
    setPurchaseUrl(item.purchaseUrl ?? "");
    setPriority(item.priority);
    setStatus(item.status);
    setNotes(item.notes ?? "");
    setModalOpen(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scope", "SPACE");
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      setImageUrl(data.url);
    } else {
      showToast(data.error || "图片上传失败", "error");
    }
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title.trim() || (purchaseUrl === importedUrl ? linkTitle : "");
    if (pending || saving || !name) return;
    setSaving(true);
    try {
      const payload = {
        title: name,
        imageUrl: imageUrl.trim() || null,
        category,
        estimatedBudget: estimatedBudget ? Number(estimatedBudget) : null,
        actualSpend: actualSpend ? Number(actualSpend) : null,
        purchaseUrl: purchaseUrl.trim() || null,
        priority,
        status,
        notes: notes.trim() || null,
      };
      const res = await fetch(
        editing ? `/api/shared-items/${editing.id}` : "/api/shared-items",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "保存失败", "error");
        return;
      }
      showToast(editing ? "已更新共同物品" : "已加入共同生活清单");
      closeForm();
      fetchItems();
    } finally {
      setSaving(false);
    }
  };

  const toggleComplete = async (item: SharedItemDTO) => {
    const nextStatus = item.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    const res = await fetch(`/api/shared-items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      showToast(
        nextStatus === "COMPLETED" ? "又共同搞定一件生活小事" : "已恢复待添置"
      );
      fetchItems();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/shared-items/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("已从共同清单移除");
      fetchItems();
    }
  };

  const pendingItems = items.filter((i) => i.status !== "COMPLETED");
  const totalBudget = pendingItems.reduce(
    (sum, i) => sum + (i.estimatedBudget ?? 0),
    0
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">
              共同生活清单
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              家里缺的小物件、准备换新的家电、以及一起攒钱完成的大件计划
            </p>
          </div>
          <Button type="button" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            <span>添加共同物品</span>
          </Button>
        </div>

        {/* 轻量预算概览 + 筛选 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: "ALL", label: "全部" },
              ...SHARED_STATUSES.map((s) => ({ value: s.value, label: s.label })),
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`filter-tab ${
                  statusFilter === tab.value
                    ? "bg-terracotta text-on-accent"
                    : "text-ink-secondary hover:bg-soft hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-32 h-8 text-xs"
            >
              <option value="ALL">全部分类</option>
              {SHARED_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center gap-4 text-xs text-ink-secondary">
            <span>
              待添置{" "}
              <strong className="text-ink font-semibold tabular-nums">
                {pendingItems.length}
              </strong>{" "}
              项
            </span>
            <span className="text-line-strong">|</span>
            <span>
              预计共需预算{" "}
              <strong className="text-ink font-semibold tabular-nums">
                ¥{totalBudget.toLocaleString("zh-CN")}
              </strong>
            </span>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            illustration={<GiftBoxIllustration className="w-24 h-24" />}
            title="共同生活清单暂无记录"
            description="把家里缺的生活用品、想换的咖啡机或大件攒钱计划记在这里，两个人一起规划。"
            action={
              <Button type="button" onClick={openCreate}>
                <Plus className="w-4 h-4" />
                <span>添置第一件共同物品</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((item) => {
              const completed = item.status === "COMPLETED";
              return (
                <div
                  key={item.id}
                  className={`card-surface rounded-2xl p-4 flex gap-4 transition-all ${
                    completed ? "opacity-75" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleComplete(item)}
                    className="mt-0.5 shrink-0 text-ink-tertiary hover:text-sage transition-colors cursor-pointer self-start"
                    aria-label={completed ? "标为待添置" : "标为已购置"}
                  >
                    {completed ? (
                      <CheckCircle2 className="w-5 h-5 text-sage" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3
                          className={`text-base font-semibold ${
                            completed ? "line-through text-ink-secondary" : "text-ink"
                          }`}
                        >
                          {item.title}
                        </h3>
                        <p className="text-xs text-ink-tertiary mt-0.5">
                          {item.creator.nickname} 添加 · {item.category}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-ink tabular-nums shrink-0">
                        {formatPriceRange(
                          item.actualSpend ?? item.estimatedBudget,
                          null
                        )}
                      </span>
                    </div>

                    {item.imageUrl && (
                      <div className="aspect-[16/9] w-full max-w-[220px] rounded-xl overflow-hidden border border-line bg-soft">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        tone={
                          item.priority === "URGENT"
                            ? "terracotta"
                            : item.priority === "DREAM"
                            ? "sage"
                            : "neutral"
                        }
                      >
                        {item.status === "SAVING" && (
                          <PiggyBank className="w-3 h-3" />
                        )}
                        {getSharedPriorityLabel(item.priority)}
                      </Badge>
                      <Badge tone={completed ? "sage" : "neutral"}>
                        {getSharedStatusLabel(item.status)}
                      </Badge>
                    </div>

                    {item.notes && (
                      <p className="text-xs text-ink-secondary leading-5">
                        {item.notes}
                      </p>
                    )}

                    <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
                      <div>
                        {item.purchaseUrl && (
                          <a
                            {...productAnchorProps({ url: item.purchaseUrl }, showToast)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-terracotta hover:underline"
                          >
                            <span>查看商品</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(item)}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-ink-tertiary" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={closeForm}
        title={editing ? "编辑共同物品" : "添加共同添置物品"}
        subtitle="共同生活清单由双方一起维护，与秘密送礼计划完全独立"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && <ProductImport state={importer} mode="shared" />}
          <div>
            <FieldLabel required={!linkTitle || purchaseUrl !== importedUrl}>物品名称</FieldLabel>
            <Input
              onPaste={editing ? undefined : importer.pasteInTitle}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={purchaseUrl === importedUrl && linkTitle || "例如：极简卧室投影仪 / 洗碗机耗材"}
              maxLength={120}
              required={!linkTitle || purchaseUrl !== importedUrl}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>分类</FieldLabel>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {SHARED_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>添置节奏</FieldLabel>
              <Select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                {SHARED_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel hint="元">预计预算</FieldLabel>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={estimatedBudget}
                onChange={(e) => setEstimatedBudget(e.target.value)}
                placeholder="参考预算"
              />
            </div>
            <div>
              <FieldLabel>当前状态</FieldLabel>
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                {SHARED_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel hint="元，可选">实际花费</FieldLabel>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={actualSpend}
                onChange={(e) => setActualSpend(e.target.value)}
                placeholder="购入后填写"
              />
            </div>
          </div>

          <div>
            <FieldLabel hint="可选">参考图片</FieldLabel>
            <div className="flex items-center gap-3">
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt=""
                  className="w-14 h-14 rounded-xl object-cover border border-line"
                />
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line bg-soft text-xs text-ink cursor-pointer hover:bg-muted">
                <Upload className="w-3.5 h-3.5" />
                <span>上传图片</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUpload}
                  className="hidden"
                />
              </label>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="或粘贴图片 URL"
                className="flex-1"
              />
            </div>
          </div>

          <div>
            <FieldLabel hint="可选">商品参考链接</FieldLabel>
            <Input
              value={purchaseUrl}
              onChange={(e) => setPurchaseUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div>
            <FieldLabel>尺寸要求 / 选购备注</FieldLabel>
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：测量好床头柜宽度 45cm，双十一凑单买更划算"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={closeForm}
            >
              取消
            </Button>
            <Button type="submit" disabled={saving || pending}>
              <ShoppingBag className="w-4 h-4" />
              <span>{saving ? "保存中..." : pending ? "正在识别…" : !title.trim() && linkTitle && purchaseUrl === importedUrl ? "先存链接" : "保存共同物品"}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
