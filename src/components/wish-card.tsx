"use client";

import { productAnchorProps } from "@/lib/app-deep-link";
import { useToast } from "@/components/toast-provider";

import React from "react";
import {
  ExternalLink,
  Gift,
  Heart,
  Check,
  PauseCircle,
  EyeOff,
  Lock,
} from "lucide-react";
import {
  formatPriceRange,
  getDesireLabel,
  getNeedTypeLabel,
  getWishStatusLabel,
  getWishKindLabel,
  WISH_KINDS,
  type WishKind,
  type WishMeta,
  type WishLink,
} from "@/lib/constants";
import { Badge, Button } from "./ui";
import { WishCoverArt } from "./wish-cover-art";
import { cn } from "@/lib/utils";

export interface WishDTO {
  id: string;
  spaceId: string;
  kind: WishKind;
  meta: WishMeta;
  ownerId: string;
  owner?: { id: string; nickname: string; avatarUrl: string | null } | null;
  title: string;
  coverImage: string | null;
  images: string[];
  priceMin: number | null;
  priceMax: number | null;
  links: WishLink[];
  category: string;
  desireLevel: string;
  needType: string;
  status: string;
  specs: string | null;
  reason: string | null;
  expectedDate: string | null;
  visibility: string;
  fulfilledAt: string | null;
  createdAt: string;
  mySecretPlan?: { id: string; stage: string } | null;
}

export function desireTone(level: string): "neutral" | "sage" | "amber" | "terracotta" {
  switch (level) {
    case "OBSESSED":
      return "terracotta";
    case "STRONG":
      return "amber";
    case "MODERATE":
      return "sage";
    default:
      return "neutral";
  }
}

