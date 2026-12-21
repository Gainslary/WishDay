import { getProductHints, readLinkHints, type ProductHints } from "./product-hints";
import { parseProductPage } from "./product-page";
import { extractSpecsFromText, platformFromHostname, suggestCategoryFromTitle } from "./product-share";
import { fetchPublicResource, isPublicHttpUrl } from "./public-resource";

export {
  detectPlatform,
  extractPricesFromText,
  extractTitleHintFromShareText,
  extractUrlFromText,
  suggestCategoryFromTitle,
} from "./product-share";

export interface ParsedLinkResult extends ProductHints {
  finalUrl: string | null;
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

export function describeProduct(result: ProductHints & { coverImage: string | null }) {
  const extractedFields: string[] = [];
  if (result.title) extractedFields.push("物品名称");
  if (result.price != null) extractedFields.push("参考价格");
  if (result.specs) extractedFields.push("规格");
  if (result.suggestedCategory) extractedFields.push("分类");
  if (result.coverImage) extractedFields.push("封面图");
  if (result.url) extractedFields.push("购买链接");
  const notice = result.title
    ? `已识别${extractedFields.join("、")}，请核对后保存。`
    : result.url
    ? "未读到商品名，可直接保存链接，或换成带商品名的完整分享文案。"
    : "请粘贴完整的商品分享文案或填写名称。";
  return { extractedFields, notice };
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

  // HTTP 跳转由加载器逐跳校验。这里只跟随页面中明确给出的商品跳转，不执行脚本。
  while (current && seen.size < 3 && !seen.has(current.href) && !abort.aborted) {
    seen.add(current.href);
    try {
      const { url, body, contentType } = await load(current, "page", abort, (next) => {
        const card = readLinkHints(next);
        return Boolean(card.title && card.image && card.price);
      });
      seen.add(url.href);
      result.finalUrl = url.href;
      const platform = platformFromHostname(url.hostname);
      if (platform !== "其他") result.platform = platform;
      const html = !contentType || /html/i.test(contentType) ? decodePage(body, contentType) : "";
      const page = parseProductPage(html, url, result.platform);
      const query = readLinkHints(url);
      const title = query.image && query.title ? query.title : page.title ?? query.title;
      const price = page.price ?? query.price;
      // 文案里的到手价、区间和选中型号通常比商品默认 SKU 更贴近用户的选择。
      if (title && !page.redirectUrl) result.title = title.slice(0, 120);
      else if (!result.title && title) result.title = title.slice(0, 120);
      if (hints.price == null && price != null && price > 0 && price <= 10_000_000) {
        result.price = price;
        result.priceMax = page.price != null ? page.priceMax : query.priceMax;
      }
      result.specs = hints.specs ?? page.specs ?? query.specs ?? result.specs;
      result.description = page.description?.slice(0, 1000) || result.description;
      const candidates = query.image ? [query.image, ...page.images] : page.images;
      const images = candidates.filter(link => {
        try { return isPublicHttpUrl(new URL(link)); } catch { return false; }
      });
      result.images = [...new Set([...images, ...result.images])].slice(0, 4);
      result.fetchedLive ||= Boolean(title || price || images.length || page.specs);
      if (!page.redirectUrl || (page.title && (page.images.length || page.price))) break;
      const next = new URL(page.redirectUrl, url);
      current = isPublicHttpUrl(next) ? next : null;
    } catch {
      // 登录页、网络失败或缺失的页面数据均不影响保存分享文案和原链接。
      break;
    }
  }

  result.coverImage = result.images[0] ?? null;
  result.specs = (result.specs || extractSpecsFromText(result.title ?? ""))?.slice(0, 240) || null;
  result.suggestedCategory = suggestCategoryFromTitle(result.title) ?? hints.suggestedCategory;
  Object.assign(result, describeProduct(result));
  return result;
}
