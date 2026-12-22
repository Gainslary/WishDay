"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardPaste, Link2, Loader2, RefreshCw, X } from "lucide-react";
import { getProductHints, MAX_SHARE_LENGTH, savedLinkTitle } from "@/lib/product-hints";
import { describeBlockReason, extractUrlFromText, normalizeCanonicalProductUrl } from "@/lib/product-share";
import type { ParsedLinkResult } from "@/lib/link-parser";
import { Textarea } from "./ui";

export function useProductImport(scope: "SPACE" | "SECRET" = "SPACE") {
  const [source, setSource] = useState("");
  const [response, setResponse] = useState<ParsedLinkResult | null>();
  const [attempt, setAttempt] = useState(0);
  const local = useMemo(() => getProductHints(source), [source]);
  const active = useRef<AbortController | null>(null);

  function change(text: string) {
    active.current?.abort();
    setSource(text.slice(0, MAX_SHARE_LENGTH));
    setResponse(undefined);
    setAttempt(n => n + 1);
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
      }, 12000);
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

  const product = response ?? { ...local, canonicalUrl: normalizeCanonicalProductUrl(local.url, local.platform), images: [] as string[], coverImage: null, notice: "", blockReason: null };
  const pending = Boolean(local.url && response === undefined);
  const linkTitle = product.url ? savedLinkTitle(product.platform, product.url) : "";
  const skip = () => {
    active.current?.abort();
    setResponse(null);
  };
  function pasteInTitle(event: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text/plain");
    if (extractUrlFromText(text) || /【(?:抖音商城|京东|淘宝|天猫|拼多多|小红书|抖音|B站|下厨房|大众点评|美团|高德地图)】|发布了一篇小红书|复制打开抖音|哔哩哔哩/.test(text)) {
      event.preventDefault();
      change(text);
    }
  }

  return { source, product, pending, linkTitle, change, skip, pasteInTitle };
}

export function ProductImport({ state, mode = "wish" }: {
  state: ReturnType<typeof useProductImport>;
  mode?: "wish" | "shared" | "secret";
}) {
  const { source, product, pending, change, skip } = state;
  const field = useRef<HTMLTextAreaElement>(null);
  const [help, setHelp] = useState(false);
  const [focused, setFocused] = useState(false);
  const compact = !focused && Boolean(product.url);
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
    const summary = fields.length ? "已识别" + fields.join("、") : "未读到商品信息";
    const reference = mode === "secret" && product.price != null ? "，参考价 ¥" + product.price : "";
    const reason = product.blockReason ? describeBlockReason(product.blockReason, product.platform) + "。" : "";
    const nameHelp = !product.title && product.url ? "未读到名称，可先保存链接。" : "";
    const imageHelp = !product.coverImage ? "可上传图片或粘贴图片链接。" : "";
    const priceHelp = mode === "secret" ? "实付金额可在购买后填写。" : product.price == null ? "预算可手动填写。" : "";
    return summary + reference + "。" + (reason + nameHelp + imageHelp + priceHelp || "请核对后保存。");
  }

  async function paste() {
    try {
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
          {source.trim() ? label : "从链接或分享文案添加"}
        </span>
        {source ? (
          <div className="flex items-center gap-3 text-xs">
            {pending ? (
              <button className="cursor-pointer" type="button" onClick={skip}>停止补全</button>
            ) : (
              <button type="button" className="inline-flex items-center gap-1 text-terracotta cursor-pointer" onClick={() => change(source)}>
                <RefreshCw className="size-3" />重新识别
              </button>
            )}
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
          const text = e.clipboardData.getData("text/plain");
          if (text && extractUrlFromText(text)) {
            e.preventDefault();
            change(text);
            e.currentTarget.blur();
          }
        }}
        placeholder="粘贴链接或整段分享文案，自动填写信息"
        className={`block text-[13px] leading-5 resize-none border-transparent ${compact ? "whitespace-nowrap overflow-hidden text-ellipsis" : ""}`}
      />
      <div role="status" className="text-xs text-ink-secondary leading-5">
        {!source.trim() ? (
          help ? "请长按输入框粘贴，或按 Ctrl / ⌘ + V" : "淘宝、京东、拼多多、小红书、B站、下厨房、大众点评、美团、高德地图、抖音等"
        ) : pending ? (
          <span className="flex items-center gap-1.5">
            <Loader2 className="size-3.5 animate-spin" />正在从网页补全信息…
          </span>
        ) : product.notice ? (
          serverNotice()
        ) : product.title ? (
          <>已识别{fields.join("、")}{mode === "secret" && product.price != null ? "，参考价 ¥" + product.price : "，请核对后保存。"}</>
        ) : product.url ? (
          <>未读到名称，可以先存链接，或粘贴带名称的完整分享文案。</>
        ) : (
          <>没有找到名称或链接，请试试完整分享文案。</>
        )}
      </div>
    </div>
  );
}
