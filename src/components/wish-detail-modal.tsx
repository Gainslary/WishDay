"use client";

import { Modal } from "./ui";
import { WishDetailContent, type WishDetailProps } from "./wish-detail-content";
import type { WishDTO } from "./wish-card";

type Props = Omit<WishDetailProps, "wish" | "variant"> & { wish: WishDTO | null; open: boolean };

export function WishDetailModal({ wish, open, ...actions }: Props) {
  return (
    <Modal open={open} onClose={actions.onClose} title={wish?.title ?? "心愿详情"} maxWidth="max-w-2xl">
      {open && wish && <WishDetailContent key={wish.id} wish={wish} variant="modal" {...actions} />}
    </Modal>
  );
}
