"use client";

import { productAnchorProps } from "@/lib/app-deep-link";

import { ProductImport, useProductImport } from "@/components/product-import";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Lock,
  Plus,
  Gift,
  Calendar,
  ExternalLink,
  CheckCircle2,
  Edit3,
  Trash2,
  Sparkles,
  Upload,
  ShieldCheck,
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
import { SecretEnvelopeIllustration } from "@/components/illustrations";
import {
  formatPriceRange,
  getSecretStageLabel,
  SECRET_STAGES,
} from "@/lib/constants";
import { formatChineseDate } from "@/lib/dates";

interface SecretPlanDTO {
  id: string;
  giftTitle: string;
  giftImage: string | null;
  stage: string;
  plannedDate: string | null;
  actualPrice: number | null;
  purchaseChannel: string | null;
  purchaseUrl: string | null;
  occasionId: string | null;
  secretNote: string | null;
  deliveredAt: string | null;
  createdAt: string;
  targetWish: {
    id: string;
    title: string;
    coverImage: string | null;
    priceMin: number | null;
    priceMax: number | null;
    specs: string | null;
    status: string;
  } | null;
  occasion: {
    id: string;
    title: string;
    dateStr: string;
  } | null;
}

interface DateOption {
  id: string;
  title: string;
  dateStr: string;
}

