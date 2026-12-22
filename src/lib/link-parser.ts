import { getProductHints, readLinkHints, type ProductHints } from "./product-hints";
import { parseProductPage } from "./product-page";
import { describeBlockReason, type ProductBlockReason, extractSpecsFromText, normalizeCanonicalProductUrl, platformFromHostname, suggestCategoryFromTitle } from "./product-share";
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
}

function decodePage(body: Buffer, contentType: string) {
  const charset = (contentType + " " + body.subarray(0, 2048).toString("latin1"))
    .match(/charset\s*=\s*["']?([\w-]+)/i)?.[1];
  return /^(gbk|gb2312|gb18030)$/i.test(charset ?? "")
    ? new TextDecoder("gb18030").decode(body)
    : body.toString("utf8");
}

export function describeProduct(result: ProductHints & Pick<ParsedLinkResult, "coverImage" | "blockReason">) {
  const extractedFields: string[] = [];
  if (result.title) extractedFields.push("物品名称");
  if (result.price != null) extractedFields.push("参考价格");
  if (result.specs) extractedFields.push("规格");
  if (result.suggestedCategory) extractedFields.push("分类");
  if (result.coverImage) extractedFields.push("封面图");
  if (result.url) extractedFields.push("购买链接");
  const blockReason = result.blockReason ?? (result.url && !result.coverImage ? "NO_IMAGE" : null);
  const notice = blockReason
    ? "已识别" + extractedFields.join("、") + "；" + describeBlockReason(blockReason, result.platform) + "。" +
      (!result.title ? "可先保存链接。" : "") +
      (!result.coverImage ? "可传截图或粘贴图片链接。" : "") +
      (result.price == null ? "价格可手动填写。" : "")
    : result.title
    ? `已识别${extractedFields.join("、")}，${result.price == null ? "未读到价格，可手动填写。" : "请核对后保存。"}`
    : result.url
    ? "未读到商品名，可直接保存链接，或换成带商品名的完整分享文案。"
    : "请粘贴完整的商品分享文案或填写名称。";
  return { extractedFields, notice, blockReason };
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

  // 下一跳可能直接超时，先保存已校验地址上的分享信息。
  function rememberLink(url: URL) {
    result.finalUrl = url.href;
    const platform = platformFromHostname(url.hostname);
    if (platform !== "其他") result.platform = platform;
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
    seen.add(current.href);
    try {
      const { url, body, contentType } = await load(current, "page", abort, next => {
        const { query, hasImage } = rememberLink(next);
        return Boolean(query.title && query.price && hasImage && result.platform === "抖音商城");
      });
      seen.add(url.href);
      const { query, hasImage } = rememberLink(url);
      const html = !contentType || /html/i.test(contentType) ? decodePage(body, contentType) : "";
      const page = parseProductPage(html, url, result.platform);
      result.blockReason = page.blockReason;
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
  result.suggestedCategory = suggestCategoryFromTitle(result.title) ?? hints.suggestedCategory;
  Object.assign(result, describeProduct(result));
  result.canonicalUrl = normalizeCanonicalProductUrl(result.finalUrl, result.platform)
    ?? normalizeCanonicalProductUrl(result.url, result.platform);
  return result;
}
