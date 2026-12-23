import { z } from "zod";
import {
  DISH_CATEGORIES,
  PLACE_CATEGORIES,
  PLATFORMS,
  WISH_CATEGORIES,
  getCategoriesForKind,
  type WishKind,
} from "./constants";
import type { ParsedLinkResult } from "./link-parser";
import { cleanTitleCandidate, isGarbageTitle, suggestCategoryFromTitle } from "./product-share";

export const DEFAULT_DASHSCOPE_BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1";
export const DEFAULT_DASHSCOPE_MODEL = "qwen3.5-omni-flash";
export const DEFAULT_DASHSCOPE_OMNI_MODEL = "qwen3.5-omni-flash";
export const DEFAULT_DASHSCOPE_FALLBACK_MODEL = "qwen3.5-omni-flash";

export interface AiParserConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  omniModel: string;
  fallbackModel?: string | null;
}

export function getAiParserConfig(env: NodeJS.ProcessEnv = process.env): AiParserConfig | null {
  const apiKey = env.DASHSCOPE_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = (env.DASHSCOPE_BASE_URL?.trim() || DEFAULT_DASHSCOPE_BASE_URL).replace(/\/+$/, "");
  const model = env.DASHSCOPE_MODEL?.trim() || DEFAULT_DASHSCOPE_MODEL;
  const omniModel = env.DASHSCOPE_OMNI_MODEL?.trim() || DEFAULT_DASHSCOPE_OMNI_MODEL;
  const fallbackModel = env.DASHSCOPE_FALLBACK_MODEL?.trim() || DEFAULT_DASHSCOPE_FALLBACK_MODEL;
  return { apiKey, baseUrl, model, omniModel, fallbackModel };
}

export interface AiMediaImage {
  dataUrl: string;
}

export interface AiMediaVideo {
  url: string;
}

export interface AiParseRequest {
  rawInput?: string;
  baseResult?: Partial<ParsedLinkResult>;
  images?: AiMediaImage[];
  video?: AiMediaVideo | null;
  signal?: AbortSignal;
  config?: AiParserConfig | null;
  fetchImpl?: typeof fetch;
}

export interface AiExtractedWish {
  suggestedKind: WishKind | null;
  suggestedCategory: string | null;
  platform: string | null;
  title: string | null;
  price: number | null;
  priceMax: number | null;
  specs: string | null;
  location: string | null;
  sceneTag: string | null;
  ingredients: string[];
  tutorialText: string | null;
  author: string | null;
  reason: string | null;
  coverCropBox: [number, number, number, number] | null;
  coverImageIndex: number | null;
  model: string;
}

const VALID_PLATFORMS = new Set<string>(PLATFORMS);

const aiPayloadSchema = z.object({
  suggestedKind: z.unknown().optional(),
  suggestedCategory: z.unknown().optional(),
  platform: z.unknown().optional(),
  title: z.unknown().optional(),
  price: z.unknown().optional(),
  priceMax: z.unknown().optional(),
  specs: z.unknown().optional(),
  location: z.unknown().optional(),
  sceneTag: z.unknown().optional(),
  ingredients: z.unknown().optional(),
  tutorialText: z.unknown().optional(),
  author: z.unknown().optional(),
  reason: z.unknown().optional(),
  coverCropBox: z.unknown().optional(),
  coverImageIndex: z.unknown().optional(),
});

function sanitizeNumber(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const num = typeof value === "number" ? value : Number(String(value).replace(/[¥￥,\s元]/g, ""));
  if (!Number.isFinite(num) || num <= 0 || num >= 10_000_000) return null;
  return Math.round(num * 100) / 100;
}

function sanitizeCropBox(box: unknown): [number, number, number, number] | null {
  if (!Array.isArray(box) || box.length !== 4) return null;
  const nums = box.map((v) => Math.round(Number(v)));
  if (nums.some((v) => !Number.isFinite(v) || v < 0 || v > 1000)) return null;
  const [ymin, xmin, ymax, xmax] = nums;
  const h = ymax - ymin;
  const w = xmax - xmin;
  const areaRatio = (h * w) / 1_000_000;
  // 排除过小或几乎覆盖全屏的无效框
  if (h < 120 || w < 120 || areaRatio < 0.08 || areaRatio > 0.88) return null;
  return [ymin, xmin, ymax, xmax];
}

