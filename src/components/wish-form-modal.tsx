"use client";

import React, { useState } from "react";
import {
  ClipboardPaste,
  Search,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  DESIRE_LEVELS,
  NEED_TYPES,
  PLATFORMS,
  WISH_CATEGORIES,
  type WishLink,
} from "@/lib/constants";
import { ProductImport, useProductImport } from "./product-import";
import { savedLinkTitle } from "@/lib/product-hints";
import { cleanTitleCandidate, detectPlatform, extractUrlFromText, normalizeCanonicalProductUrl } from "@/lib/product-share";
import { useToast } from "./toast-provider";
import { Button, FieldLabel, Input, Modal, Select, Textarea } from "./ui";

export interface WishFormInitialData {
  id?: string;
  title: string;
  coverImage?: string | null;
  images?: string[];
  priceMin?: number | null;
  priceMax?: number | null;
  links?: WishLink[];
  category?: string;
  desireLevel?: string;
  needType?: string;
  status?: string;
  specs?: string | null;
  reason?: string | null;
  expectedDate?: string | null;
  visibility?: string;
}
interface WishFormProps {
  open: boolean;
  onClose: () => void;
  initialData?: WishFormInitialData | null;
  onSaved: () => void;
}

export function WishFormModal(props: WishFormProps) {
  return (
    <Modal
      open={props.open}
      onClose={props.onClose}
      title={props.initialData?.id ? "编辑心愿" : "记一个新心愿"}
      maxWidth="max-w-2xl"
    >
      {props.open && <WishForm key={props.initialData?.id} {...props} />}
    </Modal>
  );
}

