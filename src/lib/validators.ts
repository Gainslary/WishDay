import { z } from "zod";
import { parseProductHttpUrl } from "./product-share";

export const wishLinkSchema = z.object({
  platform: z.string().trim().min(1).max(30),
  url: z
    .string()
    .trim()
    .url("请输入有效的商品链接地址")
    .refine((u) => /^https?:\/\//i.test(u), "仅支持 http 或 https 链接"),
  canonicalUrl: z.string().trim().max(2000)
    .refine(value => !value || Boolean(parseProductHttpUrl(value)), "请输入有效的 http 或 https 商品链接")
    .transform(value => value || undefined).optional(),
  shareText: z.string().trim().max(1000).optional(),
  label: z.string().trim().max(50).optional(),
});

export const createWishSchema = z.object({
  title: z.string().trim().min(1, "请填写物品名称").max(120, "物品名称过长"),
  coverImage: z.string().trim().max(500).nullable().optional(),
  images: z.array(z.string().trim().max(500)).max(12).optional().default([]),
  priceMin: z.number().min(0).max(10_000_000).nullable().optional(),
  priceMax: z.number().min(0).max(10_000_000).nullable().optional(),
  links: z.array(wishLinkSchema).max(8).optional().default([]),
  category: z.string().trim().min(1).max(40).optional().default("日常小物"),
  desireLevel: z
    .enum(["SLIGHT", "MODERATE", "STRONG", "OBSESSED"])
    .optional()
    .default("MODERATE"),
  needType: z
    .enum(["DAILY", "GIFT", "UPGRADE", "SHARED", "INSPO"])
    .optional()
    .default("GIFT"),
  status: z.enum(["WISHING", "PAUSED", "FULFILLED"]).optional().default("WISHING"),
  specs: z.string().trim().max(240).nullable().optional(),
  reason: z.string().trim().max(1000).nullable().optional(),
  expectedDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal("")),
  visibility: z.enum(["PARTNER", "PRIVATE"]).optional().default("PARTNER"),
});

export const updateWishSchema = createWishSchema.partial();

export const createSecretGiftSchema = z.object({
  targetWishId: z.string().trim().nullable().optional(),
  giftTitle: z.string().trim().min(1, "请填写礼物名称").max(120),
  giftImage: z.string().trim().max(500).nullable().optional(),
  stage: z
    .enum(["SAVED", "PLANNED", "PURCHASED", "DELIVERED"])
    .optional()
    .default("SAVED"),
  plannedDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal("")),
  actualPrice: z.number().min(0).max(10_000_000).nullable().optional(),
  purchaseChannel: z.string().trim().max(80).nullable().optional(),
  purchaseUrl: wishLinkSchema.shape.url.max(6000).nullable().optional(),
  occasionId: z.string().trim().nullable().optional(),
  secretNote: z.string().trim().max(1000).nullable().optional(),
});

export const updateSecretGiftSchema = createSecretGiftSchema.partial();

export const deliverSecretGiftSchema = z.object({
  achievedDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "请选择实现日期"),
  photos: z.array(z.string().trim().max(500)).max(9).optional().default([]),
  occasionId: z.string().trim().nullable().optional(),
  occasionTitle: z.string().trim().max(80).nullable().optional(),
  message: z.string().trim().max(1000).nullable().optional(),
  reflection: z.string().trim().max(1000).nullable().optional(),
  markWishFulfilled: z.boolean().optional().default(true),
});

export const createSharedItemSchema = z.object({
  title: z.string().trim().min(1, "请填写共同添置物品名称").max(120),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  category: z.string().trim().min(1).max(40).optional().default("居家日用"),
  estimatedBudget: z.number().min(0).max(10_000_000).nullable().optional(),
  actualSpend: z.number().min(0).max(10_000_000).nullable().optional(),
  purchaseUrl: wishLinkSchema.shape.url.max(6000).nullable().optional(),
  priority: z.enum(["URGENT", "NORMAL", "DREAM"]).optional().default("NORMAL"),
  status: z.enum(["PENDING", "SAVING", "COMPLETED"]).optional().default("PENDING"),
  notes: z.string().trim().max(800).nullable().optional(),
});

export const updateSharedItemSchema = createSharedItemSchema.partial();

export const createImportantDateSchema = z.object({
  title: z.string().trim().min(1, "请填写日期名称").max(60),
  dateStr: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式需为 YYYY-MM-DD"),
  type: z
    .enum(["BIRTHDAY", "WEDDING", "LOVE", "VALENTINE", "FESTIVAL", "CUSTOM"])
    .optional()
    .default("CUSTOM"),
  isRecurring: z.boolean().optional().default(true),
  relatedUserId: z.string().trim().nullable().optional(),
  budgetHint: z.number().min(0).max(10_000_000).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const updateImportantDateSchema = createImportantDateSchema.partial();

export const createMemorySchema = z.object({
  wishId: z.string().trim().nullable().optional(),
  title: z.string().trim().min(1, "请填写心愿/礼物名称").max(120),
  achievedDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "请选择实现日期"),
  photos: z.array(z.string().trim().max(500)).max(9).optional().default([]),
  giverType: z.enum(["PARTNER", "SELF", "TOGETHER"]).optional().default("SELF"),
  giverName: z.string().trim().max(40).nullable().optional(),
  occasionId: z.string().trim().nullable().optional(),
  occasionTitle: z.string().trim().max(80).nullable().optional(),
  message: z.string().trim().max(1000).nullable().optional(),
  reflection: z.string().trim().max(1000).nullable().optional(),
});
