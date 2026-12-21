import Link from "next/link";
import { BrandMark } from "@/components/illustrations";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center px-6 text-center">
      <BrandMark className="w-12 h-12 mb-5" />
      <h1 className="text-2xl font-semibold text-ink">这一页走丢了</h1>
      <p className="text-sm text-ink-secondary mt-2 max-w-sm leading-6">
        你访问的页面可能已被移除或地址有误，回到你们的小世界继续记录心愿吧。
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center justify-center h-10 px-5 rounded-xl bg-terracotta text-on-accent text-sm font-medium hover:bg-terracotta-hover transition-colors"
      >
        回到我们的小世界
      </Link>
    </div>
  );
}
