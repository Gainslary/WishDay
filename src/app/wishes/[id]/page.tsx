import { AppShell } from "@/components/app-shell";
import { WishPageContent } from "./wish-page-content";

export const metadata = {
  title: "专属心愿 · 心愿有期",
  description: "打开查看 TA 分享给你的心愿详情",
};

export default async function WishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppShell><WishPageContent id={id} /></AppShell>;
}
