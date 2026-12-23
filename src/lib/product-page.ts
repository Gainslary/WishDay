import { cleanTitleCandidate, extractSpecsFromText, isGarbageTitle } from "./product-share";

type Fields = Record<string, unknown>;
type Prices = { price: number; priceMax: number | null };
type ProductPage = {
  blockReason?: "LOGIN_REQUIRED" | "VERIFICATION" | "NOT_FOUND";
  title: string | null;
  images: string[];
  price: number | null;
  priceMax: number | null;
  description: string | null;
  redirectUrl: string | null;
  specs: string | null;
  ingredients?: string[];
  tutorialText?: string | null;
  author?: string | null;
  location?: string | null;
  isRecipe?: boolean;
  isVideo?: boolean;
  videoUrl?: string | null;
};

function object(value: unknown): value is Fields {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function decode(raw: string) {
  return raw
    .replace(/&#(x[\da-f]{1,6}|\d{1,7});/gi, (_, n: string) => {
      const point = Number(/^x/i.test(n) ? "0" + n : n);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "";
    })
    .replace(/&quot;/gi, '"').replace(/&apos;/gi, "'").replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&amp;/gi, "&")
    .replace(/\\u([\da-f]{4})/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/\\([/'"])/g, "$1").trim();
}

function text(value: unknown): string | null {
  return typeof value === "string" ? decode(value.slice(0, 2000)) || null : null;
}

function titleOf(value: unknown) {
  const title = cleanTitleCandidate(text(value) ?? "");
  if (isGarbageTitle(title) || /^(?:商品详情|商品页|商品已下架|请打开.+查看|验证中心|访问验证|Security Check)$/i.test(title)) return null;
  return title.slice(0, 110);
}

function webUrl(raw: unknown, base: URL) {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 4096) return null;
  try {
    const url = new URL(decode(raw), base);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function attributes(tag: string) {
  const attrs = new Map<string, string>();
  for (const match of tag.matchAll(/\s([\w:-]{1,48})\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    attrs.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4]);
  }
  return attrs;
}

// 仅解析静态字面量。兼容抖音 RENDER_DATA 及内嵌状态中的 undefined，
// 不加载脚本，也不求值函数、模板或其他任意表达式。
function readState(raw: string): unknown {
  let source = raw.trim();
  try {
    if (/^(?:%7b|%5b)/i.test(source)) source = decodeURIComponent(source);
    // 一段 script 里可能还有其他赋值。只保留商品状态对象所在的语句。
    const assignment = /(?:^|;)\s*(?:(?:var|let|const)\s+)?(?:window\.)?(?:pageConfig|rawData|__INITIAL_STATE__|__INIT_DATA__|_ROUTER_DATA)\s*=\s*/i.exec(source);
    if (assignment) source = source.slice(assignment.index + assignment[0].length);
    const encoded = source.match(/^(?:[\w$.]+\s*=\s*)?JSON\.parse\((["'])([\s\S]*)\1\);?$/);
    if (encoded) source = encoded[1] === '"' ? JSON.parse('"' + encoded[2] + '"') : decode(encoded[2]);
    source = source.replace(/^(?:(?:var|let|const)\s+)?[\w$.]+\s*=\s*/, "").replace(/;$/, "");
    if (!source.startsWith("{") && !source.startsWith("[")) return null;
    try {
      return JSON.parse(source);
    } catch {
      if (source.startsWith("{&quot;")) return JSON.parse(decode(source));
      // 常见的页面配置对象带单引号、未加引号的键或尾逗号。
      const tokens = /(?<!\\)"(?:[^"\\]|\\.)*"|(?<!\\)'(?:[^'\\]|\\.)*'|([,{])\s*([$\w-]+)\s*:|\bundefined\b|,(?=\s*[}\]])|;/g;
      let json = "";
      let cursor = 0;
      for (const token of source.matchAll(tokens)) {
        const [part, start, key] = token;
        json += source.slice(cursor, token.index);
        if (part === ";") return JSON.parse(json);
        if (start) json += start + JSON.stringify(key) + ":";
        else if (part === "undefined") json += "null";
        else if (part !== ",") json += part.startsWith("'") ? JSON.stringify(decode(part.slice(1, -1))) : part;
        cursor = token.index + part.length;
      }
      return JSON.parse(json + source.slice(cursor));
    }
  } catch {
    return null;
  }
}

function amount(value: unknown, fen = false): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const raw = String(value).trim();
  // 要求完整数字，不截取未登录时的 19??、12*、***.00 等脱敏价格。
  if (!/^(?:[¥￥]|CNY|RMB)?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?\s*元?$/i.test(raw)) return null;
  const yuan = Number(raw.replace(/[^\d.]/g, "")) / (fen && /^\d+$/.test(raw) ? 100 : 1);
  return yuan > 0 && yuan < 1_000_000 ? yuan : null;
}

function range(low: unknown, high?: unknown, fen = false): Prices | null {
  const price = amount(low, fen);
  if (price === null) return null;
  const max = amount(high, fen);
  return { price, priceMax: max !== null && max > price ? max : null };
}

function offersOf(product: Fields) {
  const items = Array.isArray(product.offers) ? product.offers : [product.offers ?? product];
  const prices: number[] = [];
  for (const offer of items.slice(0, 100)) {
    if (!object(offer)) continue;
    const spec = object(offer.priceSpecification) ? offer.priceSpecification : offer;
    const value = range(offer.lowPrice ?? offer.price ?? spec.price, offer.highPrice);
    if (value) prices.push(value.price, value.priceMax ?? value.price);
  }
  return prices.length ? range(Math.min(...prices), Math.max(...prices)) : null;
}

function linkedProduct(parsed: unknown): Fields | undefined {
  const graph = object(parsed) && Array.isArray(parsed["@graph"]) ? parsed["@graph"] : parsed;
  const nodes = (Array.isArray(graph) ? graph : [graph]).filter(object);
  const isProduct = (type: unknown) => typeof type === "string" && /\bProduct(?:Group)?$/i.test(type);
  const recipe = nodes.find(node => [node["@type"]].flat().some(t => typeof t === "string" && /\bRecipe$/i.test(t)));
  const product = recipe ?? nodes.find((node) => {
    const type = node["@type"];
    return Array.isArray(type) ? type.some(isProduct) : isProduct(type);
  });
  if (!product) return undefined;
  // @graph 中价格与图片可以是独立节点，只解析页内引用。
  const byId = new Map(nodes.filter((node) => typeof node["@id"] === "string").map((node) => [node["@id"], node]));
  const resolve = (node: unknown) => object(node) ? byId.get(node["@id"]) ?? node : node;
  const linked = (value: unknown) => Array.isArray(value) ? value.slice(0, 100).map(resolve) : resolve(value);
  return { ...product, isRecipe: !!recipe, author: linked(product.author), offers: linked(product.offers), image: linked(product.image) };
}

// 合并同一字段的 snake_case 和 camelCase 拼写。只在选中的商品及其价格节点取价。
function fields(value: Fields): Fields {
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key.replaceAll("_", "").toLowerCase(), v]));
}

