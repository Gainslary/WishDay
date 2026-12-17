"use client";

import React, { useEffect, useState } from "react";
import {
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  Wand2,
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

export function WishFormModal({
  open,
  onClose,
  initialData,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initialData?: WishFormInitialData | null;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const isEditing = Boolean(initialData?.id);

  const [shareText, setShareText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [parseFields, setParseFields] = useState<string[]>([]);
  const [lastAutoTitle, setLastAutoTitle] = useState<string | null>(null);
  const [categoryTouched, setCategoryTouched] = useState(false);

  const [title, setTitle] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [category, setCategory] = useState<string>(WISH_CATEGORIES[0]);
  const [desireLevel, setDesireLevel] = useState("MODERATE");
  const [needType, setNeedType] = useState("GIFT");
  const [status, setStatus] = useState("WISHING");
  const [specs, setSpecs] = useState("");
  const [reason, setReason] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [visibility, setVisibility] = useState<"PARTNER" | "PRIVATE">("PARTNER");
  const [images, setImages] = useState<string[]>([]);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [links, setLinks] = useState<WishLink[]>([]);

  const [showMoreFields, setShowMoreFields] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manualImageUrl, setManualImageUrl] = useState("");

  useEffect(() => {
    if (!open) return;
    setShareText("");
    setParseNotice(null);
    setParseFields([]);
    setLastAutoTitle(null);
    setCategoryTouched(Boolean(initialData));
    if (initialData) {
      setTitle(initialData.title ?? "");
      setPriceMin(initialData.priceMin != null ? String(initialData.priceMin) : "");
      setPriceMax(initialData.priceMax != null ? String(initialData.priceMax) : "");
      setCategory(initialData.category || WISH_CATEGORIES[0]);
      setDesireLevel(initialData.desireLevel || "MODERATE");
      setNeedType(initialData.needType || "GIFT");
      setStatus(initialData.status || "WISHING");
      setSpecs(initialData.specs ?? "");
      setReason(initialData.reason ?? "");
      setExpectedDate(initialData.expectedDate ?? "");
      setVisibility(initialData.visibility === "PRIVATE" ? "PRIVATE" : "PARTNER");
      const initImgs =
        initialData.images && initialData.images.length > 0
          ? initialData.images
          : initialData.coverImage
          ? [initialData.coverImage]
          : [];
      setImages(initImgs);
      setCoverImage(initialData.coverImage ?? initImgs[0] ?? null);
      setLinks(initialData.links ?? []);
      setShowMoreFields(true);
    } else {
      setTitle("");
      setPriceMin("");
      setPriceMax("");
      setCategory(WISH_CATEGORIES[0]);
      setDesireLevel("MODERATE");
      setNeedType("GIFT");
      setStatus("WISHING");
      setSpecs("");
      setReason("");
      setExpectedDate("");
      setVisibility("PARTNER");
      setImages([]);
      setCoverImage(null);
      setLinks([]);
      setShowMoreFields(false);
    }
  }, [open, initialData]);

  const runParseShare = async (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;
    setParsing(true);
    setParseNotice(null);
    setParseFields([]);
    try {
      const res = await fetch("/api/parse-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setParseNotice(data.error || "解析失败，请直接手动输入");
        return;
      }
      const r = data.result;
      if (r.title && (!title.trim() || title.trim() === lastAutoTitle)) {
        setTitle(r.title);
        setLastAutoTitle(r.title);
      }
      if (r.price != null) {
        setPriceMin(String(r.price));
      }
      if (r.priceMax != null) {
        setPriceMax(String(r.priceMax));
      }
      if (r.suggestedCategory && !categoryTouched) {
        setCategory(r.suggestedCategory);
      }
      const parsedImgs: string[] = Array.isArray(r.images) && r.images.length > 0
        ? r.images
        : r.coverImage
        ? [r.coverImage]
        : [];
      if (parsedImgs.length > 0) {
        setImages((prev) => {
          const merged = [...parsedImgs, ...prev.filter((u) => !parsedImgs.includes(u))];
          return merged.slice(0, 12);
        });
        setCoverImage((prev) => prev || parsedImgs[0]);
      }
      if (r.url) {
        setLinks((prev) => {
          if (prev.some((l) => l.url === r.url)) return prev;
          return [{ platform: r.platform || "其他", url: r.url }, ...prev];
        });
      }
      setParseFields(Array.isArray(r.extractedFields) ? r.extractedFields : []);
      setParseNotice(r.notice);
      setShowMoreFields(true);
    } catch {
      setParseNotice("自动识别未响应，请手动填写物品信息");
    } finally {
      setParsing(false);
    }
  };

  const handleParseShare = () => runParseShare(shareText);

  const uploadFiles = async (fileList: File[]) => {
    if (fileList.length === 0) return;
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
        setImages((prev) => [...prev, data.url]);
        setCoverImage((prev) => prev || data.url);
      }
    } catch {
      showToast("图片上传遇到网络问题", "error");
    } finally {
      setUploading(false);
    }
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
      await uploadFiles(imageFiles);
      showToast("已从剪贴板上传截图为物品图片");
    }
  };

  const addImageByUrl = () => {
    const trimmed = manualImageUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      showToast("请输入 http 或 https 开头的图片网址", "error");
      return;
    }
    setImages((prev) => [...prev, trimmed]);
    setCoverImage((prev) => prev || trimmed);
    setManualImageUrl("");
  };

  const removeImage = (url: string) => {
    const next = images.filter((i) => i !== url);
    setImages(next);
    if (coverImage === url) {
      setCoverImage(next[0] ?? null);
    }
  };

  const addEmptyLink = () => {
    setLinks((prev) => [...prev, { platform: "淘宝", url: "", label: "" }]);
  };

  const updateLink = (idx: number, patch: Partial<WishLink>) => {
    setLinks((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const removeLink = (idx: number) => {
    setLinks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast("请先填写物品名称", "error");
      return;
    }

    const validLinks = links.filter((l) => l.url.trim().length > 0);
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
        title: title.trim(),
        coverImage: coverImage || images[0] || null,
        images,
        priceMin: pMin != null && Number.isFinite(pMin) ? pMin : null,
        priceMax: pMax != null && Number.isFinite(pMax) ? pMax : null,
        links: validLinks.map((l) => ({
          platform: l.platform,
          url: l.url.trim(),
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
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "编辑心愿" : "记一个新心愿"}
      subtitle="只有物品名称是必填项，其他细节可以慢慢补充"
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} onPaste={handleFormPaste} className="space-y-5">
        <div className="p-3.5 rounded-xl bg-soft border border-line space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-terracotta shrink-0" />
              快速识别淘宝、京东、拼多多、小红书分享文案或链接
            </span>
            {shareText && (
              <button
                type="button"
                onClick={() => {
                  setShareText("");
                  setParseNotice(null);
                  setParseFields([]);
                }}
                className="text-[11px] text-ink-tertiary hover:text-ink cursor-pointer"
              >
                清空
              </button>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
            <Textarea
              rows={2}
              value={shareText}
              onChange={(e) => setShareText(e.target.value)}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData("text");
                if (
                  pasted &&
                  /(https?:\/\/|tb\.cn|3\.cn|xhslink|淘宝|京东|拼多多|小红书|「.+」)/.test(pasted)
                ) {
                  // 粘贴分享文案后自动触发一次智能识别
                  setTimeout(() => runParseShare(pasted), 60);
                }
              }}
              placeholder="直接从手机 App 复制整段分享文案或商品链接粘贴到这里（粘贴即自动识别）..."
              className="flex-1 min-h-[60px] text-xs leading-5"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={handleParseShare}
              disabled={parsing || !shareText.trim()}
              className="shrink-0 sm:h-10"
            >
              {parsing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>识别中</span>
                </>
              ) : (
                <span>智能识别</span>
              )}
            </Button>
          </div>
          {(parseFields.length > 0 || parseNotice) && (
            <div className="space-y-1.5 pt-0.5">
              {parseFields.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {parseFields.map((f) => (
                    <span
                      key={f}
                      className="px-2 py-0.5 rounded-full bg-sage-soft text-sage text-[11px] font-medium"
                    >
                      已提取{f}
                    </span>
                  ))}
                </div>
              )}
              {parseNotice && (
                <p className="text-xs text-ink-secondary leading-5">{parseNotice}</p>
              )}
            </div>
          )}
        </div>

        <div>
          <FieldLabel required>物品名称</FieldLabel>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：Fellow 温控手冲咖啡壶 白色"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel hint="元（可只填参考价）">预计价格 / 区间</FieldLabel>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min="0"
                step="0.01"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                placeholder="最低或参考价"
              />
              <span className="text-ink-tertiary text-sm">-</span>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                placeholder="最高价（可选）"
              />
            </div>
          </div>

          <div>
            <FieldLabel>物品分类</FieldLabel>
            <Select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setCategoryTouched(true);
              }}
            >
              {WISH_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
        </div>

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

            <div className="mt-3 flex items-center justify-between px-3 py-2 rounded-xl bg-soft border border-line">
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
          </div>
        </div>

        {/* 图片上传与封面选择 */}
        <div>
          <FieldLabel hint="支持多图、点击设为封面，或直接 Ctrl/Cmd+V 粘贴截图">物品图片</FieldLabel>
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
                  <span className="absolute bottom-0 inset-x-0 bg-terracotta/90 text-white text-[10px] text-center py-0.5">
                    封面
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(url)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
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
          </div>
          <div className="mt-2 flex gap-2">
            <Input
              value={manualImageUrl}
              onChange={(e) => setManualImageUrl(e.target.value)}
              placeholder="或者粘贴网络图片链接 (https://...)"
              className="h-9 text-xs"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={addImageByUrl}
              disabled={!manualImageUrl.trim()}
            >
              添加图片
            </Button>
          </div>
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
            <span>
              {showMoreFields
                ? "收起更多细节（规格型号、多平台链接、理由与日期）"
                : "补充更多细节（规格型号、购买链接、推荐理由、期望日期）"}
            </span>
          </button>

          {showMoreFields && (
            <div className="mt-4 space-y-4">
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

                {links.length === 0 ? (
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

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
          <Button type="button" variant="secondary" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "保存中..." : isEditing ? "保存修改" : "保存心愿"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
