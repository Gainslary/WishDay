"use client";

import React from "react";
import { motion } from "motion/react";
import {
  ExternalLink,
  Gift,
  Sparkles,
  Check,
  PauseCircle,
  EyeOff,
  Lock,
  Image as ImageIcon,
} from "lucide-react";
import {
  formatPriceRange,
  getDesireLabel,
  getNeedTypeLabel,
  getWishStatusLabel,
  type WishLink,
} from "@/lib/constants";
import { Badge, Button } from "./ui";
import { cn } from "@/lib/utils";

export interface WishDTO {
  id: string;
  spaceId: string;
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

export function WishCard({
  wish,
  mode,
  view = "grid",
  onSelect,
  onQuickSecret,
}: {
  wish: WishDTO;
  mode: "mine" | "partner";
  view?: "grid" | "list";
  onSelect: (wish: WishDTO) => void;
  onQuickSecret?: (wish: WishDTO) => void;
}) {
  const cover = wish.coverImage || wish.images[0] || null;
  const priceText = formatPriceRange(wish.priceMin, wish.priceMax);

  if (view === "list") {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        onClick={() => onSelect(wish)}
        className="card-surface rounded-2xl p-3 flex items-center gap-4 hover:border-line-strong transition-all cursor-pointer group"
      >
        <div className="w-20 h-20 rounded-xl overflow-hidden bg-soft shrink-0 flex items-center justify-center border border-line">
          {cover ? (
            <img
              src={cover}
              alt={wish.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          ) : (
            <ImageIcon className="w-6 h-6 text-ink-tertiary" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink truncate">{wish.title}</h3>
            <span className="text-sm font-medium text-ink tabular-nums shrink-0">
              {priceText}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={desireTone(wish.desireLevel)}>
              {getDesireLabel(wish.desireLevel)}
            </Badge>
            <Badge tone="neutral">{wish.category}</Badge>
            <Badge tone="neutral">{getNeedTypeLabel(wish.needType)}</Badge>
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
            <p className="text-xs text-ink-secondary truncate">规格：{wish.specs}</p>
          )}
        </div>

        {mode === "partner" && onQuickSecret && !wish.mySecretPlan && (
          <Button
            type="button"
            variant="secret"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onQuickSecret(wish);
            }}
            className="shrink-0 hidden sm:inline-flex"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>秘密计划</span>
          </Button>
        )}
      </motion.div>
    );
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => onSelect(wish)}
      className={cn(
        "card-surface rounded-2xl p-3 flex flex-col justify-between hover:border-line-strong hover:-translate-y-0.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer group",
        wish.status === "FULFILLED" && "opacity-90"
      )}
    >
      <div>
        <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-soft border border-line mb-3">
          {cover ? (
            <img
              src={cover}
              alt={wish.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-ink-tertiary">
              <Sparkles className="w-6 h-6 text-terracotta/50" />
              <span className="text-xs">{wish.category}</span>
            </div>
          )}

          <div className="absolute top-2 left-2 flex flex-wrap gap-1.5">
            <Badge tone={desireTone(wish.desireLevel)} className="shadow-xs">
              {getDesireLabel(wish.desireLevel)}
            </Badge>
            {wish.status !== "WISHING" && (
              <Badge tone={wish.status === "FULFILLED" ? "sage" : "neutral"}>
                {getWishStatusLabel(wish.status)}
              </Badge>
            )}
          </div>

          {mode === "mine" && wish.visibility === "PRIVATE" && (
            <span
              className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-surface/90 border border-line text-[11px] text-ink-secondary flex items-center gap-1"
              title="仅自己可见"
            >
              <EyeOff className="w-3 h-3" />
              私密
            </span>
          )}

          {mode === "partner" && wish.mySecretPlan && (
            <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full bg-secret text-white text-[11px] font-medium flex items-center gap-1 shadow-sm">
              <Lock className="w-3 h-3" />
              已入秘密计划
            </span>
          )}
        </div>

        <div className="px-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink leading-5 line-clamp-2">
              {wish.title}
            </h3>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-ink tabular-nums">{priceText}</span>
            <span className="text-ink-tertiary">{wish.category}</span>
          </div>

          {wish.specs && (
            <p className="text-xs text-ink-secondary truncate">{wish.specs}</p>
          )}
        </div>
      </div>

      <div className="mt-3 pt-2.5 px-1 border-t border-line flex items-center justify-between gap-2">
        <span className="text-[11px] text-ink-tertiary">
          {getNeedTypeLabel(wish.needType)}
        </span>

        {mode === "partner" && onQuickSecret ? (
          wish.mySecretPlan ? (
            <span className="text-xs text-secret font-medium flex items-center gap-1">
              <Lock className="w-3 h-3" />
              已收藏计划
            </span>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickSecret(wish);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-secret hover:text-terracotta transition-colors cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>悄悄准备</span>
            </button>
          )
        ) : (
          wish.links.length > 0 && (
            <a
              href={wish.links[0].url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-terracotta transition-colors"
            >
              <span>{wish.links[0].platform}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )
        )}
      </div>
    </motion.article>
  );
}