function sanitizeText(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\r\n?/g, "\n").trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function sanitizeSpecs(value: unknown): string | null {
  if (typeof value === "string") return sanitizeText(value, 240);
  if (Array.isArray(value)) {
    const joined = value
      .map((item) => (typeof item === "string" || typeof item === "number" ? String(item).trim() : ""))
      .filter(Boolean)
      .join(" · ");
    return sanitizeText(joined, 240);
  }
  return null;
}

function sanitizeIngredients(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeText(item, 120))
      .filter((item): item is string => Boolean(item))
      .slice(0, 60);
  }
  if (typeof value === "string") {
    return value
      .split(/[\r\n、，,;；]+/)
      .map((item) => sanitizeText(item, 120))
      .filter((item): item is string => Boolean(item))
      .slice(0, 60);
  }
  return [];
}

function sanitizeTutorialText(value: unknown): string | null {
  if (typeof value === "string") return sanitizeText(value, 5000);
  if (Array.isArray(value)) {
    const lines = value
      .map((item, idx) => {
        const line = sanitizeText(item, 500);
        if (!line) return null;
        return /^\d+[.、)\s]/.test(line) ? line : `${idx + 1}. ${line}`;
      })
      .filter((item): item is string => Boolean(item));
    return lines.length ? lines.join("\n").slice(0, 5000) : null;
  }
  return null;
}

export function extractJsonFromModelText(raw: string): unknown {
  const text = raw.trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    // 剥离 markdown 代码块或前后说明文本
  }
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      // 继续尝试首尾花括号提取
    }
  }
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first >= 0 && last > first) {
    try {
      return JSON.parse(text.slice(first, last + 1));
    } catch {
      return null;
    }
  }
  return null;
}

export function parseSseContent(sseText: string): string {
  const parts: string[] = [];
  for (const rawLine of sseText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") continue;
    try {
      const chunk = JSON.parse(payload) as {
        choices?: Array<{
          delta?: { content?: string | Array<{ text?: string }> };
          message?: { content?: string | Array<{ text?: string }> };
        }>;
      };
      const content = chunk.choices?.[0]?.delta?.content ?? chunk.choices?.[0]?.message?.content;
      if (typeof content === "string") {
        parts.push(content);
      } else if (Array.isArray(content)) {
        for (const item of content) {
          if (typeof item?.text === "string") parts.push(item.text);
        }
      }
    } catch {
      // 忽略单行残片
    }
  }
  return parts.join("");
}

function buildSystemPrompt(): string {
  return [
    "你是「心愿有期」情侣心愿单的智能内容解析助手。请根据用户提供的分享文案、网页片段、App 截图或短视频（包含画面与口播音频），提取结构化心愿信息并只返回合法的 JSON 对象。",
    "",
    "必须遵守的规则：",
    "1. 只返回严格合法的 JSON（不要输出任何 Markdown 解释文字）。无法确认的字段填 null 或空数组 []，绝不编造价格、链接或地点。",
    "2. suggestedKind 只能是：",
    '   - "ITEM"：实物商品/网购好物（淘宝、天猫、拼多多、京东、抖音商城、好物种草等）',
    '   - "DISH"：想吃的菜/食谱/做菜视频教程/美食制作攻略',
    '   - "PLACE"：探店餐厅/咖啡甜品/展览演出/旅游游玩/打卡去处',
    "3. suggestedCategory 必须严格从对应类型的允许列表中选一个：",
    `   - ITEM: ${WISH_CATEGORIES.join("、")}`,
    `   - PLACE: ${PLACE_CATEGORIES.join("、")}`,
    `   - DISH: ${DISH_CATEGORIES.join("、")}`,
    `4. platform 如可识别，必须从以下列表选择：${PLATFORMS.join("、")}；否则填 null。`,
    "5. title：洗掉“【百亿补贴】”“拍2件立减”“官方旗舰店”“快来看看吧”等营销前缀、店铺尾缀和无意义表情，保留简洁准确的商品名/菜名/店名（不超过 60 字）。",
    "6. price / priceMax：优先填到手价、券后价、拼单价或人均价（纯数字，不含货币符号）。忽略划线原价和带 * 或 ? 的脱敏价格；只有区间价且上限大于下限时才填 priceMax。",
    "7. specs：ITEM 填选中的颜色/尺码/容量/型号等关键规格；DISH 可填口味偏好；PLACE 可填必点/游玩提醒。",
    "8. DISH 专属：尽量完整提取 ingredients（每项为“食材 用量”短字符串，如“番茄 2个”“生抽 2勺”）和 tutorialText（按 1. 2. 3. 编号整理的清晰分步做法，含关键火候/时间/小贴士；如果是做菜视频，请结合画面和口播一并整理）。",
    "9. PLACE 专属：提取 location（详细地址/商圈/城市）和 sceneTag（如“周末打卡”“约会晚餐”，不超过 20 字）。",
    "10. reason：用 1~2 句精炼中文概括亮点、卖点或种草理由（不超过 120 字，忽略植入广告软文，无明显亮点可填 null）。",
    "11. coverCropBox 与 coverImageIndex：仅当用户上传的截图中存在清晰且占比合理的实物商品图、美食成品图或店铺实景图（而非大段纯文字正文截屏）时，指定该图在输入图片中的 0 基序号 coverImageIndex，并返回该主图区域的归一化坐标 [ymin, xmin, ymax, xmax]（0~1000 整数，必须避开手机顶部状态栏/灵动岛如 ymin >= 48，也避开底部价格横条和纯文字区）；如果图片全是文字正文截屏或本身已是干净主图，两项均填 null。",
    "",
    '返回 JSON 字段结构：{"suggestedKind":"ITEM|PLACE|DISH","suggestedCategory":"...","platform":null,"title":"...","price":null,"priceMax":null,"specs":null,"location":null,"sceneTag":null,"ingredients":[],"tutorialText":null,"author":null,"reason":null,"coverImageIndex":null,"coverCropBox":null}',
  ].join("\n");
}