export function WishKindFilter({ value, onChange }: { value: string; onChange: (kind: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="心愿类型">
      {[{ value: "ALL", label: "全部" }, ...WISH_KINDS].map(k => (
        <button key={k.value} type="button" aria-pressed={value === k.value} onClick={() => onChange(k.value)}
          className={"cursor-pointer rounded-full border px-3 py-1.5 text-xs " + (value === k.value
            ? "border-terracotta bg-terracotta-soft text-terracotta" : "border-line text-ink-secondary hover:bg-soft")}>
          {k.label}
        </button>
      ))}
    </div>
  );
}

function wishSummary(wish: WishDTO) {
  const price = formatPriceRange(wish.priceMin, wish.priceMax);
  if (wish.kind === "PLACE") {
    return wish.meta.location || (wish.priceMin != null || wish.priceMax != null ? "人均 " + price : wish.meta.sceneTag || wish.category);
  }
  if (wish.kind !== "DISH") return price;
  const { ingredients, tutorial } = wish.meta;
  const types = [tutorial?.videoLinks?.length && "视频", tutorial?.images?.length && tutorial?.text
    ? "图文" : tutorial?.images?.length ? "图片" : tutorial?.text && "文字"].filter(Boolean);
  return [ingredients?.length && ingredients.length + " 种食材", types.length && types.join("·") + "教程"].filter(Boolean).join(" / ") || wish.category;
}

export function WishCard({
  wish,
  mode,
  view = "grid",
  compact = false,
  onSelect,
  onQuickSecret,
}: {
  wish: WishDTO;
  mode: "mine" | "partner";
  view?: "grid" | "list";
  compact?: boolean;
  onSelect: (wish: WishDTO) => void;
  onQuickSecret?: (wish: WishDTO) => void;
}) {
  const { showToast } = useToast();
  const cover = wish.coverImage || wish.images[0] || null;
  const priceText = wishSummary(wish);
  const item = wish.kind === "ITEM";
  const label = item ? getNeedTypeLabel(wish.needType) : getWishKindLabel(wish.kind);
  const firstLink = wish.links[0] ?? wish.meta.tutorial?.videoLinks?.[0];

  if (view === "list") {
    return (
      <article className="relative card-surface rounded-2xl p-3 flex items-center gap-4 hover:border-line-strong transition-colors group">
        <div className="relative size-20 rounded-xl overflow-hidden bg-soft shrink-0">
          {cover ? (
            <img
              src={cover}
              alt={wish.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover motion-safe:group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          ) : (
            <WishCoverArt kind={wish.kind} category={wish.category} />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 sm:gap-2">
            <h3 className="min-w-0 text-sm font-semibold">
              <button
                type="button"
                onClick={() => onSelect(wish)}
                className="block w-full truncate text-left cursor-pointer after:absolute after:inset-0 after:rounded-2xl hover:text-terracotta"
              >
                {wish.title}
              </button>
            </h3>
            <span className="text-sm font-medium text-ink tabular-nums truncate sm:max-w-[50%]">
              {priceText}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={desireTone(wish.desireLevel)}>
              {getDesireLabel(wish.desireLevel)}
            </Badge>
            <Badge tone="neutral">{wish.category}</Badge>
            <Badge tone="neutral">{label}</Badge>
            {wish.status === "FULFILLED" && (
              <Badge tone="sage">
                <Check className="w-3 h-3" />
                已实现
              </Badge>
            )}
            {wish.status === "PAUSED" && (
              <Badge tone="neutral">
                <PauseCircle className="w-3 h-3" />
                暂时搁置
              </Badge>
            )}
            {mode === "mine" && wish.visibility === "PRIVATE" && (
              <Badge tone="neutral">
                <EyeOff className="w-3 h-3" />
                仅自己可见
              </Badge>
            )}
            {mode === "partner" && wish.mySecretPlan && (
              <Badge tone="secret">
                <Lock className="w-3 h-3" />
                已加入我的秘密计划
              </Badge>
            )}
          </div>
          {wish.specs && (
            <p className="text-xs text-ink-secondary truncate">{item && "规格："}{wish.specs}</p>
          )}
        </div>

        {item && mode === "partner" && onQuickSecret && !wish.mySecretPlan && (
          <Button
            type="button"
            variant="secret"
            size="sm"
            onClick={() => onQuickSecret(wish)}
            className="relative shrink-0 hidden sm:inline-flex"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>秘密计划</span>
          </Button>
        )}
      </article>
    );
  }

  return (
    <article className="relative min-w-0 flex flex-col group">
      <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-soft mb-3">
        {cover ? (
          <img
            src={cover}
            alt=""
            referrerPolicy="no-referrer"
            className="size-full object-cover motion-safe:group-hover:scale-[1.025] transition-transform duration-300"
          />
        ) : (
          <WishCoverArt kind={wish.kind} category={wish.category} />
        )}

        <div className="absolute inset-x-2 top-2 flex flex-wrap gap-1">
          {!item && <Badge className="bg-surface/95 text-[11px]">{label}</Badge>}
          {mode === "mine" && wish.visibility === "PRIVATE" && (
            <Badge className="bg-surface/95 text-[11px]">
              <EyeOff className="size-3" />
              私密
            </Badge>
          )}
          {wish.status !== "WISHING" && (
            <Badge tone={wish.status === "FULFILLED" ? "sage" : "neutral"}>
              {getWishStatusLabel(wish.status)}
            </Badge>
          )}
        </div>
      </div>

      <h3 className={cn("text-sm sm:text-[15px] font-semibold leading-5", compact && "mb-auto")}>
        <button
          type="button"
          onClick={() => onSelect(wish)}
          className="block w-full text-left cursor-pointer after:absolute after:inset-0 after:rounded-2xl hover:text-terracotta transition-colors"
        >
          <span className="line-clamp-2 sm:line-clamp-1 wrap-anywhere">{wish.title}</span>
        </button>
      </h3>
      <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1 mt-1.5 text-xs sm:text-[13px]">
        {compact && item && firstLink ? (
          <a
            {...productAnchorProps(firstLink, showToast)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`在${firstLink.platform}查看${wish.title}，${priceText}`}
            title={firstLink.platform}
            className="relative inline-flex items-center gap-1 tabular-nums font-medium hover:text-terracotta"
          >
            {priceText}
            <ExternalLink className="size-3 text-ink-tertiary" />
          </a>
        ) : (
          <span className="font-medium tabular-nums truncate">{priceText}</span>
        )}
        <span className="flex items-center gap-1 text-ink-secondary">
          <Heart
            className={cn(
              "size-3.5 text-terracotta",
              wish.desireLevel === "OBSESSED" && "fill-current",
              wish.desireLevel === "STRONG" && "fill-terracotta/50",
              wish.desireLevel === "MODERATE" && "fill-terracotta/20"
            )}
          />
          {getDesireLabel(wish.desireLevel)}
        </span>
      </div>

      {!compact && (
        <>
          {wish.specs && <p className="mt-2 text-xs text-ink-secondary truncate">{wish.specs}</p>}
          <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-1.5 text-xs text-ink-tertiary">
            <span>{wish.category} · {label}</span>
            {item && mode === "partner" && onQuickSecret ? (
              wish.mySecretPlan ? (
                <span className="text-secret font-medium flex items-center gap-1">
                  <Lock className="size-3" />
                  已入秘密计划
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onQuickSecret(wish)}
                  className="relative inline-flex items-center gap-1 font-medium text-secret hover:text-terracotta transition-colors cursor-pointer"
                >
                  <Gift className="size-3.5" />
                  悄悄准备
                </button>
              )
            ) : (
              firstLink && (
                <a
                  {...productAnchorProps(firstLink, showToast)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative inline-flex items-center gap-1 text-ink-secondary hover:text-terracotta transition-colors"
                >
                  {firstLink.platform}
                  <ExternalLink className="size-3" />
                </a>
              )
            )}
          </div>
        </>
      )}
    </article>
  );
}