function statePrices(item: Fields, platform: string, depth = 0): Prices | null {
  if (depth > 3) return null;
  for (const key of ["pricetext", "pricestr", "displayprice", "priceinfo", "price"]) {
    const value = item[key];
    if (object(value)) {
      const nested = statePrices(fields(value), platform, depth + 1);
      if (nested) return nested;
    } else if (typeof value === "string" && (key !== "price" || /[¥￥元~～\-]/.test(value))) {
      const [low, high] = value.split(/[-~～至]/);
      const result = range(low, high);
      if (result) return result;
    }
  }
  const cents = range(item.minpricefen ?? item.pricefen ?? item.priceinfen ?? item.pricecent, item.maxpricefen, true);
  if (cents) return cents;
  if (platform === "拼多多") {
    const group = range(item.mingroupprice ?? item.groupprice, item.maxgroupprice, true);
    if (group) return group;
  }
  const fen = platform === "抖音商城" || platform === "拼多多";
  return range(item.minprice ?? item.minsaleprice, item.maxprice ?? item.maxsaleprice, fen) ??
    range(item.jdprice ?? item.promotionprice ?? item.discountprice ?? item.saleprice ??
      item.sellprice ?? item.price ?? item.pcpprice ?? item.reserveprice, undefined, fen);
}

