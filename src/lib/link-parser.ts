import { getProductHints, readLinkHints, type ProductHints } from "./product-hints";
import { parseProductPage } from "./product-page";
import {
  describeBlockReason, extractSpecsFromText, isVideoLink, normalizeCanonicalProductUrl,
  platformFromHostname, suggestCategoryFromTitle, suggestKindFromContext, type ProductBlockReason,
} from "./product-share";
import { fetchPublicResource, isPublicHttpUrl } from "./public-resource";

export {
  detectPlatform,
  extractPricesFromText,
  extractTitleHintFromShareText,
  extractUrlFromText,
  suggestCategoryFromTitle,
} from "./product-share";

export interface ParsedLinkResult extends ProductHints {
  blockReason?: ProductBlockReason | null;
  finalUrl: string | null;
  canonicalUrl: string | null;
  coverImage: string | null;
  images: string[];
  description: string | null;
  fetchedLive: boolean;
  extractedFields: string[];
  notice: string;
  sceneTag?: string | null;
  reason?: string | null;
  videoUrl?: string | null;
  aiEnhanced?: boolean;
  aiModel?: string | null;
  coverCropBox?: [number, number, number, number] | null;
  coverImageIndex?: number | null;
}

function decodePage(body: Buffer, contentType: string) {
  const charset = (contentType + " " + body.subarray(0, 2048).toString("latin1"))
    .match(/charset\s*=\s*["']?([\w-]+)/i)?.[1];
  return /^(gbk|gb2312|gb18030)$/i.test(charset ?? "")
    ? new TextDecoder("gb18030").decode(body)
    : body.toString("utf8");
}

export function describeProduct(
  result: ProductHints & Pick<ParsedLinkResult, "coverImage" | "blockReason" | "sceneTag" | "aiEnhanced">
) {
  const extractedFields: string[] = [];
  const content = result.suggestedKind === "DISH" || result.suggestedKind === "PLACE" ||
    result.isVideoSource || (result.platform === "小红书" && !result.url?.includes("goods-detail"));
  if (result.title) extractedFields.push(content ? "名称" : "物品名称");
  if (result.ingredients.length) extractedFields.push("食材清单");
  if (result.tutorialText) extractedFields.push("做法步骤");
  if (result.location) extractedFields.push("地点");
  if (result.sceneTag) extractedFields.push("场景");
  if (result.isVideoSource) extractedFields.push(result.suggestedKind === "DISH" ? "视频教程" : "视频");
  if (result.price != null) extractedFields.push("参考价格");
  if (result.specs) extractedFields.push("规格");
  if (result.suggestedCategory) extractedFields.push("分类");
  if (result.coverImage) extractedFields.push("封面图");
  if (result.url) extractedFields.push(content ? "链接" : "购买链接");
  const prefix = result.aiEnhanced ? "AI 已识别" : "已识别";
  const blockReason = result.blockReason ?? (result.url && !result.coverImage ? "NO_IMAGE" : null);
  if (content) {
    const reason = blockReason ? describeBlockReason(blockReason, result.platform)
      .replace("商品主图", "封面图").replace("商品页", "页面").replace("商品已下架", "内容已移除") : "";
    const notice = [extractedFields.length ? prefix + extractedFields.join("、") : "未读取到内容",
      reason, !result.title ? (result.url ? "可先保存链接" : "请补充名称") : "请核对后保存"].filter(Boolean).join("，") + "。";
    return { extractedFields, notice, blockReason };
  }
  const notice = blockReason
    ? prefix + extractedFields.join("、") + "；" + describeBlockReason(blockReason, result.platform) + "。" +
      (!result.title ? (result.url ? "可先保存链接。" : "") : "") +
      (!result.coverImage ? "可传截图或粘贴图片链接。" : "") +
      (result.price == null ? "价格可手动填写。" : "")
    : result.title
    ? `${prefix}${extractedFields.join("、")}，${result.price == null ? "未读到价格，可手动填写。" : "请核对后保存。"}`
    : result.url
    ? "未读到商品名，可直接保存链接，或换成带商品名的完整分享文案。"
    : result.coverImage
    ? "已上传图片，可补充名称后保存。"
    : "请粘贴完整的商品分享文案、上传截图或填写名称。";
  return { extractedFields, notice, blockReason };
}

function descriptionIngredients(description: string) {
  const lines = description.split(/\r?\n/).map(line => line.trim());
  const heading = /^(?:准备|所需)?[【\[]?(?:食材|配料|材料|原料|用料)(?:清单|准备)?[】\]]?(?=[:：\s]|$)\s*[:：]?\s*/;
  const start = lines.findIndex(line => heading.test(line));
  const result: string[] = [];
  if (start >= 0) {
    for (const raw of lines.slice(start)) {
      const line = raw.replace(heading, "");
      if (!line && !result.length) continue;
      if (!line || /^[【\[]?(?:步骤|做法|制作|教程|小贴士|注意|调味方法|\d+[.、])/.test(line)) break;
      result.push(...line.split(/[、，,；;]/));
    }
  } else {
    for (const line of lines) {
      if (/^[^\d]{1,30}(?:\d+(?:\.\d+)?\s*(?:克|g|ml|勺|个|毫升)|适量)$/i.test(line)) result.push(line);
      else if (result.length >= 2) break;
      else result.length = 0;
    }
    if (result.length < 2) return [];
  }
  return result.map(s => s.trim()).filter(s => s && s.length <= 120).slice(0, 60);
}

function biliVideo(url: URL) {
  if (platformFromHostname(url.hostname) !== "B站") return null;
  return normalizeCanonicalProductUrl(url.href)?.split("/").pop();
}

export async function parseProductShareInput(
  rawInput: string,
  signal?: AbortSignal,
  load = fetchPublicResource
): Promise<ParsedLinkResult> {
  const hints = getProductHints(rawInput);
  const original = hints.url ? new URL(hints.url) : null;
  let current = original && isPublicHttpUrl(original) ? original : null;
  const result: ParsedLinkResult = {
    ...hints,
    url: current?.href ?? null,
    canonicalUrl: null,
    finalUrl: current?.href ?? null,
    images: [],
    coverImage: null,
    description: null,
    fetchedLive: false,
    extractedFields: [],
    notice: "",
  };
  const deadline = AbortSignal.timeout(5500);
  const abort = signal ? AbortSignal.any([signal, deadline]) : deadline;
  const seen = new Set<string>();

  function addImages(links: string[]) {
    const images = links.filter(link => {
      try { return isPublicHttpUrl(new URL(link)); } catch { return false; }
    });
    result.images = [...new Set([...images, ...result.images])].slice(0, 4);
    return images.length > 0;
  }

  const attempted = new Set<string>();
  async function loadVideo(id: string) {
    attempted.add(id);
    const api = new URL("https://api.bilibili.com/x/web-interface/view");
    if (id.startsWith("av")) api.searchParams.set("aid", id.slice(2));
    else api.searchParams.set("bvid", id);
    try {
      const signal = AbortSignal.any([abort, AbortSignal.timeout(2700)]);
      const response = await load(api, "page", signal, undefined, { headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Referer: "https://www.bilibili.com/",
      } });
      const { code, data } = JSON.parse(response.body.toString("utf8"));
      if (code !== 0 || typeof data?.title !== "string" || !data.title.trim()) return false;
      result.title = data.title.trim().slice(0, 120);
      if (typeof data.pic === "string") addImages([data.pic.replace(/^(?:http:)?\/\//, "https://")]);
      if (typeof data.owner?.name === "string") result.author = data.owner.name.trim().slice(0, 80);
      if (Number.isInteger(data.duration) && data.duration >= 0 && data.duration <= 86400) result.durationSec = data.duration;
      const desc = typeof data.desc === "string" ? data.desc.trim().replace(/\r\n?/g, "\n").slice(0, 2000) : "";
      result.description = result.tutorialText = desc || null;
      result.ingredients = descriptionIngredients(desc);
      result.fetchedLive = true;
      result.blockReason = null;
      return true;
    } catch {
      return false;
    }
  }

  // 下一跳可能直接超时，先保存已校验地址上的分享信息。
  function rememberLink(url: URL) {
    result.finalUrl = url.href;
    const platform = platformFromHostname(url.hostname);
    if (platform !== "其他") {
      const shop = url.searchParams.has("goods_detail") || hints.platform === "抖音商城";
      result.platform = platform === "抖音" && shop && !url.pathname.includes("/video/") ? "抖音商城" : platform;
    }
    const query = readLinkHints(url);
    if (query.title) result.title = query.title;
    if (hints.price == null && query.price != null) {
      result.price = query.price;
      result.priceMax = query.priceMax;
    }
    result.specs = hints.specs ?? query.specs ?? result.specs;
    const image = query.image && addImages([query.image]);
    return { query, hasImage: Boolean(image) };
  }
  if (current) rememberLink(current);

  // HTTP 跳转由加载器逐跳校验。这里只跟随页面中明确给出的商品跳转，不执行脚本。
  while (current && seen.size < 3 && !seen.has(current.href) && !abort.aborted) {
    const id = biliVideo(current);
    if (id && !attempted.has(id) && await loadVideo(id)) break;
    seen.add(current.href);
    try {
      const { url, body, contentType } = await load(current, "page", abort, next => {
        const { query, hasImage } = rememberLink(next);
        const video = biliVideo(next);
        if (video && !attempted.has(video)) return true;
        return Boolean(query.title && query.price && hasImage && result.platform === "抖音商城");
      });
      seen.add(url.href);
      const { query, hasImage } = rememberLink(url);
      const redirected = biliVideo(url);
      if (redirected && !attempted.has(redirected)) {
        if (await loadVideo(redirected)) break;
        if (!body.length && url.href !== current.href) {
          seen.delete(url.href);
          current = url;
          continue;
        }
      }
      const html = !contentType || /html/i.test(contentType) ? decodePage(body, contentType) : "";
      const page = parseProductPage(html, url, result.platform);
      result.blockReason = page.blockReason;
      if (page.isRecipe) result.suggestedKind = "DISH";
      result.ingredients = page.ingredients ?? result.ingredients;
      result.tutorialText = page.tutorialText ?? result.tutorialText;
      result.author = page.author ?? result.author;
      result.location = page.location ?? result.location;
      if (page.isVideo) result.isVideoSource = true;
      if (page.videoUrl) result.videoUrl = page.videoUrl;
      if (page.title && !(hasImage && query.title) && (!page.redirectUrl || !result.title)) {
        result.title = page.title;
      }
      // 分享文案中的到手价、区间和选中型号优先于默认 SKU。
      if (hints.price == null && page.price != null) {
        result.price = page.price;
        result.priceMax = page.priceMax;
      }
      result.specs = hints.specs ?? page.specs ?? result.specs;
      result.description = page.description?.slice(0, 1000) || result.description;
      const pageImage = addImages(page.images);
      result.fetchedLive ||= Boolean(page.title || page.price || pageImage || page.specs ||
        query.title || query.price || hasImage);
      if (!page.redirectUrl || (page.title && (page.images.length || page.price))) break;
      const next = new URL(page.redirectUrl, url);
      current = isPublicHttpUrl(next) ? next : null;
      if (current) rememberLink(current);
    } catch (error) {
      result.blockReason = error instanceof Error && /^HTTP (404|410)$/.test(error.message)
        ? "NOT_FOUND" : "NETWORK_ERROR";
      break;
    }
  }

  result.coverImage = result.images[0] ?? null;
  result.specs = (result.specs || extractSpecsFromText(result.title ?? ""))?.slice(0, 240) || null;
  result.suggestedKind = suggestKindFromContext(result.platform, result.title, rawInput) ?? result.suggestedKind;
  result.isVideoSource = result.platform !== "抖音商城" &&
    (result.isVideoSource || isVideoLink(result.platform, rawInput + " " + result.finalUrl));
  if (result.suggestedKind === "DISH") result.specs = null;
  result.suggestedCategory = suggestCategoryFromTitle(result.title, result.suggestedKind) ?? hints.suggestedCategory;
  Object.assign(result, describeProduct(result));
  result.canonicalUrl = normalizeCanonicalProductUrl(result.finalUrl, result.platform)
    ?? normalizeCanonicalProductUrl(result.url, result.platform);
  return result;
}
