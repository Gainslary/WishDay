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
  getGiverTypesForKind,
  getWishKindLabel,
  safeJsonParseArray,
  videoCaption,
} from "@/lib/constants";
import { formatChineseDate } from "@/lib/dates";
import { useAuth } from "./auth-provider";
import { useToast } from "./toast-provider";
import { Badge, Button, FieldLabel, Input, Select, Textarea } from "./ui";
import { desireTone, type WishDTO } from "./wish-card";

interface DateOption {
  id: string;
  title: string;
  dateStr: string;
}

export interface WishDetailProps {
  wish: WishDTO;
  mode: "mine" | "partner";
  variant: "modal" | "page";
  onClose: () => void;
  onEdit?: (wish: WishDTO) => void;
  onChanged: () => void;
}

export function WishDetailContent({ wish, mode, variant, onClose, onEdit, onChanged }: WishDetailProps) {
  const item = wish.kind === "ITEM";
  const dish = wish.kind === "DISH";
  const [manualShare, setManualShare] = useState("");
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
  const [photos, setPhotos] = useState<string[]>(wish.images.length ? wish.images.slice(0, 9) : wish.coverImage ? [wish.coverImage] : []);

  // 秘密送礼快捷添加状态
  const [secretStage, setSecretStage] = useState<"SAVED" | "PLANNED" | "PURCHASED">(
    "PLANNED"
  );
  const [plannedDate, setPlannedDate] = useState(wish.expectedDate ?? "");
  const [secretOccasionId, setSecretOccasionId] = useState("");
  const [secretNote, setSecretNote] = useState("");

  useEffect(() => {
    fetch("/api/dates")
      .then((r) => (r.ok ? r.json() : { dates: [] }))
      .then((d) => setDates(d.dates ?? []))
      .catch(() => {});
  }, []);

  async function shareWish() {
    if (wish.visibility !== "PARTNER") return;
    const url = window.location.origin + "/wishes/" + wish.id;
    const text = (dish ? "周末想吃你做的「" + wish.title + "」，点这里一起看看做法吧：" :
      item ? "我记了一个小心愿「" + wish.title + "」，点这里看看：" :
      "想和你一起去打卡「" + wish.title + "」，点这里看详情：") + url;
    try {
      await navigator.clipboard.writeText(text);
      setManualShare("");
      showToast("已复制分享链接，直接发到微信或 QQ，TA 点击即可跳转查看");
    } catch {
      setManualShare(text);
      showToast("请长按复制下方分享文案，再发给 TA", "info");
    }
  }

  const gallery =
    wish.images.length > 0
      ? wish.images
      : wish.coverImage
      ? [wish.coverImage]
      : [];

  const handleTogglePause = async () => {
    setBusy(true);
    try {
      const nextStatus = wish.status === "WISHING" ? "PAUSED" : "WISHING";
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
      if (variant === "modal") onClose();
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
      if (variant === "modal") onChanged();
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
      if (variant === "modal") onClose();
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
      if (variant === "modal") onClose();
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
    <>
      {subMode !== "view" && (
        <h2 className="mb-4 font-semibold">{subMode === "fulfill" ? "实现心愿 · 存入回忆" : "悄悄加入秘密送礼计划"}</h2>
      )}
      {subMode === "view" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {variant === "page" ? <h1 className="text-xl font-semibold wrap-anywhere">{wish.title}</h1> :
              <Badge tone="sage">{getWishKindLabel(wish.kind)}</Badge>}
            <Button type="button" size="sm" disabled={wish.visibility !== "PARTNER"} onClick={shareWish}>
              <Copy className="size-4" />分享给 TA
            </Button>
          </div>
          {wish.visibility !== "PARTNER" && <p className="text-xs text-ink-secondary">当前为私密草稿，切换为伴侣可见后可分享给 TA</p>}
          {manualShare && <Textarea aria-label="分享文案" readOnly value={manualShare} onFocus={e => e.target.select()} />}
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
            {item && <Badge tone="neutral">{getNeedTypeLabel(wish.needType)}</Badge>}
            <Badge tone={wish.status === "FULFILLED" ? "sage" : "neutral"}>
              {getWishStatusLabel(wish.status)}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-soft border border-line">
            {wish.kind === "PLACE" && wish.meta.location && (
              <div className="sm:col-span-2">
                <FieldLabel>地点 / 商圈</FieldLabel>
                <p className="text-sm wrap-anywhere">{wish.meta.location}</p>
                <Button type="button" size="sm" variant="ghost" onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(wish.meta.location ?? "");
                    showToast("已复制地址");
                  } catch { showToast("请长按地址手动复制", "info"); }
                }}><Copy className="size-3" />复制地址</Button>
              </div>
            )}
            {wish.kind === "PLACE" && wish.meta.sceneTag && <div><Badge tone="sage" className="whitespace-normal wrap-anywhere">{wish.meta.sceneTag}</Badge></div>}
            {(item || wish.priceMin != null || wish.priceMax != null) && <div>
              <div className="text-xs text-ink-tertiary">{item ? "预计预算" : dish ? "食材参考预算" : "人均预算"}</div>
              <div className="text-base font-semibold text-ink mt-0.5 tabular-nums">
                {formatPriceRange(wish.priceMin, wish.priceMax)}
              </div>
            </div>}
            {(item || wish.specs) && <div>
              <div className="text-xs text-ink-tertiary">{item ? "规格偏好" : dish ? "口味偏好" : "必点 / 游玩提醒"}</div>
              <div className="text-sm text-ink mt-0.5">
                {wish.specs || "未指定特殊规格"}
              </div>
            </div>}
            {wish.expectedDate && (
              <div>
                <div className="text-xs text-ink-tertiary flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  期待日期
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

          {dish && <RecipeDetails wish={wish} />}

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
                {item ? "商品购买链接" : dish ? "食谱 / 图文链接" : "店铺 / 攻略 / 导航链接"}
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
                      if (variant === "modal") onClose();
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

                {wish.status === "FULFILLED" ? (
                  <Button type="button" variant="sage" size="sm" disabled={busy} onClick={handleTogglePause}>再许一次</Button>
                ) : (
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
            ) : !item ? (
              <p className="text-sm text-sage">{dish ? "挑个周末，和 TA 一起下厨吧。" : "约个好日子，和 TA 一起去打卡吧。"}</p>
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
              <FieldLabel>实现方式</FieldLabel>
              <Select
                value={giverType}
                onChange={(e) =>
                  setGiverType(e.target.value as "SELF" | "PARTNER" | "TOGETHER")
                }
              >
                {getGiverTypesForKind(wish.kind).map((g) => (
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
            <FieldLabel>留下一张纪念照</FieldLabel>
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
              placeholder="记下心愿实现时的心情…"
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
    </>
  );
}

function RecipeDetails({ wish }: { wish: WishDTO }) {
  const { showToast } = useToast();
  const { ingredients = [], tutorial, author, durationSec } = wish.meta;
  const storageKey = "wishday:prep:" + wish.id;
  const [checked, setChecked] = useState<number[]>(() => {
    try {
      return safeJsonParseArray<number>(localStorage.getItem(storageKey)).filter(i => Number.isInteger(i) && i >= 0 && i < ingredients.length);
    } catch { return []; }
  });
  const [expanded, setExpanded] = useState<number | null>(null);
  function update(next: number[]) {
    setChecked(next);
    try {
      if (next.length) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
    } catch { /* 禁用本地存储时仅在本次查看期间保留勾选。 */ }
  }

  return (
    <>
      {ingredients.length > 0 && (
        <section className="rounded-2xl bg-sage-soft p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">食材备菜清单 · 已备 {checked.length}/{ingredients.length}</h3>
            <button type="button" className="text-xs text-sage" onClick={() => update([])}>清空勾选</button>
          </div>
          <div className="grid gap-x-3 sm:grid-cols-2">
            {ingredients.map((line, i) => (
              <label key={i} className="flex items-center gap-2 py-2 text-sm cursor-pointer">
                <input type="checkbox" className="size-4 shrink-0 accent-sage" checked={checked.includes(i)}
                  onChange={e => update(e.target.checked ? [...checked, i] : checked.filter(n => n !== i))} />
                <span className={checked.includes(i) ? "line-through text-ink-tertiary wrap-anywhere" : "wrap-anywhere"}>{line}</span>
              </label>
            ))}
          </div>
        </section>
      )}
      {!!tutorial?.videoLinks?.length && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">视频教程</h3>
          {tutorial.videoLinks.map((link, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3 text-xs">
              <Badge tone="terracotta">{link.platform}</Badge>
              {i === 0 && <span>{videoCaption(author, durationSec)}</span>}
              <a {...productAnchorProps(link, showToast)} target="_blank" rel="noopener noreferrer"
                className="ml-auto flex items-center gap-1 text-terracotta py-2"><PlayCircle className="size-4" />前往 App 观看</a>
              <button type="button" className="p-2" onClick={() => copyProductLinkText(link, showToast)}>
                {link.shareText ? "复制口令" : "复制链接"}
              </button>
            </div>
          ))}
        </section>
      )}
      {!!tutorial?.images?.length && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">图片教程 <span className="text-xs font-normal text-ink-secondary">点击查看全图</span></h3>
          <div className="grid grid-cols-3 gap-2">
            {tutorial.images.map((image, i) => (
              <button key={i} type="button" className={expanded === i ? "col-span-3 cursor-zoom-out" : "cursor-zoom-in"}
                aria-expanded={expanded === i} onClick={() => setExpanded(expanded === i ? null : i)}>
                <img alt={"步骤图 " + (i + 1)} src={image} referrerPolicy="no-referrer"
                  className={"w-full rounded-xl " + (expanded === i ? "h-auto" : "aspect-square object-cover object-top")} />
              </button>
            ))}
          </div>
        </section>
      )}
      {tutorial?.text && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">文字教程 {!tutorial.videoLinks?.length && author && " · " + author}</h3>
          <p className="whitespace-pre-wrap wrap-anywhere text-[15px] leading-8 rounded-xl bg-soft p-4">{tutorial.text}</p>
        </section>
      )}
    </>
  );
}
