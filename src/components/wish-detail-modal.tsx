"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { copyProductLinkText, productAnchorProps } from "@/lib/app-deep-link";
import {
  Copy,
  ExternalLink,
  Gift,
  CheckCircle2,
  Edit3,
  Trash2,
  PauseCircle,
  PlayCircle,
  Calendar,
  Tag,
  Lock,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  formatPriceRange,
  getDesireLabel,
  getNeedTypeLabel,
  getWishStatusLabel,
  GIVER_TYPES,
} from "@/lib/constants";
import { formatChineseDate } from "@/lib/dates";
import { useAuth } from "./auth-provider";
import { useToast } from "./toast-provider";
import { Badge, Button, FieldLabel, Input, Modal, Select, Textarea } from "./ui";
import { desireTone, type WishDTO } from "./wish-card";

interface DateOption {
  id: string;
  title: string;
  dateStr: string;
}

export function WishDetailModal({
  wish,
  mode,
  open,
  onClose,
  onEdit,
  onChanged,
}: {
  wish: WishDTO | null;
  mode: "mine" | "partner";
  open: boolean;
  onClose: () => void;
  onEdit?: (wish: WishDTO) => void;
  onChanged: () => void;
}) {
  const { partner, user } = useAuth();
  const { showToast } = useToast();

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [subMode, setSubMode] = useState<"view" | "fulfill" | "secret">("view");
  const [dates, setDates] = useState<DateOption[]>([]);
  const [busy, setBusy] = useState(false);

  // 归档回忆表单状态
  const [achievedDate, setAchievedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [giverType, setGiverType] = useState<"SELF" | "PARTNER" | "TOGETHER">("SELF");
  const [occasionId, setOccasionId] = useState("");
  const [message, setMessage] = useState("");
  const [reflection, setReflection] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);

  // 秘密送礼快捷添加状态
  const [secretStage, setSecretStage] = useState<"SAVED" | "PLANNED" | "PURCHASED">(
    "PLANNED"
  );
  const [plannedDate, setPlannedDate] = useState("");
  const [secretOccasionId, setSecretOccasionId] = useState("");
  const [secretNote, setSecretNote] = useState("");

  useEffect(() => {
    if (!open || !wish) return;
    setActiveImgIdx(0);
    setSubMode("view");
    setAchievedDate(new Date().toISOString().slice(0, 10));
    setGiverType("SELF");
    setOccasionId("");
    setMessage("");
    setReflection("");
    const initPhotos =
      wish.images.length > 0
        ? wish.images
        : wish.coverImage
        ? [wish.coverImage]
        : [];
    setPhotos(initPhotos);
    setSecretStage("PLANNED");
    setPlannedDate(wish.expectedDate ?? "");
    setSecretOccasionId("");
    setSecretNote("");

    fetch("/api/dates")
      .then((r) => (r.ok ? r.json() : { dates: [] }))
      .then((d) => setDates(d.dates ?? []))
      .catch(() => {});
  }, [open, wish]);

  if (!wish) return null;

  const gallery =
    wish.images.length > 0
      ? wish.images
      : wish.coverImage
      ? [wish.coverImage]
      : [];

  const handleTogglePause = async () => {
    setBusy(true);
    try {
      const nextStatus = wish.status === "PAUSED" ? "WISHING" : "PAUSED";
      const res = await fetch(`/api/wishes/${wish.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "操作失败", "error");
        return;
      }
      showToast(nextStatus === "PAUSED" ? "已暂时搁置该心愿" : "已重新放回心愿中");
      onChanged();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/wishes/${wish.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "删除失败", "error");
        return;
      }
      showToast("已移除该心愿");
      onChanged();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleFulfillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wishId: wish.id,
          title: wish.title,
          achievedDate,
          photos,
          giverType,
          giverName:
            giverType === "SELF"
              ? user?.nickname
              : giverType === "PARTNER"
              ? partner?.nickname ?? "伴侣"
              : "我们一起",
          occasionId: occasionId || null,
          message: message.trim() || null,
          reflection: reflection.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "归档回忆失败", "error");
        return;
      }
      showToast("心愿已实现，并存入我们的回忆时间线");
      onChanged();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleAddSecretGift = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/secret-gifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetWishId: wish.id,
          giftTitle: wish.title,
          giftImage: wish.coverImage || wish.images[0] || null,
          stage: secretStage,
          plannedDate: plannedDate || null,
          occasionId: secretOccasionId || null,
          purchaseUrl: wish.links[0]?.canonicalUrl || wish.links[0]?.url || null,
          secretNote: secretNote.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "加入秘密计划失败", "error");
        return;
      }
      showToast("已悄悄加入你的秘密送礼计划，TA 不会看到");
      onChanged();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleMemoryPhotoUpload = async (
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
      setPhotos((prev) => [...prev, data.url]);
    } else {
      showToast(data.error || "图片上传失败", "error");
    }
    e.target.value = "";
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        subMode === "fulfill"
          ? "实现心愿 · 存入回忆"
          : subMode === "secret"
          ? "悄悄加入秘密送礼计划"
          : wish.title
      }
      subtitle={
        subMode === "secret"
          ? "这条送礼计划仅你本人可见，绝不会通知或展示给伴侣"
          : undefined
      }
      maxWidth="max-w-2xl"
    >
      {subMode === "view" && (
        <div className="space-y-5">
          {gallery.length > 0 && (
            <div className="space-y-2.5">
              <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-soft border border-line">
                <img
                  src={gallery[activeImgIdx] || gallery[0]}
                  alt={wish.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              {gallery.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {gallery.map((img, i) => (
                    <button
                      key={img + i}
                      type="button"
                      onClick={() => setActiveImgIdx(i)}
                      className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                        activeImgIdx === i ? "border-terracotta" : "border-line"
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={desireTone(wish.desireLevel)}>
              {getDesireLabel(wish.desireLevel)}
            </Badge>
            <Badge tone="neutral">{wish.category}</Badge>
            <Badge tone="neutral">{getNeedTypeLabel(wish.needType)}</Badge>
            <Badge tone={wish.status === "FULFILLED" ? "sage" : "neutral"}>
              {getWishStatusLabel(wish.status)}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-soft border border-line">
            <div>
              <div className="text-xs text-ink-tertiary">预计预算</div>
              <div className="text-base font-semibold text-ink mt-0.5 tabular-nums">
                {formatPriceRange(wish.priceMin, wish.priceMax)}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-tertiary">规格偏好</div>
              <div className="text-sm text-ink mt-0.5">
                {wish.specs || "未指定特殊规格"}
              </div>
            </div>
            {wish.expectedDate && (
              <div>
                <div className="text-xs text-ink-tertiary flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  期望获得日期
                </div>
                <div className="text-sm text-ink mt-0.5">
                  {formatChineseDate(wish.expectedDate)}
                </div>
              </div>
            )}
            <div>
              <div className="text-xs text-ink-tertiary flex items-center gap-1">
                <Tag className="w-3 h-3" />
                记录时间
              </div>
              <div className="text-sm text-ink mt-0.5">
                {formatChineseDate(wish.createdAt.slice(0, 10))}
              </div>
            </div>
          </div>

          {wish.reason && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-ink-secondary">
                心愿备注与种草理由
              </div>
              <p className="text-sm text-ink leading-6 whitespace-pre-wrap bg-surface border border-line rounded-xl p-3.5">
                {wish.reason}
              </p>
            </div>
          )}

          {wish.links.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-ink-secondary">
                商品购买链接
              </div>
              <div className="flex flex-wrap gap-2">
                {wish.links.map((link, idx) => {
                  const copyLabel = link.shareText?.trim() ? "复制口令" : "复制链接";
                  return (
                    <div className="inline-flex items-center gap-1" key={idx}>
                      <a
                        {...productAnchorProps(link, showToast)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-soft border border-line hover:border-terracotta/50 text-sm text-ink transition-colors"
                      >
                        <span>前往 {link.platform}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-terracotta" />
                      </a>
                      <button
                        type="button"
                        title={copyLabel}
                        aria-label={copyLabel}
                        className="p-2 rounded-xl text-ink-secondary hover:bg-soft hover:text-terracotta"
                        onClick={() => void copyProductLinkText(link, showToast)}
                      >
                        <Copy className="size-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
            {mode === "mine" ? (
              <>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onEdit?.(wish);
                    }}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>编辑</span>
                  </Button>
                  {wish.status !== "FULFILLED" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={handleTogglePause}
                    >
                      {wish.status === "PAUSED" ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>恢复心愿</span>
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>暂搁</span>
                        </>
                      )}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={busy}
                    onClick={handleDelete}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>删除</span>
                  </Button>
                </div>

                {wish.status !== "FULFILLED" && (
                  <Button
                    type="button"
                    variant="sage"
                    size="sm"
                    onClick={() => setSubMode("fulfill")}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>标记已实现并存回忆</span>
                  </Button>
                )}
              </>
            ) : (
              <div className="w-full flex items-center justify-between gap-3">
                {wish.mySecretPlan ? (
                  <>
                    <span className="text-xs text-secret flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      已加入你的秘密送礼计划（仅你可见）
                    </span>
                    <Link href="/secret" onClick={onClose}>
                      <Button type="button" variant="secret" size="sm">
                        去秘密送礼管理
                      </Button>
                    </Link>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-ink-tertiary">
                      想在特别的日子送给 TA？
                    </span>
                    <Button
                      type="button"
                      variant="secret"
                      onClick={() => setSubMode("secret")}
                    >
                      <Gift className="w-4 h-4" />
                      <span>加入我的秘密送礼计划</span>
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {subMode === "fulfill" && (
        <form onSubmit={handleFulfillSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>实现日期</FieldLabel>
              <Input
                type="date"
                value={achievedDate}
                onChange={(e) => setAchievedDate(e.target.value)}
                required
              />
            </div>
            <div>
              <FieldLabel>实现方式 / 谁送的礼物</FieldLabel>
              <Select
                value={giverType}
                onChange={(e) =>
                  setGiverType(e.target.value as "SELF" | "PARTNER" | "TOGETHER")
                }
              >
                {GIVER_TYPES.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <FieldLabel hint="可选">关联重要日期</FieldLabel>
            <Select
              value={occasionId}
              onChange={(e) => setOccasionId(e.target.value)}
            >
              <option value="">不关联特定日期（日常小确幸）</option>
              {dates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}（{d.dateStr}）
                </option>
              ))}
            </Select>
          </div>

          <div>
            <FieldLabel>留下一张实拍或礼物照片</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {photos.map((p, idx) => (
                <img
                  key={p + idx}
                  src={p}
                  alt=""
                  className="w-16 h-16 rounded-xl object-cover border border-line"
                />
              ))}
              <label className="w-16 h-16 rounded-xl border border-dashed border-line-strong bg-soft flex flex-col items-center justify-center text-[11px] text-ink-secondary cursor-pointer">
                <Upload className="w-4 h-4 mb-0.5" />
                <span>上传</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleMemoryPhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <FieldLabel>想说的话</FieldLabel>
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="例如：谢谢你一直记得我随口提过想要它"
            />
          </div>

          <div>
            <FieldLabel>简短感想</FieldLabel>
            <Textarea
              rows={3}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="记录收到礼物或自己买下它那一刻的心情..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSubMode("view")}
            >
              返回详情
            </Button>
            <Button type="submit" variant="sage" disabled={busy}>
              <Sparkles className="w-4 h-4" />
              <span>{busy ? "正在保存..." : "确认实现并归档回忆"}</span>
            </Button>
          </div>
        </form>
      )}

      {subMode === "secret" && (
        <form onSubmit={handleAddSecretGift} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-secret-soft border border-secret/25 text-xs text-secret flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              严格私密保护：即便是你标记为“已购买”，伴侣的心愿清单和首页都不会出现任何暗示或状态变更。
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>当前阶段</FieldLabel>
              <Select
                value={secretStage}
                onChange={(e) =>
                  setSecretStage(
                    e.target.value as "SAVED" | "PLANNED" | "PURCHASED"
                  )
                }
              >
                <option value="SAVED">先收藏为送礼灵感</option>
                <option value="PLANNED">计划购买</option>
                <option value="PURCHASED">已经购买好了</option>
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

          <div>
            <FieldLabel hint="可选">准备在哪个重要日子送出</FieldLabel>
            <Select
              value={secretOccasionId}
              onChange={(e) => setSecretOccasionId(e.target.value)}
            >
              <option value="">暂不绑定重要日期</option>
              {dates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}（{d.dateStr}）
                </option>
              ))}
            </Select>
          </div>

          <div>
            <FieldLabel>仅自己可见的送礼备忘</FieldLabel>
            <Textarea
              rows={3}
              value={secretNote}
              onChange={(e) => setSecretNote(e.target.value)}
              placeholder="例如：买奶白色包装，提前一周下单，顺便写一张小卡片..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSubMode("view")}
            >
              返回详情
            </Button>
            <Button type="submit" variant="secret" disabled={busy}>
              <Gift className="w-4 h-4" />
              <span>{busy ? "正在保存..." : "存入我的秘密送礼"}</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