function buildContextSummary(rawInput?: string, base?: Partial<ParsedLinkResult>): string {
  const lines: string[] = ["请解析以下内容并输出 JSON："];
  if (rawInput?.trim()) {
    lines.push("【用户粘贴的链接或分享文案】\n" + rawInput.trim().slice(0, 2500));
  }
  if (base) {
    const hints: string[] = [];
    if (base.platform && base.platform !== "其他") hints.push(`已识别平台：${base.platform}`);
    if (base.title) hints.push(`网页初提取标题：${base.title}`);
    if (base.price != null) hints.push(`网页初提取价格：${base.price}${base.priceMax ? `-${base.priceMax}` : ""}`);
    if (base.specs) hints.push(`网页初提取规格：${base.specs}`);
    if (base.location) hints.push(`网页初提取地点：${base.location}`);
    if (base.author) hints.push(`作者/UP主：${base.author}`);
    if (base.description) hints.push(`网页简介/正文：\n${base.description.slice(0, 1800)}`);
    if (base.tutorialText && base.tutorialText !== base.description) {
      hints.push(`网页初提取教程：\n${base.tutorialText.slice(0, 1800)}`);
    }
    if (base.ingredients?.length) hints.push(`网页初提取食材：${base.ingredients.slice(0, 30).join("、")}`);
    if (hints.length) {
      lines.push("【已有网页公开信息（供参考与清洗）】\n" + hints.join("\n"));
    }
  }
  return lines.join("\n\n");
}

type OpenAiContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "video_url"; video_url: { url: string } };

export function selectModelForRequest(config: AiParserConfig, hasVideo: boolean): string {
  return hasVideo ? config.omniModel : config.model;
}

export function buildBailianRequestBody(
  config: AiParserConfig,
  request: Pick<AiParseRequest, "rawInput" | "baseResult" | "images" | "video">
) {
  const hasVideo = Boolean(request.video?.url);
  const model = selectModelForRequest(config, hasVideo);
  const content: OpenAiContentPart[] = [];

  if (request.video?.url) {
    content.push({
      type: "video_url",
      video_url: { url: request.video.url },
    });
  }
  for (const image of (request.images ?? []).slice(0, 4)) {
    if (image.dataUrl) {
      content.push({
        type: "image_url",
        image_url: { url: image.dataUrl },
      });
    }
  }
  content.push({
    type: "text",
    text: buildContextSummary(request.rawInput, request.baseResult),
  });

  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: buildSystemPrompt() },
      { role: "user", content },
    ],
    temperature: 0.1,
    max_tokens: 1200,
    stream: true,
    response_format: { type: "json_object" },
  };

  // Qwen3.8 / Qwen3.8-Omni 系列默认开启思考模式，结构化 JSON 抽取关闭思考以提速并减少干扰
  if (/^qwen/i.test(model)) {
    body.enable_thinking = false;
  }

  return { model, body };
}