function addImages(images: Set<string>, value: unknown, base: URL, depth = 0) {
  if (depth > 4 || images.size >= 4) return;
  if (Array.isArray(value)) {
    for (const image of value.slice(0, 10)) addImages(images, image, base, depth + 1);
  } else if (object(value)) {
    const image = fields(value);
    addImages(images, image.urldefault ?? image.url ?? image.contenturl ?? image.imageurl ??
      image.imgurl ?? image.urlpre ?? image.src ?? image.urllist, base, depth + 1);
  } else if (typeof value === "string") {
    const raw = value.startsWith("jfs/") ? "https://img14.360buyimg.com/n1/" + value : value;
    if (!raw.includes("/") && !/\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(raw)) return;
    const url = webUrl(raw, base);
    if (!url || /favicon|logo|icon_|sprite|blank\.gif|spacer|avatar|qrcode|erweima|badge|flag\.png/i.test(url.pathname)) return;
    url.protocol = "https:";
    images.add(url.href);
  }
}

function photos(item: Fields) {
  return item.images ?? item.imagelist ?? item.productimages ?? item.piclist ?? item.topgallery ?? item.gallery ??
    item.image ?? item.picurl ?? item.imgurl ?? item.pic ?? item.cover ?? item.mainimage ?? item.mainpic ??
    item.goodsimageurl ?? item.goodsthumbnailurl ?? item.hdthumburl ?? item.thumburl ?? item.src;
}

// 只遍历有限数量的详情对象，跳过推荐列表和商家资料，避免拼接不同商品的字段。
function findProduct(root: Fields, url: URL) {
  const queue = [{ data: root, role: "", parent: {} as Fields }];
  for (let i = 0; i < queue.length; i++) {
    const { data, role, parent } = queue[i];
    const item = fields(data);
    const named = item.goodsname ?? item.skuname ?? item.warename ?? item.productname ??
      item.producttitle ?? item.itemtitle ?? item.goodstitle;
    const detail = /^(?:product|goods|productbase|item|sku|ware|note)(?:info|detail|data)?$/.test(role);
    const title = titleOf(named ?? item.title ?? (detail ? item.name : null));
    if (title && (named || detail || photos(item) || item.price != null)) {
      return { item, title, parent };
    }
    for (const [key, child] of Object.entries(item)) {
      if (queue.length >= 120) break;
      if (!object(child) || /recommend|related|suggest|similar|guess|shop|seller|user|banner|advert|feed|comment/.test(key)) continue;
      if (role === "notedetailmap" && !url.pathname.includes(key)) continue;
      queue.push({ data: child, role: key, parent: item });
    }
  }
  return null;
}

