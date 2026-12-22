import type { WishKind } from "./constants";
import {
  cleanTitleCandidate,
  extractLocationFromShareText,
  suggestKindFromContext,
  isVideoLink,
  detectPlatform,
  extractPricesFromText,
  extractSpecsFromText,
  extractTitleHintFromShareText,
  extractUrlFromText,
  isGarbageTitle,
  platformFromHostname,
  suggestCategoryFromTitle,
} from "./product-share";

export const MAX_SHARE_LENGTH = 6000;

export interface ProductHints {
  url: string | null;
  platform: string;
  title: string | null;
  price: number | null;
  priceMax: number | null;
  specs: string | null;
  suggestedCategory: string | null;
  suggestedKind: WishKind | null;
  location: string | null;
  ingredients: string[];
  tutorialText: string | null;
  author: string | null;
  durationSec: number | null;
  isVideoSource: boolean;
}

// 抖音商品分享卡片在 302 目标中携带结构化数据，价格为分。url_list 是同一张图的多个地址。
function douyinCard(url: URL) {
  if (!["抖音商城", "抖音"].includes(platformFromHostname(url.hostname))) return null;
  const raw = url.searchParams.get("goods_detail");
  if (!raw || raw.length > 16000) return null;
  try {
    const data = JSON.parse(raw);
    const title = typeof data.title === "string" ? cleanTitleCandidate(data.title) : "";
    const yuan = (value: unknown) => {
      if (!/^[1-9]\d{0,8}$/.test(String(value))) return null;
      return Number(value) / 100;
    };
    const price = yuan(data.min_price);
    const high = yuan(data.max_price);
    const urls: unknown[] = Array.isArray(data.img?.url_list) ? data.img.url_list : [];
    const image = urls.find((v): v is string => typeof v === "string" && /^https:\/\//i.test(v));
    return {
      title: isGarbageTitle(title) ? null : title.slice(0, 120),
      price,
      priceMax: high && price && high > price ? high : null,
      image,
    };
  } catch {
    return null;
  }
}

export function readLinkHints(url: URL) {
  const card = douyinCard(url);
  const params = url.searchParams;
  const read = (...keys: string[]) => keys.map(key => params.get(key)?.trim()).find(Boolean);
  const title = cleanTitleCandidate(read(
    "goods_name", "goodsName", "skuName", "itemName", "product_name",
    "product_title", "share_title", "shareTitle", "itemTitle", "xTitle", "skuTitle", "title"
  ) ?? "");
  let price: number | null = null;
  let priceMax: number | null = null;
  for (const key of ["priceText", "price_text", "price_yuan", "priceYuan", "price", "zk_final_price", "item_price", "salePrice"]) {
    const raw = params.get(key)?.trim();
    if (!raw) continue;
    const parts = raw.split(/\s*[-~～至—]\s*/);
    if (parts.length > 2 || !parts.every(part =>
      /^(?:[¥￥]|RMB|CNY)?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?\s*元?$/i.test(part))) continue;
    const [low, high = low] = parts.map(part => Number(part.replace(/[^\d.]/g, "")));
    if (low > 0 && high >= low && high <= 10_000_000) {
      price = low;
      priceMax = high > low ? high : null;
      break;
    }
  }
  const image = [card?.image, ...["xImage", "picUrl", "pic_url", "imgUrl"].map(key => params.get(key)?.trim())]
    .find((value): value is string => {
      if (!value || !/^https?:\/\/\S+$/i.test(value) || !URL.canParse(value)) return false;
      const url = new URL(value);
      return !url.username && !url.password;
    });
  return {
    title: card?.title ?? (isGarbageTitle(title) ? null : title.slice(0, 120)),
    specs: read("skuText", "specs", "selectedSku")?.slice(0, 240) || null,
    price: card?.price ?? price,
    priceMax: card?.price ? card.priceMax : priceMax,
    image,
  };
}

export function getProductHints(raw: string): ProductHints {
  const input = raw.trim().slice(0, MAX_SHARE_LENGTH);
  const link = extractUrlFromText(input);
  let url: URL | undefined;
  if (link) {
    try {
      const parsed = new URL(link);
      if (/^https?:$/.test(parsed.protocol) && !parsed.username && !parsed.password) url = parsed;
    } catch {
      // 链接不完整时保留文案里的信息。
    }
  }
  const query = url && readLinkHints(url);
  const platform = detectPlatform(input);
  const title = extractTitleHintFromShareText(input, link) || query?.title || null;
  const prices = extractPricesFromText(input);
  const suggestedKind = suggestKindFromContext(platform, title, input);
  return {
    url: url?.href ?? null,
    platform,
    title: title?.slice(0, 120) ?? null,
    price: prices.price ?? query?.price ?? null,
    priceMax: prices.price != null ? prices.priceMax : query?.priceMax ?? null,
    specs: (extractSpecsFromText(input) || query?.specs || extractSpecsFromText(title ?? ""))?.slice(0, 240) || null,
    suggestedCategory: suggestCategoryFromTitle(title, suggestedKind),
    suggestedKind,
    location: extractLocationFromShareText(input),
    ingredients: [],
    tutorialText: null,
    author: null,
    durationSec: null,
    isVideoSource: isVideoLink(platform, input),
  };
}

// 仅在用户选择「先存链接」时使用，绝不把链接编号当成识别出的商品名。
export function savedLinkTitle(platform: string, link: string): string {
  const url = new URL(link);
  const id = ["goods_id", "item_id", "product_id", "skuId", "id"]
    .map(key => url.searchParams.get(key))
    .find(value => value && /^[0-9]{4,24}$/.test(value))
    ?? url.pathname.match(/\/(\d{5,24})(?:\.html?)?\/?$/)?.[1];
  const label = platform === "其他" ? url.hostname : platform;
  return (label + "链接" + (id ? " #" + id : "")).slice(0, 120);
}