function sanitizeExtractedWish(raw: unknown, model: string): AiExtractedWish | null {
  const parsed = aiPayloadSchema.safeParse(raw);
  if (!parsed.success) return null;
  const data = parsed.data;

  const rawKind = typeof data.suggestedKind === "string" ? data.suggestedKind.trim().toUpperCase() : "";
  const suggestedKind: WishKind | null =
    rawKind === "ITEM" || rawKind === "PLACE" || rawKind === "DISH" ? rawKind : null;
  const rawTitle = sanitizeText(data.title, 120);
  const cleanedTitle = rawTitle ? cleanTitleCandidate(rawTitle) : null;
  const title = cleanedTitle && !isGarbageTitle(cleanedTitle) ? cleanedTitle.slice(0, 110) : null;

  const price = sanitizeNumber(data.price);
  const rawMax = sanitizeNumber(data.priceMax);
  const priceMax = price != null && rawMax != null && rawMax > price ? rawMax : null;

  const allowedCategories: readonly string[] = suggestedKind
    ? getCategoriesForKind(suggestedKind)
    : WISH_CATEGORIES;
  const rawCat = sanitizeText(data.suggestedCategory, 40);
  const suggestedCategory = rawCat && allowedCategories.includes(rawCat)
    ? rawCat
    : suggestCategoryFromTitle(title, suggestedKind);

  const rawPlatform = sanitizeText(data.platform, 30);
  const platform = rawPlatform && VALID_PLATFORMS.has(rawPlatform) ? rawPlatform : null;

  const ingredients = sanitizeIngredients(data.ingredients);

  const cropBox = sanitizeCropBox(data.coverCropBox);
  const rawIdx = typeof data.coverImageIndex === "number" ? Math.trunc(data.coverImageIndex) : null;
  const coverImageIndex = cropBox && rawIdx != null && rawIdx >= 0 && rawIdx < 4 ? rawIdx : cropBox ? 0 : null;

  return {
    suggestedKind,
    suggestedCategory,
    platform,
    title,
    price,
    priceMax,
    specs: sanitizeSpecs(data.specs),
    location: sanitizeText(data.location, 200),
    sceneTag: sanitizeText(data.sceneTag, 40),
    ingredients,
    tutorialText: sanitizeTutorialText(data.tutorialText),
    author: sanitizeText(data.author, 80),
    reason: sanitizeText(data.reason, 300),
    coverCropBox: cropBox,
    coverImageIndex,
    model,
  };
}

