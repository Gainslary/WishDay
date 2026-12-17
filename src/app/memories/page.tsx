"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  Gift,
  Grid,
  List,
  Plus,
  Sparkles,
  Trash2,
  Upload,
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
import { GiftBoxIllustration } from "@/components/illustrations";
import { GIVER_TYPES } from "@/lib/constants";
import { formatChineseDate } from "@/lib/dates";

interface MemoryDTO {
  id: string;
  title: string;
  achievedDate: string;
  photos: string[];
  giverType: string;
  giverName: string | null;
  occasionId: string | null;
  occasionTitle: string | null;
  message: string | null;
  reflection: string | null;
  authorId: string;
  author: { id: string; nickname: string; avatarUrl: string | null };
}

interface DateOption {
  id: string;
  title: string;
  dateStr: string;
}

export default function MemoriesPage() {
  const { user, partner } = useAuth();
  const { showToast } = useToast();

  const [memories, setMemories] = useState<MemoryDTO[]>([]);
  const [dates, setDates] = useState<DateOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"timeline" | "gallery">("timeline");

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [achievedDate, setAchievedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [giverType, setGiverType] = useState<"PARTNER" | "SELF" | "TOGETHER">(
    "PARTNER"
  );
  const [occasionId, setOccasionId] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [reflection, setReflection] = useState("");
  const [saving, setSaving] = useState(false);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, dRes] = await Promise.all([
        fetch("/api/memories", { cache: "no-store" }),
        fetch("/api/dates", { cache: "no-store" }),
      ]);
      if (mRes.ok) {
        const mData = await mRes.json();
        setMemories(mData.memories ?? []);
      }
      if (dRes.ok) {
        const dData = await dRes.json();
        setDates(dData.dates ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMemories();
    const handler = () => loadMemories();
    window.addEventListener("wishday:refresh", handler);
    return () => window.removeEventListener("wishday:refresh", handler);
  }, [loadMemories]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files)) {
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
    }
    e.target.value = "";
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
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
        showToast(data.error || "保存失败", "error");
        return;
      }
      showToast("回忆已记录下来");
      setModalOpen(false);
      setTitle("");
      setPhotos([]);
      setMessage("");
      setReflection("");
      loadMemories();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/memories/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("已删除该条回忆");
      loadMemories();
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">
              我们的回忆
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              每一个被实现的心愿与用心挑选的礼物，都在时间里留下一束温柔的光
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex p-0.5 rounded-xl bg-soft border border-line shrink-0">
              <button
                type="button"
                onClick={() => setView("timeline")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  view === "timeline"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                <List className="w-3.5 h-3.5 shrink-0" />
                <span>时间线</span>
              </button>
              <button
                type="button"
                onClick={() => setView("gallery")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  view === "gallery"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                <Grid className="w-3.5 h-3.5 shrink-0" />
                <span>照片墙</span>
              </button>
            </div>

            <Button type="button" onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>记录回忆</span>
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : memories.length === 0 ? (
          <EmptyState
            illustration={<GiftBoxIllustration className="w-24 h-24" />}
            title="回忆画册正在等待第一页"
            description="无论是心愿实现后的心情记录，还是秘密送礼公开后的纪念，都会留在这里。"
            action={
              <Button type="button" onClick={() => setModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>手动写下一条回忆</span>
              </Button>
            }
          />
        ) : view === "timeline" ? (
          <div className="space-y-5 relative before:hidden sm:before:block before:content-[''] before:absolute before:left-[19px] before:top-4 before:bottom-4 before:w-px before:bg-line">
            {memories.map((m) => (
              <div key={m.id} className="sm:pl-12 relative">
                <div className="hidden sm:flex w-10 h-10 rounded-full bg-sage-soft border border-sage/30 text-sage items-center justify-center absolute left-0 top-1">
                  <Gift className="w-4 h-4" />
                </div>

                <article className="card-surface rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-ink-tertiary tabular-nums flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatChineseDate(m.achievedDate)}
                        </span>
                        {m.occasionTitle && (
                          <Badge tone="terracotta">{m.occasionTitle}</Badge>
                        )}
                        <Badge tone="sage">
                          {m.giverType === "PARTNER"
                            ? `${m.giverName || "伴侣"} 赠送`
                            : m.giverType === "TOGETHER"
                            ? "共同达成"
                            : `${m.giverName || "自己"} 实现`}
                        </Badge>
                      </div>
                      <h2 className="text-lg font-semibold text-ink">{m.title}</h2>
                    </div>

                    {m.authorId === user?.id && (
                      <button
                        type="button"
                        onClick={() => handleDelete(m.id)}
                        className="p-1.5 rounded-lg text-ink-tertiary hover:text-terracotta hover:bg-soft cursor-pointer"
                        aria-label="删除回忆"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {m.photos.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {m.photos.map((photo, idx) => (
                        <div
                          key={photo + idx}
                          className="aspect-[4/3] rounded-xl overflow-hidden border border-line bg-soft"
                        >
                          <img
                            src={photo}
                            alt={m.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {(m.message || m.reflection) && (
                    <div className="space-y-2 pt-1">
                      {m.message && (
                        <p className="text-sm text-ink bg-soft rounded-xl px-4 py-3 leading-6">
                          “{m.message}”
                        </p>
                      )}
                      {m.reflection && (
                        <p className="text-xs text-ink-secondary leading-6 px-1">
                          {m.reflection}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {memories.map((m) => (
              <article
                key={m.id}
                className="card-surface rounded-2xl p-3 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-soft border border-line mb-3">
                    {m.photos[0] ? (
                      <img
                        src={m.photos[0]}
                        alt={m.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-sage">
                        <BookOpen className="w-8 h-8 opacity-50" />
                      </div>
                    )}
                  </div>
                  <div className="px-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-tertiary">
                      <span>{m.achievedDate}</span>
                      <span>{m.occasionTitle || "日常记忆"}</span>
                    </div>
                    <h3 className="text-base font-semibold text-ink">{m.title}</h3>
                    {m.message && (
                      <p className="text-xs text-ink-secondary line-clamp-2 leading-5">
                        “{m.message}”
                      </p>
                    )}
                  </div>
                </div>
                <div className="px-1 pt-2 border-t border-line flex items-center justify-between text-xs text-ink-tertiary">
                  <span>
                    {m.giverType === "PARTNER"
                      ? `${m.giverName || "伴侣"} 送出`
                      : m.giverType === "TOGETHER"
                      ? "共同实现"
                      : "自我犒赏"}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="记录一条新回忆"
        subtitle="把珍贵的礼物与实现瞬间留在时间线里"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <FieldLabel required>心愿 / 礼物名称</FieldLabel>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：第一次一起露营的钛金属杯"
              required
            />
          </div>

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
                  setGiverType(e.target.value as "PARTNER" | "SELF" | "TOGETHER")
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
            <FieldLabel hint="可选">关联重要日子</FieldLabel>
            <Select
              value={occasionId}
              onChange={(e) => setOccasionId(e.target.value)}
            >
              <option value="">日常记忆</option>
              {dates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}（{d.dateStr}）
                </option>
              ))}
            </Select>
          </div>

          <div>
            <FieldLabel>照片留念</FieldLabel>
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
                  multiple
                  onChange={handlePhotoUpload}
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
              placeholder="那一天写给彼此的一句话"
            />
          </div>

          <div>
            <FieldLabel>简短感想</FieldLabel>
            <Textarea
              rows={3}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="记录当时的心情或使用感受..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              取消
            </Button>
            <Button type="submit" variant="sage" disabled={saving}>
              <Sparkles className="w-4 h-4" />
              <span>{saving ? "保存中..." : "存入回忆"}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
