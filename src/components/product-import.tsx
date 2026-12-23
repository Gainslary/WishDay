"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ClipboardPaste,
  Film,
  ImagePlus,
  Link2,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { getProductHints, MAX_SHARE_LENGTH, savedLinkTitle } from "@/lib/product-hints";
import { describeBlockReason, extractUrlFromText, normalizeCanonicalProductUrl } from "@/lib/product-share";
import type { ParsedLinkResult } from "@/lib/link-parser";
import { Textarea } from "./ui";

const MAX_AI_VIDEO_BYTES = 20 * 1024 * 1024;

async function cropScreenshotCover(
  file: File,
  box: [number, number, number, number],
  scope: "SPACE" | "SECRET"
): Promise<string | null> {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    const [ymin, xmin, ymax, xmax] = box;
    const sx = Math.max(0, Math.round((xmin / 1000) * img.naturalWidth));
    const sy = Math.max(0, Math.round((ymin / 1000) * img.naturalHeight));
    const sw = Math.min(img.naturalWidth - sx, Math.round(((xmax - xmin) / 1000) * img.naturalWidth));
    const sh = Math.min(img.naturalHeight - sy, Math.round(((ymax - ymin) / 1000) * img.naturalHeight));
    if (sw < 120 || sh < 120) return null;

    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9)
    );
    if (!blob || blob.size < 500) return null;

    const fd = new FormData();
    fd.append("file", new File([blob], "ai-cover.jpg", { type: "image/jpeg" }));
    fd.append("scope", scope);
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.url === "string" ? data.url : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function useProductImport(scope: "SPACE" | "SECRET" = "SPACE") {
  const [source, setSource] = useState("");
  const [response, setResponse] = useState<ParsedLinkResult | null>();
  const [attempt, setAttempt] = useState(0);
  const [mediaKind, setMediaKind] = useState<"text" | "image" | "video" | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const local = useMemo(() => getProductHints(source), [source]);
  const active = useRef<AbortController | null>(null);

  function change(text: string) {
    active.current?.abort();
    setMediaKind(null);
    setMediaError(null);
    setSource(text.slice(0, MAX_SHARE_LENGTH));
    setResponse(undefined);
    setAttempt((n) => n + 1);
  }

  async function parseTextNow(text = source) {
    const trimmed = text.trim();
    if (!trimmed) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setMediaKind("text");
    setMediaError(null);
    const timeout = setTimeout(() => controller.abort(), 22000);
    try {
      const res = await fetch("/api/parse-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed, scope }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setMediaError(data?.error || "识别失败，请稍后重试");
        return;
      }
      setResponse(data?.result ?? null);
    } catch {
      if (!controller.signal.aborted) setMediaError("识别超时或网络异常，请重试");
    } finally {
      clearTimeout(timeout);
      if (!controller.signal.aborted) setMediaKind(null);
    }
  }

  async function analyzeMedia({ images = [], video = null }: { images?: File[]; video?: File | null }) {
    const validImages = images.filter((file) => file.type.startsWith("image/")).slice(0, 4);
    if (!validImages.length && !video) return;
    if (video && video.size > MAX_AI_VIDEO_BYTES) {
      setMediaError("短视频请控制在 20 MB 以内（约 15~60 秒）");
      return;
    }

    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const kind: "image" | "video" = video ? "video" : "image";
    setMediaKind(kind);
    setMediaError(null);

    const timeout = setTimeout(() => controller.abort(), video ? 65000 : 32000);
    try {
      const fd = new FormData();
      if (source.trim()) fd.append("input", source.trim());
      fd.append("scope", scope);
      for (const file of validImages) fd.append("images", file);
      if (video) fd.append("video", video);

      const res = await fetch("/api/parse-link", {
        method: "POST",
        body: fd,
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setMediaError(data?.error || "识别失败，请稍后重试");
        return;
      }

      const parsed: ParsedLinkResult | null = data?.result ?? null;
      const cropIdx = typeof parsed?.coverImageIndex === "number" ? parsed.coverImageIndex : 0;
      const cropSource = validImages[cropIdx] ?? validImages[0];
      if (parsed && parsed.coverCropBox && cropSource) {
        const croppedUrl = await cropScreenshotCover(cropSource, parsed.coverCropBox, scope);
        if (!controller.signal.aborted && croppedUrl) {
          parsed.images = [croppedUrl, ...parsed.images.filter((u) => u !== croppedUrl)].slice(0, 4);
          parsed.coverImage = croppedUrl;
        }
      }
      if (!controller.signal.aborted) {
        setResponse(parsed);
      }
    } catch {
      if (!controller.signal.aborted) {
        setMediaError(video ? "视频识别超时或网络异常，请重试或换更短视频" : "截图识别超时或网络异常，请重试");
      }
    } finally {
      clearTimeout(timeout);
      if (!controller.signal.aborted) setMediaKind(null);
    }
  }

  // 先用本地文案填表，稍后只补当前链接的公开信息。取消和切换链接都会丢弃旧响应。
  useEffect(() => {
    if (!local.url) return;
    const controller = new AbortController();
    active.current = controller;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(async () => {
      if (controller.signal.aborted) return;
      timeout = setTimeout(() => {
        if (!controller.signal.aborted) setResponse(null);
        controller.abort();
      }, 22000);
      try {
        const res = await fetch("/api/parse-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: source.trim(), scope }),
          signal: controller.signal,
        });
        const data = res.ok ? await res.json() : null;
        if (!controller.signal.aborted) setResponse(data?.result ?? null);
      } catch {
        if (!controller.signal.aborted) setResponse(null);
      } finally {
        clearTimeout(timeout);
      }
    }, 330);
    return () => {
      clearTimeout(timer);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [source, local.url, scope, attempt]);

  const product = response ?? {
    ...local,
    canonicalUrl: normalizeCanonicalProductUrl(local.url, local.platform),
    images: [] as string[],
    coverImage: null,
    notice: "",
    blockReason: null,
    sceneTag: null,
    reason: null,
    aiEnhanced: false,
    aiModel: null,
    coverCropBox: null,
  };
  const pending = Boolean((local.url && response === undefined) || mediaKind !== null);
  const linkTitle = product.url ? savedLinkTitle(product.platform, product.url) : "";
  const skip = () => {
    active.current?.abort();
    setMediaKind(null);
    setResponse((prev) => prev ?? null);
  };
  function pasteInTitle(event: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text/plain");
    if (extractUrlFromText(text) || /【(?:抖音商城|京东|淘宝|天猫|拼多多|小红书|抖音|B站|下厨房|大众点评|美团|高德地图)】|发布了一篇小红书|复制打开抖音|哔哩哔哩/.test(text)) {
      event.preventDefault();
      change(text);
    }
  }

  return {
    source,
    product,
    pending,
    mediaKind,
    mediaError,
    linkTitle,
    change,
    parseTextNow,
    analyzeMedia,
    skip,
    pasteInTitle,
  };
}

export function ProductImport({ state, mode = "wish" }: {
  state: ReturnType<typeof useProductImport>;
  mode?: "wish" | "shared" | "secret";
}) {
  const { source, product, pending, mediaKind, mediaError, change, parseTextNow, analyzeMedia, skip } = state;
  const field = useRef<HTMLTextAreaElement>(null);
  const [help, setHelp] = useState(false);
  const [focused, setFocused] = useState(false);
  const compact = !focused && Boolean(product.url);
  const hasContent = Boolean(source.trim() || product.coverImage || product.title || product.aiEnhanced);
  const label = product.platform === "其他" ? "分享内容" : product.platform;
  const fields = [
    product.title && "名称",
    mode !== "secret" && product.price != null && (mode === "shared" ? "预算" : "价格"),
    mode === "wish" && product.specs && "规格",
    mode === "wish" && product.suggestedCategory && "分类",
    mode === "secret" && product.platform !== "其他" && "渠道",
    product.coverImage && "封面",
    product.url && "链接",
  ].filter(Boolean);

  function serverNotice() {
    if (mode === "wish") return product.notice;
    const prefix = product.aiEnhanced ? "AI 已识别" : "已识别";
    const summary = fields.length ? prefix + fields.join("、") : "未读到商品信息";
    const reference = mode === "secret" && product.price != null ? "，参考价 ¥" + product.price : "";
    const reason = product.blockReason ? describeBlockReason(product.blockReason, product.platform) + "。" : "";
    const nameHelp = !product.title && product.url ? "未读到名称，可先保存链接。" : "";
    const imageHelp = !product.coverImage ? "可上传图片或粘贴图片链接。" : "";
    const priceHelp = mode === "secret" ? "实付金额可在购买后填写。" : product.price == null ? "预算可手动填写。" : "";
    return summary + reference + "。" + (reason + nameHelp + imageHelp + priceHelp || "请核对后保存。");
  }

  async function paste() {
    try {
      const items = await navigator.clipboard.read?.();
      for (const item of items ?? []) {
        const imgType = item.types.find((t) => /^image\/(png|jpeg|webp|gif)$/.test(t));
        if (imgType) {
          const blob = await item.getType(imgType);
          const file = new File([blob], "clipboard." + imgType.split("/")[1], { type: imgType });
          await analyzeMedia({ images: [file] });
          return;
        }
      }
      const text = await navigator.clipboard.readText();
      if (text.trim()) return change(text);
    } catch {
      // 非 HTTPS、自托管或未授权剪贴板时仍然可以正常粘贴。
    }
    field.current?.focus();
    setHelp(true);
  }

  return (
    <div className="space-y-2.5 rounded-2xl bg-sky-panel p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <Link2 className="size-4 text-terracotta" />
          {hasContent ? label : "从链接、截图或短视频智能添加"}
          {product.aiEnhanced && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-terracotta-soft px-2 py-0.5 text-[11px] font-medium text-terracotta">
              <Sparkles className="size-3" />AI 识别
            </span>
          )}
        </span>
        {hasContent ? (
          <div className="flex items-center gap-3 text-xs">
            {pending ? (
              <button className="cursor-pointer" type="button" onClick={skip}>停止识别</button>
            ) : source ? (
              <button type="button" className="inline-flex items-center gap-1 text-terracotta cursor-pointer" onClick={() => void parseTextNow(source)}>
                <RefreshCw className="size-3" />{product.url ? "重新识别" : "AI 识别文案"}
              </button>
            ) : null}
            <button type="button" className="cursor-pointer" aria-label="清空分享内容" onClick={() => change("")}>
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <button type="button" onClick={paste} className="inline-flex items-center gap-1 text-[13px] font-medium text-terracotta cursor-pointer">
            <ClipboardPaste className="size-3.5" />粘贴并识别
          </button>
        )}
      </div>
      <Textarea
        ref={field}
        aria-label="链接或分享文案"
        rows={product.url ? 1 : 2}
        value={compact ? product.url ?? "" : source}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        maxLength={MAX_SHARE_LENGTH}
        onChange={(e) => change(e.target.value)}
        onPaste={(e) => {
          const imageFiles: File[] = [];
          for (const item of Array.from(e.clipboardData?.items ?? [])) {
            if (item.type.startsWith("image/")) {
              const f = item.getAsFile();
              if (f) imageFiles.push(f);
            }
          }
          if (imageFiles.length > 0) {
            e.preventDefault();
            e.stopPropagation();
            void analyzeMedia({ images: imageFiles });
            return;
          }
          const text = e.clipboardData.getData("text/plain");
          if (text && extractUrlFromText(text)) {
            e.preventDefault();
            change(text);
            e.currentTarget.blur();
          }
        }}
        placeholder="粘贴淘宝/拼多多/小红书链接文案，或直接粘贴 App 截图自动识图"
        className={`block text-[13px] leading-5 resize-none border-transparent ${compact ? "whitespace-nowrap overflow-hidden text-ellipsis" : ""}`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className={`inline-flex items-center gap-1.5 rounded-xl bg-surface/90 border border-line px-2.5 py-1.5 text-xs font-medium text-ink transition-colors ${pending ? "opacity-50 pointer-events-none" : "hover:border-terracotta/50 hover:text-terracotta cursor-pointer"}`}>
          <ImagePlus className="size-3.5 text-terracotta" />
          <span>截屏识图</span>
          <input
            type="file"
            hidden
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={pending}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length) void analyzeMedia({ images: files });
              e.target.value = "";
            }}
          />
        </label>
        {mode === "wish" && (
          <label className={`inline-flex items-center gap-1.5 rounded-xl bg-surface/90 border border-line px-2.5 py-1.5 text-xs font-medium text-ink transition-colors ${pending ? "opacity-50 pointer-events-none" : "hover:border-terracotta/50 hover:text-terracotta cursor-pointer"}`}>
            <Film className="size-3.5 text-terracotta" />
            <span>视频识教程</span>
            <input
              type="file"
              hidden
              accept="video/mp4,video/quicktime,video/webm"
              disabled={pending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void analyzeMedia({ video: file });
                e.target.value = "";
              }}
            />
          </label>
        )}
        <span className="text-[11px] text-ink-tertiary">
          可先贴链接再补截图，自动提取标题、价格、菜谱并裁出封面
        </span>
      </div>
      <div role="status" className="text-xs text-ink-secondary leading-5">
        {mediaError ? (
          <span className="text-terracotta">{mediaError}</span>
        ) : pending ? (
          <span className="flex items-center gap-1.5">
            <Loader2 className="size-3.5 animate-spin text-terracotta" />
            {mediaKind === "video"
              ? "正在用全模态模型观看视频与口播，整理步骤中…"
              : mediaKind === "image"
              ? "正在用多模态模型识别截图并自动提取信息…"
              : "正在解析链接并智能补全信息…"}
          </span>
        ) : !hasContent ? (
          help ? "请长按输入框粘贴链接或截图，或按 Ctrl / ⌘ + V" : "支持淘宝、拼多多、小红书、京东、B站、下厨房、大众点评、抖音等"
        ) : product.notice ? (
          serverNotice()
        ) : product.title ? (
          <>已识别{fields.join("、")}{mode === "secret" && product.price != null ? "，参考价 ¥" + product.price : "，请核对后保存。"}</>
        ) : product.url ? (
          <>未读到名称，可以先存链接，或补传一张商品截图让 AI 识别。</>
        ) : (
          <>没有找到名称或链接，请试试完整分享文案或上传 App 截图。</>
        )}
      </div>
    </div>
  );
}