function WishForm({ initialData, onClose, onSaved }: WishFormProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(initialData?.id);
  const importer = useProductImport();
  const { product, pending, linkTitle } = importer;

  // undefined 表示沿用自动识别值，主动清空的字段也保留用户的选择。
  const existing = initialData?.links?.[0];
  const placeholderTitle = existing && URL.canParse(existing.url)
    && initialData.title === savedLinkTitle(existing.platform, existing.url);
  const [manualTitle, setTitle] = useState(placeholderTitle ? undefined : initialData?.title || undefined);
  const [manualMin, setPriceMin] = useState(initialData?.priceMin?.toString());
  const [manualMax, setPriceMax] = useState(initialData?.priceMax?.toString());
  const [manualCategory, setCategory] = useState(placeholderTitle && initialData?.category === WISH_CATEGORIES[0] ? undefined : initialData?.category);
  const [manualSpecs, setSpecs] = useState(initialData?.specs ?? undefined);
  const title = manualTitle ?? product.title ?? (placeholderTitle ? initialData.title : "");
  const priceMin = manualMin ?? product.price?.toString() ?? "";
  const priceMax = manualMax ?? product.priceMax?.toString() ?? "";
  const category = manualCategory ?? product.suggestedCategory ?? WISH_CATEGORIES[0];
  const specs = manualSpecs ?? product.specs ?? "";
  const [desireLevel, setDesireLevel] = useState(initialData?.desireLevel || "MODERATE");
  const [needType, setNeedType] = useState(initialData?.needType || "GIFT");
  const status = initialData?.status || "WISHING";
  const [reason, setReason] = useState(initialData?.reason ?? "");
  const [expectedDate, setExpectedDate] = useState(initialData?.expectedDate ?? "");
  const [visibility, setVisibility] = useState<"PARTNER" | "PRIVATE">(
    initialData?.visibility === "PRIVATE" ? "PRIVATE" : "PARTNER"
  );
  const [manualImages, setImages] = useState<string[]>(initialData?.images?.length
    ? initialData.images : initialData?.coverImage ? [initialData.coverImage] : []);
  const [removed, setRemoved] = useState<string[]>([]);
  const [chosen, setCoverImage] = useState(initialData?.coverImage ?? null);
  const images = [...new Set([...manualImages, ...product.images.filter(url => !removed.includes(url))])].slice(0, 12);
  const coverImage = chosen && images.includes(chosen) ? chosen : images[0] ?? null;
  const [links, setLinks] = useState<WishLink[]>(initialData?.links ?? []);
  const [showMoreFields, setShowMoreFields] = useState(isEditing);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manualImageUrl, setManualImageUrl] = useState("");

  const uploadFiles = async (fileList: File[]) => {
    if (fileList.length === 0) return false;
    let uploaded = 0;
    setUploading(true);
    try {
      for (const file of fileList) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("scope", "SPACE");
        const res = await fetch("/api/uploads", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "图片上传失败", "error");
          continue;
        }
        uploaded++;
        setImages((prev) => [...prev, data.url]);
        setCoverImage((prev) => prev || data.url);
      }
    } catch {
      showToast("图片上传遇到网络问题", "error");
    } finally {
      setUploading(false);
    }
    return uploaded === fileList.length;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await uploadFiles(Array.from(files));
    e.target.value = "";
  };

  const handleFormPaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      if (await uploadFiles(imageFiles)) showToast("已从剪贴板上传截图为物品图片");
    }
  };

  const imageField = React.useRef<HTMLDivElement>(null);
  const searchTitle = cleanTitleCandidate(manualTitle ?? product.title ?? "");

  const addImageByUrl = (value: string) => {
    const trimmed = value.trim();
    const url = URL.canParse(trimmed) ? new URL(trimmed) : null;
    if (!url || !/^https?:\/\/\S+$/i.test(trimmed) || url.username || url.password) {
      imageField.current?.querySelector("input")?.focus();
      showToast("请输入 http 或 https 开头的图片网址", "error");
      return;
    }
    setImages((prev) => [...prev, trimmed]);
    setCoverImage((prev) => prev || trimmed);
    setManualImageUrl("");
  };

  const pasteImage = async () => {
    try {
      const items = await navigator.clipboard.read?.();
      for (const item of items ?? []) {
        const type = item.types.find(t => /^image\/(png|jpeg|webp|gif)$/.test(t));
        if (type) {
          const blob = await item.getType(type);
          const file = new File([blob], "clipboard." + type.split("/")[1], { type });
          if (await uploadFiles([file])) showToast("已从剪贴板上传图片");
          return;
        }
      }
      const plain = items?.find(item => item.types.includes("text/plain"));
      const link = (plain ? await (await plain.getType("text/plain")).text() : await navigator.clipboard.readText()).trim();
      if (/^https?:\/\/\S+$/i.test(link) && URL.canParse(link)) return addImageByUrl(link);
    } catch {
      // 非安全上下文或未授权时允许手动粘贴。
    }
    imageField.current?.querySelector("input")?.focus();
    showToast("未检测到剪贴板图片或链接，可在下方粘贴图片地址");
  };

  const removeImage = (url: string) => {
    setImages(prev => prev.filter(image => image !== url));
    setRemoved(prev => [...prev, url]);
    if (coverImage === url) setCoverImage(null);
  };

  const addEmptyLink = () => {
    setLinks((prev) => [...prev, { platform: "淘宝", url: "", label: "" }]);
  };

  const updateLink = (idx: number, patch: Partial<WishLink>) => {
    if (patch.url) {
      const url = extractUrlFromText(patch.url);
      if (url) patch = { url, platform: detectPlatform(url) };
    }
    setLinks(prev => prev.map((link, i) => {
      if (i !== idx) return link;
      const next = { ...link, ...patch };
      if (next.url.trim() !== link.url.trim()) {
        next.canonicalUrl = normalizeCanonicalProductUrl(next.url, next.platform) ?? undefined;
        next.shareText = undefined;
      }
      return next;
    }));
  };

  const removeLink = (idx: number) => {
    setLinks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || uploading || pending) return;
    const name = title.trim() || linkTitle;
    if (!name) {
      showToast("请先填写物品名称", "error");
      return;
    }

    const validLinks = links.filter((l) => l.url.trim().length > 0);
    if (product.url) {
      const index = validLinks.findIndex(l => URL.canParse(l.url) && new URL(l.url).href === product.url);
      const source = importer.source.trim();
      const shareText = source && source.length <= 1000 && source !== product.url ? source : undefined;
      const canonicalUrl = product.canonicalUrl ?? undefined;
      if (index < 0) {
        validLinks.unshift({ platform: product.platform, url: product.url, canonicalUrl, shareText });
      } else {
        // 重新识别旧短链时补齐信息，解析失败仍保留已保存的口令和商品页。
        const previous = validLinks[index];
        validLinks[index] = {
          ...previous,
          canonicalUrl: canonicalUrl ?? previous.canonicalUrl,
          shareText: shareText ?? previous.shareText,
        };
      }
    }
    if (validLinks.length > 8) {
      showToast("最多可添加 8 个购买链接", "error");
      return;
    }
    for (const link of validLinks) {
      if (!/^https?:\/\//i.test(link.url.trim())) {
        showToast("商品链接需以 http:// 或 https:// 开头", "error");
        return;
      }
    }

    const pMin = priceMin.trim() ? Number(priceMin) : null;
    const pMax = priceMax.trim() ? Number(priceMax) : null;

    setSaving(true);
    try {
      const payload = {
        title: name,
        coverImage: coverImage || images[0] || null,
        images,
        priceMin: pMin != null && Number.isFinite(pMin) ? pMin : null,
        priceMax: pMax != null && Number.isFinite(pMax) ? pMax : null,
        links: validLinks.map((l) => ({
          platform: l.platform,
          url: l.url.trim(),
          canonicalUrl: l.canonicalUrl,
          shareText: l.shareText,
          label: l.label?.trim() || undefined,
        })),
        category,
        desireLevel,
        needType,
        status,
        specs: specs.trim() || null,
        reason: reason.trim() || null,
        expectedDate: expectedDate || null,
        visibility,
      };

      const res = await fetch(
        isEditing ? `/api/wishes/${initialData?.id}` : "/api/wishes",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "保存失败", "error");
        return;
      }
      showToast(isEditing ? "已更新心愿细节" : "已放进你的心愿清单");
      onSaved();
      onClose();
    } catch {
      showToast("保存心愿失败，请重试", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} onPaste={handleFormPaste} className="space-y-4">
      <ProductImport state={importer} />
      {existing && !importer.source && (
        <button
          type="button"
          onClick={() => importer.change(existing.url)}
          className="flex items-center gap-1 text-xs text-terracotta cursor-pointer"
        >
          <Link2 className="size-3.5" />从已存的{existing.platform}链接补全缺失信息
        </button>
      )}
      <div>
        <FieldLabel htmlFor="wish-title" required={!linkTitle}>物品名称</FieldLabel>
        <Textarea
          id="wish-title"
          rows={title.length > 20 ? 2 : 1}
          className="block resize-none leading-5"
          onPaste={importer.pasteInTitle}
          value={title}
          onChange={(e) => setTitle(e.target.value.replace(/\r?\n/g, " "))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={linkTitle || "想把什么放进心愿单？"}
          required={!linkTitle}
          maxLength={120}
        />
      </div>

      {product.specs && !showMoreFields && (
        <button type="button" onClick={() => setShowMoreFields(true)} className="block text-xs break-words text-ink-secondary cursor-pointer">
          规格偏好 · {specs || "未填写"}
        </button>
      )}

      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3">
        <div>
          <FieldLabel>参考价（元）</FieldLabel>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              className="min-w-0 px-2"
              min="0"
              step="0.01"
              value={priceMin}
              onChange={(e) => setPriceMin(e.target.value)}
              placeholder="单价"
            />
            <span className="text-ink-tertiary text-sm">-</span>
            <Input
              type="number"
              className="min-w-0 px-2"
              min="0"
              step="0.01"
              value={priceMax}
              onChange={(e) => setPriceMax(e.target.value)}
              placeholder="上限"
            />
          </div>
        </div>

        <div>
          <FieldLabel>物品分类</FieldLabel>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {WISH_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* 图片上传与封面选择 */}
      <div>
        <FieldLabel hint="可粘贴截图，点击图片设为封面">物品图片</FieldLabel>
        <div className="flex flex-wrap items-center gap-3">
          {images.map((url) => (
            <div
              key={url}
              className={`relative w-20 h-20 rounded-xl overflow-hidden border-2 transition-all group ${
                coverImage === url ? "border-terracotta" : "border-line"
              }`}
            >
              <img
                src={url}
                alt="心愿图片预览"
                referrerPolicy="no-referrer"
                onClick={() => setCoverImage(url)}
                className="w-full h-full object-cover cursor-pointer"
              />
              {coverImage === url && (
                <span className="absolute bottom-0 inset-x-0 bg-terracotta/90 text-on-accent text-[10px] text-center py-0.5">
                  封面
                </span>
              )}
              <button
                type="button"
                onClick={() => removeImage(url)}
                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                aria-label="移除图片"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}

          <label className="w-20 h-20 rounded-xl border border-dashed border-line-strong bg-soft/60 hover:bg-soft flex flex-col items-center justify-center gap-1 text-xs text-ink-secondary cursor-pointer transition-colors">
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin text-terracotta" />
            ) : (
              <Upload className="w-4 h-4 text-ink-secondary" />
            )}
            <span>{uploading ? "上传中" : "传照片"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          <button type="button" disabled={uploading} onClick={pasteImage}
            className="size-20 rounded-xl bg-soft text-terracotta flex flex-col items-center justify-center gap-1 text-xs disabled:opacity-50">
            <ClipboardPaste className="size-4" />剪贴板补图
          </button>
          {!images.length && searchTitle && (
            <a href={"https://image.baidu.com/search/index?tn=baiduimage&word=" + encodeURIComponent(searchTitle)}
              target="_blank" rel="noopener noreferrer"
              className="size-20 rounded-xl text-terracotta hover:bg-soft flex flex-col items-center justify-center gap-1 text-xs">
              <Search className="size-4" />搜图找封面
            </a>
          )}
        </div>
        <div ref={imageField} className="mt-2 flex gap-2">
          <Input value={manualImageUrl} onChange={e => setManualImageUrl(e.target.value)}
            placeholder="粘贴图片链接" aria-label="图片链接" inputMode="url" className="min-w-0" />
          <Button type="button" variant="secondary" size="sm" className="shrink-0"
            onClick={() => addImageByUrl(manualImageUrl)} disabled={!manualImageUrl.trim()}>
            添加图片
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-soft border border-line">
        <span className="text-xs text-ink-secondary flex items-center gap-1.5">
          {visibility === "PARTNER" ? (
            <>
              <Eye className="w-3.5 h-3.5 text-sage" />
              伴侣可见（TA 可帮你实现）
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5 text-ink-tertiary" />
              暂仅自己可见（私密草稿）
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() =>
            setVisibility((v) => (v === "PARTNER" ? "PRIVATE" : "PARTNER"))
          }
          className="text-xs font-medium text-terracotta hover:underline cursor-pointer"
        >
          切换
        </button>
      </div>

      {/* 展开更多细节 */}
      <div className="border-t border-line pt-3">
        <button
          type="button"
          onClick={() => setShowMoreFields((v) => !v)}
          className="flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
        >
          {showMoreFields ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
          <span>{showMoreFields ? "收起细节" : "补充规格、偏好与更多链接"}</span>
        </button>

        {showMoreFields && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel>想要程度</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  {DESIRE_LEVELS.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => setDesireLevel(d.value)}
                      className={`py-2 px-3 rounded-xl text-xs font-medium border text-left transition-all cursor-pointer ${
                        desireLevel === d.value
                          ? "bg-terracotta-soft border-terracotta text-terracotta"
                          : "bg-surface border-line text-ink-secondary hover:bg-soft"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <FieldLabel>需求类型</FieldLabel>
                <Select value={needType} onChange={(e) => setNeedType(e.target.value)}>
                  {NEED_TYPES.map((n) => (
                    <option key={n.value} value={n.value}>
                      {n.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel hint="颜色 / 尺码 / 型号">规格偏好</FieldLabel>
                <Input
                  value={specs}
                  onChange={(e) => setSpecs(e.target.value)}
                  placeholder="例如：奶油白 / M 码 / 0.9L"
                />
              </div>
              <div>
                <FieldLabel hint="可选">期望获得日期</FieldLabel>
                <Input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel>备注及推荐理由</FieldLabel>
              <Textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="为什么喜欢它？或者给伴侣挑选时的小提示（例如在某家店买更合适）"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-ink flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-ink-secondary" />
                  购买链接（支持多平台比价）
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={addEmptyLink}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>添加平台链接</span>
                </Button>
              </div>

              {product.url && (
                <p className="truncate text-xs text-ink-secondary mb-2">已添加 {product.platform} · {product.url}</p>
              )}
              {links.length === 0 && !product.url ? (
                <p className="text-xs text-ink-tertiary">
                  还没有添加购买链接，点击右上角可添加淘宝、京东、小红书等直达入口。
                </p>
              ) : (
                <div className="space-y-2">
                  {links.map((link, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row gap-2">
                      <Select
                        value={link.platform}
                        onChange={(e) =>
                          updateLink(idx, { platform: e.target.value })
                        }
                        className="sm:w-28 shrink-0"
                      >
                        {PLATFORMS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </Select>
                      <Input
                        value={link.url}
                        onChange={(e) => updateLink(idx, { url: e.target.value })}
                        placeholder="https://..."
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeLink(idx)}
                        aria-label="删除链接"
                      >
                        <Trash2 className="w-4 h-4 text-ink-tertiary" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 sticky bottom-0 z-10 py-3 bg-surface border-t border-line">
        <Button type="button" variant="secondary" onClick={onClose}>
          取消
        </Button>
        <Button type="submit" disabled={saving || uploading || pending}>
          {saving ? "保存中..." : pending ? "正在识别…" : !title.trim() && linkTitle ? "先存链接" : isEditing ? "保存修改" : "保存心愿"}
        </Button>
      </div>
    </form>
  );
}