function recipeFields(product: Fields, html: string) {
  const ingredients: string[] = [];
  const steps: string[] = [];
  const plain = (value: string) => decode(value.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  for (const ingredient of [product.recipeIngredient].flat()) {
    if (ingredients.length >= 60) break;
    if (typeof ingredient === "string") ingredients.push(...ingredient.split(/\r?\n/, 60).map(plain).filter(Boolean));
  }
  function instructions(value: unknown, depth = 0) {
    if (depth > 6 || steps.length >= 150) return;
    if (Array.isArray(value)) {
      for (const entry of value.slice(0, 150)) instructions(entry, depth + 1);
    } else if (object(value)) {
      instructions(value.itemListElement ?? value.text ?? value.name, depth + 1);
    } else if (typeof value === "string") {
      steps.push(...value.split(/\r?\n/, 150).map(plain).filter(Boolean));
    }
  }
  instructions(product.recipeInstructions);
  if (html && !ingredients.length) {
    for (const row of html.matchAll(/<tr\b([^>]{0,500})>([\s\S]{1,4096}?)<\/tr>/gi)) {
      if (/recipeIngredient|itemprop=["']ingredients|class=["'](?:name|amount)\b/i.test(row[0])) {
        const line = plain(row[2]);
        if (line) ingredients.push(line);
      }
    }
    if (!ingredients.length) {
      for (const row of html.matchAll(/<(?:li|div|span|p)\b[^>]{0,512}itemprop=["'](?:recipeIngredient|ingredients)["'][^>]*>([\s\S]{1,2048}?)<\/(?:li|div|span|p)>/gi)) {
        const line = plain(row[1]);
        if (line) ingredients.push(line);
      }
    }
  }
  if (html && !steps.length) {
    for (const step of html.matchAll(/<(p|li|div|span)\b[^>]{0,512}(?:class=["'][^"']*\btext\b[^"']*["']|itemprop=["']recipeInstructions["'])[^>]*>([\s\S]{1,4096}?)<\/\1>/gi)) {
      const line = plain(step[2]);
      if (line) steps.push(line);
    }
  }
  const author = [product.author].flat()[0];
  return {
    isRecipe: true,
    author: text(object(author) ? author.name : author)?.slice(0, 80) ?? null,
    ingredients: ingredients.slice(0, 60).map(line => line.slice(0, 120)),
    tutorialText: steps.map((step, i) => (i + 1) + ". " + step).join("\n").slice(0, 5000) || null,
  };
}

export function parseProductPage(html: string, url: URL, platform: string): ProductPage {
  const empty: ProductPage = {
    title: null, images: [], price: null, priceMax: null,
    description: null, redirectUrl: null, specs: null,
  };
  html = html.slice(0, 1_000_000);
  const documentTitle = text(html.match(/<title\b[^>]{0,256}>([^<]{1,1024})<\/title>/i)?.[1]);
  if (/页面不见了|页面不存在|已下架|已失效|404|not found/i.test(documentTitle ?? "") ||
      /\/404(?:[./]|$)/.test(url.pathname)) return { ...empty, blockReason: "NOT_FOUND" };
  if (/登录|sign in|log in/i.test(documentTitle ?? "") || /^(?:login|passport)\./i.test(url.hostname) ||
      /\/(?:login|login_jump|_____tmd_____)(?:[./]|$)/i.test(url.pathname) ||
      /_____tmd_____|login_jump|_config_\s*(?:\.action\s*=\s*|=\s*\{[^;]{0,8192}?["']?action["']?\s*:\s*)["']login["']/i.test(html) ||
      /(?:location|redirect|url)[^;<]{0,150}\/\/login\.(?:m\.)?taobao\.com\b/i.test(html.replaceAll("\\/", "/"))) {
    return { ...empty, blockReason: "LOGIN_REQUIRED" };
  }
  if (/安全验证|访问验证|人机验证|验证中心|访问受限|验证码|滑块验证|captcha|access denied|just a moment|security check/i.test(documentTitle ?? "") ||
      /^captcha\./i.test(url.hostname) || /\/(?:captcha|verify)(?:[./]|$)/i.test(url.pathname)) {
    return { ...empty, blockReason: "VERIFICATION" };
  }

  const meta = new Map<string, string>();
  const socialImages: string[] = [];
  for (const tag of html.matchAll(/<meta\b[^>]{1,4096}>/gi)) {
    const attrs = attributes(tag[0]);
    const key = (attrs.get("property") ?? attrs.get("name") ?? attrs.get("itemprop") ?? attrs.get("http-equiv"))?.toLowerCase();
    const content = attrs.get("content");
    if (!key || !content) continue;
    if (!meta.has(key)) meta.set(key, content);
    if (/^(?:(?:og|twitter):)?image(?::(?:secure_)?url)?$/.test(key)) socialImages.push(content);
  }
  const refresh = meta.get("refresh")?.match(/^\s*\d+\s*;\s*url\s*=\s*['"]?([^'"]+)/i)?.[1];
  const location = html.match(/\b(?:window\.)?location(?:\.href\s*=|\s*=|\.(?:replace|assign)\s*\()\s*["']([^"']{1,4096})["']/i)?.[1];
  const shortUrl = platform === "淘宝" ? html.match(/\b(?:var|let|const)\s+url\s*=\s*["']([^"']{1,4096})["']/i)?.[1] : null;
  const redirectUrl = webUrl(refresh ?? location ?? shortUrl, url)?.href ?? null;

  let product: Fields = {};
  let state: ReturnType<typeof findProduct> = null;
  const scripts = /<script\b([^>]{0,2048})>/gi;
  const closing = /<\/script\s*>/gi;
  for (let i = 0; i < 150; i++) {
    const tag = scripts.exec(html);
    if (!tag) break;
    closing.lastIndex = scripts.lastIndex;
    const end = closing.exec(html);
    if (!end) break;
    const raw = html.slice(scripts.lastIndex, end.index);
    scripts.lastIndex = closing.lastIndex;
    if (!raw || raw.length > 800_000) continue;
    if (/application\/ld\+json/i.test(tag[1])) {
      const found = linkedProduct(readState(raw));
      if (found && (!product.name || found.isRecipe)) product = found;
    } else if (!state && /^(?:淘宝|京东|拼多多|抖音商城|小红书)$/.test(platform)) {
      const parsed = readState(raw);
      if (object(parsed)) state = findProduct(parsed, url);
    }
  }

  const item = state?.item ?? {};
  const shortTitle = shortUrl && html.match(/\b(?:var|let|const)\s+title\s*=\s*['"]([^"']{2,150})['"]/i)?.[1];
  const heading = html.match(/<(?:h1|div|span)\b[^>]{0,512}(?:itemprop=["']name["']|class=["'](?:sku-name|product-title|goods-title)["'])[^>]{0,256}>\s*([^<]{2,256})</i)?.[1];
  const kitchen = platform === "下厨房";
  const dishName = kitchen && html.match(/<h1\b[^>]*>([\s\S]{1,512}?)<\/h1>/i)?.[1]?.replace(/<[^>]*>/g, "");
  const title = titleOf(product.name) ?? titleOf(dishName) ?? state?.title ?? titleOf(meta.get("og:title")) ??
    titleOf(meta.get("twitter:title")) ?? titleOf(shortTitle) ?? titleOf(heading) ?? titleOf(documentTitle);
  const description = text(product.description) ?? text(item.desc ?? item.description) ??
    text(meta.get("og:description")) ?? text(meta.get("description"));
  const images = new Set<string>();
  addImages(images, product.image, url);
  addImages(images, photos(item), url);
  addImages(images, socialImages, url);
  if (!images.size && title) {
    // 只匹配标明为主图的节点，不能把同 CDN 的推荐商品、店铺广告当作封面。
    for (const image of html.matchAll(/<img\b[^>]{1,4096}>/gi)) {
      const attrs = attributes(image[0]);
      if (attrs.get("itemprop") !== "image" &&
          !/\b(?:spec-img|main-img|main-pic|product-image|goods-image)\b/i.test(image[0])) continue;
      addImages(images, attrs.get("data-origin") ?? attrs.get("data-src") ?? attrs.get("src"), url);
      if (images.size) break;
    }
  }
  const prices = offersOf(product) ??
    range(meta.get("product:price:amount") ?? meta.get("og:price:amount") ?? meta.get("og:price") ??
      meta.get("price") ?? meta.get("lowprice"), meta.get("highprice")) ??
    statePrices(item, platform) ?? (state && statePrices(state.parent, platform));
  const variants = [product.color, product.size, item.color, item.size, item.skutext, item.skuprops]
    .map(text).filter((field) => field && field.length <= 60);
  const specs = Array.from(new Set(variants)).join(" · ") || extractSpecsFromText([title, description].join("\n"));
  const rawVideoUrl = meta.get("og:video:secure_url") ?? meta.get("og:video:url") ?? meta.get("og:video");
  const videoUrl = webUrl(rawVideoUrl, url)?.href ?? null;
  return {
    title, images: [...images], price: prices?.price ?? null, priceMax: prices?.priceMax ?? null,
    ...(product.isRecipe || kitchen ? recipeFields(product, kitchen ? html : "") : {}),
    ...(platform === "小红书" && (item.type === "video" || meta.has("og:video") || meta.get("og:type")?.startsWith("video")) && { isVideo: true }),
    ...(videoUrl && { videoUrl }),
    description, specs, redirectUrl: redirectUrl === url.href ? null : redirectUrl,
  };
}
