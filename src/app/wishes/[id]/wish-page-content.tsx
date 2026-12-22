"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth-provider";
import { EmptyState, SkeletonCard } from "@/components/ui";
import type { WishDTO } from "@/components/wish-card";
import { WishDetailContent } from "@/components/wish-detail-content";
import { WishFormModal } from "@/components/wish-form-modal";

export function WishPageContent({ id }: { id: string }) {
  const { user } = useAuth();
  return user && <AuthenticatedWish key={user.id + "/" + id} userId={user.id} id={id} />;
}

function AuthenticatedWish({ id, userId }: { id: string; userId: string }) {
  const [wish, setWish] = useState<WishDTO | null>();
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState(false);
  const refresh = () => {
    setWish(undefined);
    setRevision(value => value + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/wishes/" + encodeURIComponent(id), { cache: "no-store", signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (!controller.signal.aborted) setWish(data?.wish ?? null); })
      .catch(() => { if (!controller.signal.aborted) setWish(null); });
    return () => controller.abort();
  }, [id, revision]);

  if (wish === undefined) return <SkeletonCard />;
  if (!wish) return (
    <EmptyState title="暂时看不到这个心愿" description="心愿可能已移除，或尚未对你开放。"
      action={<Link href="/" className="text-terracotta">返回首页</Link>} />
  );
  const mine = wish.ownerId === userId;
  const back = mine ? "/wishes" : "/partner";
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href={back} className="text-sm text-terracotta">← 返回{mine ? "我的心愿" : "TA 的心愿"}</Link>
      <article className="card-surface rounded-2xl p-4 sm:p-6">
        <WishDetailContent key={revision} wish={wish} variant="page" mode={mine ? "mine" : "partner"}
          onChanged={refresh} onClose={() => window.location.assign(back)} onEdit={() => setEditing(true)} />
      </article>
      {mine && <WishFormModal open={editing} initialData={wish} onClose={() => setEditing(false)} onSaved={refresh} />}
    </div>
  );
}