export default function SecretGiftsPage() {
  const { user, partner } = useAuth();
  const { showToast } = useToast();

  const [plans, setPlans] = useState<SecretPlanDTO[]>([]);
  const [dates, setDates] = useState<DateOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState("ALL");

  // 新建 / 编辑秘密礼物弹窗
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SecretPlanDTO | null>(null);
  const importer = useProductImport("SECRET");
  const { product, pending, linkTitle } = importer;
  const [manualGiftTitle, setGiftTitle] = useState<string>();
  const giftTitle = manualGiftTitle ?? product.title ?? "";
  const [manualGiftImage, setGiftImage] = useState<string>();
  const giftImage = manualGiftImage ?? product.coverImage ?? "";
  const [stage, setStage] = useState("PLANNED");
  const [plannedDate, setPlannedDate] = useState("");
  const [actualPrice, setActualPrice] = useState("");
  const [manualPurchaseChannel, setPurchaseChannel] = useState<string>();
  const purchaseChannel = manualPurchaseChannel ?? (product.platform === "其他" ? "" : product.platform);
  const [manualPurchaseUrl, setPurchaseUrl] = useState<string>();
  const importedUrl = product.canonicalUrl ?? product.url;
  const purchaseUrl = manualPurchaseUrl ?? importedUrl ?? "";
  const [occasionId, setOccasionId] = useState("");
  const [secretNote, setSecretNote] = useState("");
  const [saving, setSaving] = useState(false);

  // 送出并公开到回忆弹窗
  const [deliverPlan, setDeliverPlan] = useState<SecretPlanDTO | null>(null);
  const [achievedDate, setAchievedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [deliverOccasionId, setDeliverOccasionId] = useState("");
  const [deliverMessage, setDeliverMessage] = useState("");
  const [deliverReflection, setDeliverReflection] = useState("");
  const [deliverPhotos, setDeliverPhotos] = useState<string[]>([]);
  const [markWishFulfilled, setMarkWishFulfilled] = useState(true);
  const [delivering, setDelivering] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ stage: stageFilter });
      const [pRes, dRes] = await Promise.all([
        fetch(`/api/secret-gifts?${qs.toString()}`, { cache: "no-store" }),
        fetch("/api/dates", { cache: "no-store" }),
      ]);
      if (pRes.ok) {
        const pData = await pRes.json();
        setPlans(pData.plans ?? []);
      }
      if (dRes.ok) {
        const dData = await dRes.json();
        setDates(dData.dates ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [stageFilter]);

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener("wishday:refresh", handler);
    return () => window.removeEventListener("wishday:refresh", handler);
  }, [loadData]);

  const closeForm = () => {
    importer.change("");
    setEditModalOpen(false);
  };

  const openCreateCustom = () => {
    setEditingPlan(null);
    setGiftTitle(undefined);
    setGiftImage(undefined);
    setStage("PLANNED");
    setPlannedDate("");
    setActualPrice("");
    setPurchaseChannel(undefined);
    setPurchaseUrl(undefined);
    setOccasionId("");
    setSecretNote("");
    setEditModalOpen(true);
  };

  const openEdit = (p: SecretPlanDTO) => {
    setEditingPlan(p);
    setGiftTitle(p.giftTitle);
    setGiftImage(p.giftImage ?? "");
    setStage(p.stage);
    setPlannedDate(p.plannedDate ?? "");
    setActualPrice(p.actualPrice != null ? String(p.actualPrice) : "");
    setPurchaseChannel(p.purchaseChannel ?? "");
    setPurchaseUrl(p.purchaseUrl ?? "");
    setOccasionId(p.occasionId ?? "");
    setSecretNote(p.secretNote ?? "");
    setEditModalOpen(true);
  };

  const openDeliver = (p: SecretPlanDTO) => {
    setDeliverPlan(p);
    setAchievedDate(new Date().toISOString().slice(0, 10));
    setDeliverOccasionId(p.occasionId ?? "");
    setDeliverMessage("");
    setDeliverReflection("");
    setDeliverPhotos(p.giftImage ? [p.giftImage] : []);
    setMarkWishFulfilled(true);
  };

  const handleSecretUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    // 上传的凭证图设为 SECRET 作用域，在公开送出前伴侣绝对读不到
    fd.append("scope", "SECRET");
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      setGiftImage(data.url);
    } else {
      showToast(data.error || "图片上传失败", "error");
    }
    e.target.value = "";
  };

  const handleDeliverPhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scope", "SPACE");
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      setDeliverPhotos((prev) => [...prev, data.url]);
    } else {
      showToast(data.error || "图片上传失败", "error");
    }
    e.target.value = "";
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = giftTitle.trim() || (purchaseUrl === importedUrl ? linkTitle : "");
    if (pending || saving || !name) return;
    setSaving(true);
    try {
      const payload = {
        giftTitle: name,
        giftImage: giftImage.trim() || null,
        stage,
        plannedDate: plannedDate || null,
        actualPrice: actualPrice ? Number(actualPrice) : null,
        purchaseChannel: purchaseChannel.trim() || null,
        purchaseUrl: purchaseUrl.trim() || null,
        occasionId: occasionId || null,
        secretNote: secretNote.trim() || null,
      };
      const res = await fetch(
        editingPlan ? `/api/secret-gifts/${editingPlan.id}` : "/api/secret-gifts",
        {
          method: editingPlan ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "保存失败", "error");
        return;
      }
      showToast(editingPlan ? "秘密送礼计划已更新" : "已添加秘密送礼计划");
      closeForm();
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/secret-gifts/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("已删除该条秘密送礼计划");
      loadData();
    }
  };

  const handleConfirmDeliver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverPlan) return;
    setDelivering(true);
    try {
      const res = await fetch(`/api/secret-gifts/${deliverPlan.id}/deliver`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          achievedDate,
          photos: deliverPhotos,
          occasionId: deliverOccasionId || null,
          message: deliverMessage.trim() || null,
          reflection: deliverReflection.trim() || null,
          markWishFulfilled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "公开回忆失败", "error");
        return;
      }
      showToast("礼物已送出，惊喜正式存入你们的回忆时间线");
      setDeliverPlan(null);
      loadData();
    } finally {
      setDelivering(false);
    }
  };

  const activePlans = plans.filter((p) => p.stage !== "DELIVERED");
  const totalSpent = plans
    .filter((p) => p.stage === "PURCHASED" || p.stage === "DELIVERED")
    .reduce((sum, p) => sum + (p.actualPrice ?? 0), 0);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* 隐私保护声明条 */}
        <div className="rounded-2xl p-4 sm:p-5 bg-secret-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-secret text-on-accent flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold text-ink wrap-anywhere">
                  {user?.nickname}的秘密送礼手账
                </h1>
                <Badge tone="secret">
                  <Lock className="w-3 h-3" />
                  <span>仅你可见</span>
                </Badge>
              </div>
              <p className="text-xs text-ink-secondary mt-1 leading-5">
                只有你能看到筹备细节。点击「确认送出并公开回忆」后，{partner?.nickname || "伴侣"}才能看到这份惊喜。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link href="/partner">
              <Button type="button" variant="secondary" size="sm">
                去挑礼物
              </Button>
            </Link>
            <Button
              type="button"
              variant="secret"
              size="sm"
              onClick={openCreateCustom}
              disabled={!partner}
            >
              <Plus className="w-4 h-4" />
              <span>记录额外惊喜</span>
            </Button>
          </div>
        </div>

        {/* 阶段筛选 + 花费统计 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-0.5 sm:gap-1.5">
            {[
              { value: "ALL", label: "全部" },
              ...SECRET_STAGES.map((s) => ({ value: s.value, label: s.label })),
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStageFilter(tab.value)}
                className={`filter-tab ${
                  stageFilter === tab.value
                    ? "bg-secret text-on-accent"
                    : "text-ink-secondary hover:bg-soft hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-ink-secondary">
            <span>
              进行中{" "}
              <strong className="text-ink tabular-nums">{activePlans.length}</strong>{" "}
              件
            </span>
            <span className="text-line-strong">|</span>
            <span>
              已购入花费{" "}
              <strong className="text-ink tabular-nums">
                ¥{totalSpent.toLocaleString("zh-CN")}
              </strong>
            </span>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : plans.length === 0 ? (
          <EmptyState
            illustration={<SecretEnvelopeIllustration className="w-24 h-24" />}
            title="秘密送礼手账还没有内容"
            description="去「TA 的心愿」挑选一件礼物悄悄加入计划，或者直接记录一个心愿之外的惊喜。"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/partner">
                  <Button type="button" variant="secret">
                    <Gift className="w-4 h-4" />
                    <span>逛逛 TA 的心愿</span>
                  </Button>
                </Link>
                {partner && (
                  <Button type="button" variant="secondary" onClick={openCreateCustom}>
                    <Plus className="w-4 h-4" />
                    <span>添加额外惊喜</span>
                  </Button>
                )}
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plans.map((p) => {
              const img = p.giftImage || p.targetWish?.coverImage;
              const isDelivered = p.stage === "DELIVERED";
              return (
                <div
                  key={p.id}
                  className="card-surface rounded-2xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex gap-4">
                    <div className="w-24 h-24 rounded-xl overflow-hidden bg-soft border border-line shrink-0 flex items-center justify-center">
                      {img ? (
                        <img
                          src={img}
                          alt={p.giftTitle}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Gift className="w-7 h-7 text-secret/60" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold text-ink line-clamp-2">
                          {p.giftTitle}
                        </h3>
                        <Badge
                          tone={
                            isDelivered
                              ? "sage"
                              : p.stage === "PURCHASED"
                              ? "terracotta"
                              : "secret"
                          }
                        >
                          {getSecretStageLabel(p.stage)}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-secondary">
                        {p.actualPrice != null ? (
                          <span className="tabular-nums font-medium text-ink">
                            实付 {formatPriceRange(p.actualPrice, null)}
                          </span>
                        ) : p.targetWish ? (
                          <span className="tabular-nums">
                            心愿参考{" "}
                            {formatPriceRange(
                              p.targetWish.priceMin,
                              p.targetWish.priceMax
                            )}
                          </span>
                        ) : null}

                        {p.purchaseChannel && <span>渠道：{p.purchaseChannel}</span>}
                      </div>

                      {(p.occasion || p.plannedDate) && (
                        <div className="text-xs text-secret flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {p.occasion ? p.occasion.title : ""}
                            {p.occasion && p.plannedDate ? " · " : ""}
                            {p.plannedDate
                              ? `计划 ${formatChineseDate(p.plannedDate)} 送出`
                              : ""}
                          </span>
                        </div>
                      )}

                      {p.secretNote && (
                        <p className="text-xs text-ink-secondary bg-soft rounded-xl px-3 py-2 leading-5">
                          {p.secretNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(p)}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>编辑</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(p.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-ink-tertiary" />
                      </Button>
                      {p.purchaseUrl && (
                        <a
                          {...productAnchorProps({ url: p.purchaseUrl }, showToast)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-terracotta px-2 py-1"
                        >
                          <span>购买链接</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {!isDelivered ? (
                      <Button
                        type="button"
                        variant="sage"
                        size="sm"
                        onClick={() => openDeliver(p)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>确认送出并公开回忆</span>
                      </Button>
                    ) : (
                      <Link
                        href="/memories"
                        className="text-xs text-sage font-medium hover:underline inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>已公开在回忆时间线</span>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 新建 / 编辑秘密送礼弹窗 */}
      <Modal
        open={editModalOpen}
        onClose={closeForm}
        title={editingPlan ? "编辑秘密送礼计划" : "记录秘密送礼计划"}
        subtitle="所有信息仅你可见，完全保密"
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          {!editingPlan && <ProductImport state={importer} mode="secret" />}
          <div>
            <FieldLabel required={!linkTitle || purchaseUrl !== importedUrl}>礼物名称</FieldLabel>
            <Input
              onPaste={editingPlan ? undefined : importer.pasteInTitle}
              value={giftTitle}
              onChange={(e) => setGiftTitle(e.target.value)}
              placeholder={purchaseUrl === importedUrl && linkTitle || "例如：羊绒围巾 / 定制胶片相册"}
              maxLength={120}
              required={!linkTitle || purchaseUrl !== importedUrl}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>筹备阶段</FieldLabel>
              <Select value={stage} onChange={(e) => setStage(e.target.value)}>
                {SECRET_STAGES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel hint="可选">预计赠送日期</FieldLabel>
              <Input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel hint="元，可选">实际购买金额</FieldLabel>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={actualPrice}
                onChange={(e) => setActualPrice(e.target.value)}
                placeholder="购入后记录实付金额"
              />
            </div>
            <div>
              <FieldLabel hint="可选">购买渠道</FieldLabel>
              <Input
                value={purchaseChannel}
                onChange={(e) => setPurchaseChannel(e.target.value)}
                placeholder="例如：淘宝官方店 / 线下专柜"
              />
            </div>
          </div>

          <div>
            <FieldLabel hint="可选">关联重要日期</FieldLabel>
            <Select
              value={occasionId}
              onChange={(e) => setOccasionId(e.target.value)}
            >
              <option value="">不关联特定日期</option>
              {dates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}（{d.dateStr}）
                </option>
              ))}
            </Select>
          </div>

          <div>
            <FieldLabel hint="可选">商品或订单链接</FieldLabel>
            <Input
              value={purchaseUrl}
              onChange={(e) => setPurchaseUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div>
            <FieldLabel hint="私密存储，未送出前伴侣无权读取">礼物照片或凭证</FieldLabel>
            <div className="flex items-center gap-3">
              {giftImage && (
                <img
                  src={giftImage}
                  alt=""
                  className="w-14 h-14 rounded-xl object-cover border border-line"
                />
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line bg-soft text-xs text-ink cursor-pointer hover:bg-muted">
                <Upload className="w-3.5 h-3.5" />
                <span>上传私密图片</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSecretUpload}
                  className="hidden"
                />
              </label>
              <Input
                value={giftImage}
                onChange={(e) => setGiftImage(e.target.value)}
                placeholder="或粘贴图片地址"
                className="flex-1"
              />
            </div>
          </div>

          <div>
            <FieldLabel>私密备注</FieldLabel>
            <Textarea
              rows={3}
              value={secretNote}
              onChange={(e) => setSecretNote(e.target.value)}
              placeholder="藏在衣柜上层盒子里，记得买一束洋桔梗配着送..."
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
            <Button type="submit" variant="secret" disabled={saving || pending}>
              {saving ? "保存中..." : pending ? "正在识别…" : !giftTitle.trim() && linkTitle && purchaseUrl === importedUrl ? "先存链接" : "保存秘密计划"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 确认已送出并公开回忆弹窗 */}
      <Modal
        open={Boolean(deliverPlan)}
        onClose={() => setDeliverPlan(null)}
        title="确认礼物已送出 · 公开成回忆"
        subtitle="确认后，这份心意将出现在两个人的「我们的回忆」时间线中"
      >
        {deliverPlan && (
          <form onSubmit={handleConfirmDeliver} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-sage-soft border border-sage/25 text-xs text-sage leading-5">
              即将把「<strong>{deliverPlan.giftTitle}</strong>」归档为双人共享的回忆。
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>送出 / 实现日期</FieldLabel>
                <Input
                  type="date"
                  value={achievedDate}
                  onChange={(e) => setAchievedDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <FieldLabel>对应的重要日子</FieldLabel>
                <Select
                  value={deliverOccasionId}
                  onChange={(e) => setDeliverOccasionId(e.target.value)}
                >
                  <option value="">日常惊喜</option>
                  {dates.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}（{d.dateStr}）
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <FieldLabel>纪念照片</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {deliverPhotos.map((p, idx) => (
                  <img
                    key={p + idx}
                    src={p}
                    alt=""
                    className="w-16 h-16 rounded-xl object-cover border border-line"
                  />
                ))}
                <label className="w-16 h-16 rounded-xl border border-dashed border-line-strong bg-soft flex flex-col items-center justify-center text-[11px] text-ink-secondary cursor-pointer">
                  <Upload className="w-4 h-4 mb-0.5" />
                  <span>加照片</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleDeliverPhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <FieldLabel>想对 {partner?.nickname || "TA"} 说的话</FieldLabel>
              <Input
                value={deliverMessage}
                onChange={(e) => setDeliverMessage(e.target.value)}
                placeholder="例如：三周年快乐，愿你一直被温柔以待"
              />
            </div>

            <div>
              <FieldLabel>记录一个小感想</FieldLabel>
              <Textarea
                rows={3}
                value={deliverReflection}
                onChange={(e) => setDeliverReflection(e.target.value)}
                placeholder="记下 TA 拆开礼物那一刻的样子..."
              />
            </div>

            {deliverPlan.targetWish && (
              <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={markWishFulfilled}
                  onChange={(e) => setMarkWishFulfilled(e.target.checked)}
                  className="rounded accent-sage"
                />
                <span>同时将伴侣的对应心愿标记为「已实现」</span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDeliverPlan(null)}
              >
                取消
              </Button>
              <Button type="submit" variant="sage" disabled={delivering}>
                <Sparkles className="w-4 h-4" />
                <span>{delivering ? "正在公开..." : "确认送出并存为回忆"}</span>
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
