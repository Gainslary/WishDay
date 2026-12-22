export const WISH_CATEGORIES = [
  "日常小物",
  "数码科技",
  "服饰鞋包",
  "美妆护肤",
  "家居生活",
  "美食咖啡",
  "书籍文创",
  "体验旅行",
  "其他",
] as const;

export const SHARED_CATEGORIES = [
  "居家日用",
  "家电焕新",
  "厨房好物",
  "储物收纳",
  "大件攒钱",
  "其他",
] as const;

export const DESIRE_LEVELS = [
  { value: "SLIGHT", label: "有点喜欢", weight: 1, tone: "stone" },
  { value: "MODERATE", label: "比较想要", weight: 2, tone: "sage" },
  { value: "STRONG", label: "非常想要", weight: 3, tone: "amber" },
  { value: "OBSESSED", label: "心心念念", weight: 4, tone: "terracotta" },
] as const;

export const NEED_TYPES = [
  { value: "DAILY", label: "日常刚需" },
  { value: "GIFT", label: "心愿礼物" },
  { value: "UPGRADE", label: "生活改善" },
  { value: "SHARED", label: "共同添置" },
  { value: "INSPO", label: "随便种草" },
] as const;

export const WISH_STATUSES = [
  { value: "WISHING", label: "心愿中" },
  { value: "PAUSED", label: "暂时搁置" },
  { value: "FULFILLED", label: "已实现" },
] as const;

export const SECRET_STAGES = [
  { value: "SAVED", label: "灵感收藏" },
  { value: "PLANNED", label: "计划购买" },
  { value: "PURCHASED", label: "已经购买" },
  { value: "DELIVERED", label: "已送出" },
] as const;

export const SHARED_PRIORITIES = [
  { value: "URGENT", label: "急需补充" },
  { value: "NORMAL", label: "近期添置" },
  { value: "DREAM", label: "慢慢攒钱" },
] as const;

export const SHARED_STATUSES = [
  { value: "PENDING", label: "待添置" },
  { value: "SAVING", label: "攒钱中" },
  { value: "COMPLETED", label: "已购置" },
] as const;

export const DATE_TYPES = [
  { value: "BIRTHDAY", label: "生日" },
  { value: "WEDDING", label: "结婚纪念日" },
  { value: "LOVE", label: "恋爱纪念日" },
  { value: "VALENTINE", label: "情人节" },
  { value: "FESTIVAL", label: "传统节日" },
  { value: "CUSTOM", label: "特别纪念" },
] as const;

export const GIVER_TYPES = [
  { value: "PARTNER", label: "伴侣赠送" },
  { value: "SELF", label: "自己实现" },
  { value: "TOGETHER", label: "共同达成" },
] as const;

export const PLATFORMS = ["淘宝", "京东", "拼多多", "抖音商城", "小红书", "Amazon", "官方店", "其他"] as const;

export function getDesireLabel(value: string) {
  return DESIRE_LEVELS.find((d) => d.value === value)?.label ?? "比较想要";
}

export function getDesireWeight(value: string) {
  return DESIRE_LEVELS.find((d) => d.value === value)?.weight ?? 2;
}

export function getNeedTypeLabel(value: string) {
  return NEED_TYPES.find((n) => n.value === value)?.label ?? "心愿礼物";
}

export function getWishStatusLabel(value: string) {
  return WISH_STATUSES.find((s) => s.value === value)?.label ?? "心愿中";
}

export function getSecretStageLabel(value: string) {
  return SECRET_STAGES.find((s) => s.value === value)?.label ?? "灵感收藏";
}

export function getSharedPriorityLabel(value: string) {
  return SHARED_PRIORITIES.find((p) => p.value === value)?.label ?? "近期添置";
}

export function getSharedStatusLabel(value: string) {
  return SHARED_STATUSES.find((s) => s.value === value)?.label ?? "待添置";
}

export function getDateTypeLabel(value: string) {
  return DATE_TYPES.find((d) => d.value === value)?.label ?? "特别纪念";
}

export function formatPriceRange(min?: number | null, max?: number | null): string {
  if (min == null && max == null) return "未填写预算";
  const fmt = (n: number) =>
    Number.isInteger(n) ? `¥${n.toLocaleString("zh-CN")}` : `¥${n.toFixed(2)}`;
  if (min != null && max != null && max > min) {
    return `${fmt(min)} - ${fmt(max)}`;
  }
  return fmt((min ?? max) as number);
}

export function safeJsonParseArray<T>(raw: string | null | undefined, fallback: T[] = []): T[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export interface WishLink {
  platform: string;
  url: string;
  canonicalUrl?: string;
  shareText?: string;
  label?: string;
}

export function getTimeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 6) return "夜深了，记得早点休息";
  if (hour < 11) return "早安，把今天的微小心意记下来";
  if (hour < 14) return "午安，忙里偷闲喝口温水";
  if (hour < 18) return "下午好，阳光正好，适合慢慢挑礼物";
  return "晚上好，回到属于你们的安静角落";
}

export const BUILTIN_AVATARS = [
  "/avatars/warm-tea.svg",
  "/avatars/warm-sun.svg",
  "/avatars/warm-leaf.svg",
  "/avatars/warm-moon.svg",
];