export async function parseWishWithAi(request: AiParseRequest): Promise<AiExtractedWish | null> {
  const config = request.config === undefined ? getAiParserConfig() : request.config;
  if (!config) return null;

  const hasText = Boolean(request.rawInput?.trim() || request.baseResult?.title || request.baseResult?.description);
  const hasImages = Boolean(request.images?.length);
  const hasVideo = Boolean(request.video?.url);
  if (!hasText && !hasImages && !hasVideo) return null;

  const { model, body } = buildBailianRequestBody(config, request);
  const fetchFn = request.fetchImpl ?? fetch;
  const timeoutMs = hasVideo ? 50000 : hasImages ? 22000 : 14000;
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;

  async function callEndpoint(payload: Record<string, unknown>) {
    return fetchFn(`${config!.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config!.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal,
    });
  }

  let usedModel = model;
  let activeBody = body;
  let res = await callEndpoint(activeBody);
  // 若部分第三方兼容模型不支持 response_format 或 enable_thinking，降级重试一次
  if (res.status === 400 && ("response_format" in activeBody || "enable_thinking" in activeBody)) {
    const fallbackBody = { ...activeBody };
    delete fallbackBody.response_format;
    delete fallbackBody.enable_thinking;
    activeBody = fallbackBody;
    res = await callEndpoint(activeBody);
  }
  // 若主模型遇到 403/404（如免费额度耗尽或模型未开通），自动降级到备用全模态模型
  if ((res.status === 403 || res.status === 404) && config.fallbackModel && config.fallbackModel !== usedModel) {
    usedModel = config.fallbackModel;
    const retryBody: Record<string, unknown> = { ...body, model: usedModel };
    if (/^qwen/i.test(usedModel)) retryBody.enable_thinking = false;
    else delete retryBody.enable_thinking;
    res = await callEndpoint(retryBody);
    if (res.status === 400 && ("response_format" in retryBody || "enable_thinking" in retryBody)) {
      delete retryBody.response_format;
      delete retryBody.enable_thinking;
      res = await callEndpoint(retryBody);
    }
  }
  if (!res.ok) return null;

  const contentType = res.headers.get("content-type") ?? "";
  const rawBody = await res.text();
  let modelText = "";
  if (/text\/event-stream/i.test(contentType) || rawBody.trimStart().startsWith("data:")) {
    modelText = parseSseContent(rawBody);
  } else {
    try {
      const json = JSON.parse(rawBody) as {
        choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (typeof content === "string") {
        modelText = content;
      } else if (Array.isArray(content)) {
        modelText = content.map((c) => c?.text ?? "").join("");
      }
    } catch {
      return null;
    }
  }

  const extracted = extractJsonFromModelText(modelText);
  return sanitizeExtractedWish(extracted, usedModel);
}

export function shouldTriggerTextAi(rawInput: string, base: ParsedLinkResult): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;
  // 命中拦截/缺标题/缺菜谱步骤/有丰富文案或长简介时，值得调用大模型做清洗和结构化
  if (base.blockReason && base.blockReason !== "NOT_FOUND") return true;
  if (!base.title) return true;
  if (base.suggestedKind === "DISH" && (!base.ingredients.length || !base.tutorialText)) return true;
  if (base.suggestedKind === "PLACE" && !base.location) return true;
  if (base.description && base.description.length >= 24) return true;
  if (trimmed.length >= 24 && trimmed !== base.url) return true;
  return false;
}

export function mergeAiResultIntoParsed(
  base: ParsedLinkResult,
  ai: AiExtractedWish,
  options: { hasUserMedia?: boolean } = {}
): ParsedLinkResult {
  const nextKind = ai.suggestedKind ?? base.suggestedKind;
  const nextTitle = ai.title ?? base.title;
  const nextPlatform =
    base.platform !== "其他"
      ? base.platform
      : ai.platform ?? base.platform;

  // 用户主动上传 App 截屏时，截屏里的券后/入会/拼单实付价优先于短链参数里的优惠前原价
  const preferAiPrice = Boolean(options.hasUserMedia && ai.price != null);
  const nextPrice = preferAiPrice ? ai.price : base.price ?? ai.price;
  const nextPriceMax = preferAiPrice
    ? ai.priceMax
    : base.price != null
    ? base.priceMax
    : ai.price != null
    ? ai.priceMax
    : base.priceMax;

  const nextIngredients =
    ai.ingredients.length > 0
      ? ai.ingredients
      : base.ingredients;

  const nextTutorial =
    ai.tutorialText && (!base.tutorialText || ai.tutorialText.length >= Math.min(base.tutorialText.length, 30))
      ? ai.tutorialText
      : base.tutorialText;

  const nextSpecs =
    nextKind === "DISH"
      ? ai.specs ?? null
      : ai.specs ?? base.specs;

  const allowedCats: readonly string[] = nextKind ? getCategoriesForKind(nextKind) : WISH_CATEGORIES;
  const nextCategory =
    ai.suggestedCategory && allowedCats.includes(ai.suggestedCategory)
      ? ai.suggestedCategory
      : suggestCategoryFromTitle(nextTitle, nextKind) ?? base.suggestedCategory;

  const nextBlockReason =
    base.blockReason === "LOGIN_REQUIRED" || base.blockReason === "VERIFICATION" || base.blockReason === "NO_IMAGE"
      ? base.coverImage
        ? null
        : base.blockReason
      : base.blockReason;

  return {
    ...base,
    // 严格保留确定性规则提取的链接与 App 跳转基础字段，绝不允许模型篡改 URL
    url: base.url,
    finalUrl: base.finalUrl,
    canonicalUrl: base.canonicalUrl,
    platform: nextPlatform,
    title: nextTitle,
    price: nextPrice,
    priceMax: nextPriceMax,
    specs: nextSpecs,
    suggestedKind: nextKind,
    suggestedCategory: nextCategory,
    location: ai.location ?? base.location,
    sceneTag: ai.sceneTag ?? base.sceneTag ?? null,
    ingredients: nextIngredients,
    tutorialText: nextTutorial,
    author: base.author ?? ai.author,
    reason: ai.reason ?? base.reason ?? null,
    coverCropBox: ai.coverCropBox ?? base.coverCropBox ?? null,
    coverImageIndex: ai.coverImageIndex ?? base.coverImageIndex ?? null,
    blockReason: nextBlockReason,
    aiEnhanced: true,
    aiModel: ai.model,
  };
}
