export interface ParsedLinkResult {
  url: string | null;
  finalUrl: string | null;
  platform: string;
  title: string | null;
  coverImage: string | null;
  images: string[];
  price: number | null;
  priceMax: number | null;
  suggestedCategory: string | null;
  description: string | null;
  fetchedLive: boolean;
  extractedFields: string[];
  notice: string;
}

export function detectPlatform(urlOrText: string): string {
  const lower = urlOrText.toLowerCase();
  if (
    lower.includes("taobao.com") ||
    lower.includes("tb.cn") ||
    lower.includes("tmall.com") ||
    lower.includes("tmall.hk") ||
    lower.includes("淘宝") ||
    lower.includes("天猫") ||
    /[￥₴$€《][A-Za-z0-9]{8,16}[￥₴$€《]/.test(urlOrText)
  ) {
    return "淘宝";
  }
  if (
    lower.includes("jd.com") ||
    lower.includes("3.cn") ||
    lower.includes("jingxi.com") ||
    lower.includes("京东")
  ) {
    return "京东";
  }
  if (
    lower.includes("yangkeduo.com") ||
    lower.includes("pinduoduo.com") ||
    lower.includes("pdd.cn") ||
    lower.includes("拼多多")
  ) {
    return "拼多多";
  }
  if (
    lower.includes("xiaohongshu.com") ||
    lower.includes("xhslink.com") ||
    lower.includes("小红书")
  ) {
    return "小红书";
  }
  if (lower.includes("amazon.")) {
    return "Amazon";
  }
  if (
    lower.includes("apple.com") ||
    lower.includes("mi.com") ||
    lower.includes("xiaomiyoupin.com") ||
    lower.includes("dewu.com") ||
    lower.includes("poizon.com")
  ) {
    return "官方店";
  }
  return "其他";
}

/**
 * 精准提取分享文案中的商品链接，避免误吃紧随其后的中文或全角标点；
 * 也支持无协议短链（如 e.tb.cn/h.xxx、3.cn/xxx、xhslink.com/a/xxx）。
 */
export function extractUrlFromText(rawText: string): string | null {
  const fullMatch = rawText.match(
    /https?:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+/i
  );
  if (fullMatch) {
    return fullMatch[0].replace(/[.,;!?)\]]+$/, "");
  }

  const bareShortMatch = rawText.match(
    /\b((?:[a-z0-9-]+\.)?(?:tb\.cn|3\.cn|jd\.com|xhslink\.com|xiaohongshu\.com|yangkeduo\.com|pinduoduo\.com|taobao\.com|tmall\.com)\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+)/i
  );
  if (bareShortMatch?.[1]) {
    return `https://${bareShortMatch[1].replace(/[.,;!?)\]]+$/, "")}`;
  }
  return null;
}

const GENERIC_BRACKET_TAGS = new Set([
  "淘宝",
  "天猫",
  "京东",
  "京东自营",
  "自营",
  "拼多多",
  "小红书",
  "得物",
  "抖音",
  "官方",
  "旗舰店",
  "百亿补贴",
  "大促价保",
  "7天无理由退货",
  "7天无理由",
  "退货宝",
  "假一赔四",
  "正品险",
  "包邮",
  "限时特惠",
  "聚划算",
  "热销",
]);

function cleanTitleCandidate(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—:：|,，。、!！?？·•]+/, "")
    .replace(/[\s\-–—:：|,，。、!！?？·•]+$/, "")
    .replace(/【图片\s*价格\s*品牌\s*评论】\s*[-–—]?\s*京东$/i, "")
    .replace(/\s*[-–—|_]\s*(淘宝网|tmall\.com天猫|天猫|京东商城|京东|拼多多|小红书|Amazon(?:\.[a-z.]+)?)$/i, "")
    .trim();
}

function isGarbageTitle(title: string | null | undefined): boolean {
  if (!title) return true;
  const t = title.trim();
  if (t.length < 2) return true;
  if (/^https?:\/\//i.test(t)) return true;
  const badPatterns = [
    /^(淘宝网|淘宝|天猫|京东|京东商城|拼多多|拼多多商城|小红书|登录|注册|验证|安全验证|访问受限|出错了|页面不存在|404|Error|Just a moment)$/i,
    /(登录|安全验证|滑块验证|人机验证|访问受限|淘宝网\s*[-–—]\s*淘！我喜欢|小红书\s*[-–—]\s*你的生活兴趣社区|京东\(JD\.COM\)|拼多多\s*[-–—]\s*新电商开创者|拼多多商城|复制打开|快来看看吧)/i,
    /^[A-Za-z0-9\s\-_./?=&%]+$/, // 纯链接残留或无意义乱码（但允许正常英文商品名，见下方放宽）
  ];
  // 放宽正常英文商品名（例如 "Fellow Stagg EKG"、"Sony WH-1000XM5"）
  if (badPatterns[0].test(t) || badPatterns[1].test(t)) return true;
  if (/^[A-Za-z0-9]{6,20}$/.test(t)) return true; // 单个纯口令串
  return false;
}

/**
 * 专门针对淘宝、京东、拼多多、小红书真实手机 App 分享文案提取商品名
 */
export function extractTitleHintFromShareText(
  rawText: string,
  url: string | null
): string | null {
  // 1. 优先匹配「...」（淘宝新版、京东新版最标准的商品标题容器）
  const cornerMatches = [...rawText.matchAll(/「([^」]{2,140})」/g)];
  for (const m of cornerMatches) {
    const candidate = cleanTitleCandidate(m[1]);
    if (candidate.length >= 2 && !isGarbageTitle(candidate)) {
      return candidate.slice(0, 100);
    }
  }

  // 2. 匹配小红书常见分享格式：
  //    "52 某某标题发布了一篇小红书笔记，快来看吧！ 😆 abcdef 😆 http://xhslink.com/..."
  const xhsMatch = rawText.match(
    /^\s*(?:\d{1,3}\s+)?(.{2,100}?)\s*发布了一篇小红书(?:笔记|视频)/
  );
  if (xhsMatch?.[1]) {
    const candidate = cleanTitleCandidate(xhsMatch[1]);
    if (!isGarbageTitle(candidate)) return candidate.slice(0, 100);
  }

  // 3. 匹配拼多多 / 京东 "发现了一个好物：xxx，拼单价..."
  const goodFindMatch = rawText.match(
    /(?:发现了一个好物|发现了|推荐给你|分享给你)[:：]?\s*[【「]?([^，,。\n】」]{2,100})[】」]?/
  );
  if (goodFindMatch?.[1]) {
    const candidate = cleanTitleCandidate(goodFindMatch[1]);
    if (!isGarbageTitle(candidate) && !GENERIC_BRACKET_TAGS.has(candidate)) {
      return candidate.slice(0, 100);
    }
  }

  // 4. 匹配【...】中真正的商品标题（跳过【淘宝】【大促价保】等标签）
  const squareMatches = [...rawText.matchAll(/【([^】]{2,140})】/g)];
  for (const m of squareMatches) {
    const inner = cleanTitleCandidate(m[1]);
    if (
      inner.length >= 4 &&
      !GENERIC_BRACKET_TAGS.has(inner) &&
      !/(满\d+减\d+|价保|无理由|退货|包邮|补贴|券后|拍\d+件)/.test(inner) &&
      !isGarbageTitle(inner)
    ) {
      return inner.slice(0, 100);
    }
  }

  // 5. 兜底：彻底清洗掉 URL、口令码、平台标签与常见引导句
  let cleaned = rawText;
  if (url) {
    cleaned = cleaned.replace(url, " ");
  }
  cleaned = cleaned
    .replace(/https?:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+/gi, " ")
    .replace(/(?:\b\d{1,2}\s*)?[￥¥₴$€《][^￥¥₴$€《\n]{4,40}[￥¥₴$€《]/g, " ")
    .replace(/😆\s*[A-Za-z0-9]{6,20}\s*😆/g, " ")
    .replace(/【[^】]{1,18}】/g, (whole, _off) => {
      const inner = whole.slice(1, -1).trim();
      return GENERIC_BRACKET_TAGS.has(inner) ||
        /(满\d+减\d+|价保|无理由|退货|补贴|包邮)/.test(inner)
        ? " "
        : ` ${inner} `;
    })
    .replace(
      /(复制本条信息|复制打开|打开淘宝|打开天猫|打开京东|打开拼多多|打开小红书|点击链接直接打开|点击链接|或者\s*淘宝搜索直接打开|淘宝搜索直接打开|长按复制|App查看精彩内容|快来看看吧|我分享给你了一个超赞的内容|限时满\d+减\d+|大促价保|7天无理由退货|假一赔四|退货宝|拼单价只要|券后价|到手价|立即抢购|去看看)/gi,
      " "
    )
    .replace(/(?:¥|￥|RMB|价格[:：]?\s*|参考价[:：]?\s*)\s*\d+(?:\.\d{1,2})?(?:\s*[-~～]\s*(?:¥|￥)?\d+(?:\.\d{1,2})?)?\s*元?/gi, " ")
    .replace(/\b(?:HU|CZ|MF|CA|ZH|TK|AC|AA|BB)\d{3,6}\b/gi, " ")
    .replace(/^\s*\d{1,3}\s+/, "")
    .replace(/[😆🔥✨👍🎉💖❤️🛒📦]/gu, " ");

  cleaned = cleanTitleCandidate(cleaned);
  if (cleaned.length >= 2 && !isGarbageTitle(cleaned)) {
    return cleaned.slice(0, 100);
  }
  return null;
}

/**
 * 提取价格或价格区间，严格忽略脱敏价（如 1??9）和淘口令数字
 */
export function extractPricesFromText(text: string): {
  price: number | null;
  priceMax: number | null;
} {
  // 先去掉淘口令，避免 ￥CZ0001 Abc123￥ 干扰
  const scrubbed = text.replace(/(?:\b\d{1,2}\s*)?[￥¥₴$€《][^￥¥₴$€《\n]{4,40}[￥¥₴$€《]/g, " ");

  // 区间价：¥199-299 或 199~299元
  const rangeMatch = scrubbed.match(
    /(?:¥|￥|RMB|价格[:：]?\s*|到手价[:：]?\s*|拼单价(?:只要)?[:：]?\s*|券后价[:：]?\s*)(\d{1,6}(?:\.\d{1,2})?)\s*[-~～]\s*(?:¥|￥)?(\d{1,6}(?:\.\d{1,2})?)(?![?*0-9A-Za-z])/i
  );
  if (rangeMatch) {
    const p1 = Number(rangeMatch[1]);
    const p2 = Number(rangeMatch[2]);
    if (Number.isFinite(p1) && Number.isFinite(p2) && p1 > 0 && p2 >= p1 && p2 < 1_000_000) {
      return { price: p1, priceMax: p2 > p1 ? p2 : null };
    }
  }

  // 单价：必须紧跟货币或价格提示词，且后面不接 ? / * / 字母（防脱敏价 1??9）
  const singleMatch = scrubbed.match(
    /(?:¥|￥|RMB|到手价|券后价|拼单价(?:只要)?|参考价|现价|售价|价格)\s*[:：约]?\s*(\d{1,6}(?:\.\d{1,2})?)(?![?*A-Za-z])/i
  );
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    if (Number.isFinite(val) && val > 0 && val < 1_000_000) {
      return { price: val, priceMax: null };
    }
  }

  // 中文“xxx元”格式
  const yuanMatch = scrubbed.match(/(?:^|[^\dA-Za-z])(\d{1,6}(?:\.\d{1,2})?)\s*元(?![\d?*])/);
  if (yuanMatch) {
    const val = Number(yuanMatch[1]);
    if (Number.isFinite(val) && val > 0 && val < 1_000_000) {
      return { price: val, priceMax: null };
    }
  }

  return { price: null, priceMax: null };
}

export function suggestCategoryFromTitle(title: string | null): string | null {
  if (!title) return null;
  const t = title.toLowerCase();
  if (/(相机|镜头|耳机|键盘|鼠标|音箱|手机|ipad|手表|手环|充电|显示器|电脑|switch|ps5|kindle|胶片|数码)/.test(t)) {
    return "数码科技";
  }
  if (/(咖啡|手冲|茶具|茶叶|零食|巧克力|蛋糕|酒|茅台|红酒|抹茶|滤杯|磨豆|保温杯|水杯)/.test(t)) {
    return "美食咖啡";
  }
  if (/(围巾|大衣|毛衣|外套|连衣裙|裤|鞋|靴|包|睡衣|家居服|羊绒|羽绒|衬衫|帽子|项链|耳环|戒指|腕表)/.test(t)) {
    return "服饰鞋包";
  }
  if (/(面霜|精华|水乳|口红|唇膏|香水|防晒|眼霜|面膜|洁面|洗发|护发|吹风机|美容仪|护肤|彩妆)/.test(t)) {
    return "美妆护肤";
  }
  if (/(香薰|蜡烛|投影|台灯|落地灯|床品|四件套|枕头|被子|收纳|花瓶|地毯|沙发|锅|碗|盘|空气炸锅|吸尘器|加湿器|除湿)/.test(t)) {
    return "家居生活";
  }
  if (/(书|小说|手账|钢笔|墨水|文具|画册|黑胶|唱片|拼图|乐高|积木)/.test(t)) {
    return "书籍文创";
  }
  if (/(门票|酒店|露营|帐篷|行李箱|登山|徒步|温泉|机票|旅行)/.test(t)) {
    return "体验旅行";
  }
  return null;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(host)) {
    return true;
  }
  return false;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\\u002F/gi, "/")
    .replace(/\\\//g, "/");
}

function extractMetaTag(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regexes = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, "i"),
  ];
  for (const re of regexes) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1].trim());
  }
  return null;
}

function normalizeImageUrl(raw: string | null | undefined, baseUrl: URL): string | null {
  if (!raw) return null;
  let u = decodeHtmlEntities(raw.trim());
  if (!u || u.startsWith("data:")) return null;
  if (u.startsWith("//")) {
    u = `https:${u}`;
  } else if (!/^https?:\/\//i.test(u)) {
    try {
      u = new URL(u, baseUrl).toString();
    } catch {
      return null;
    }
  }
  // 尽量升级 http 图片链接为 https（避免 HTTPS 站点混合内容拦截）
  if (u.startsWith("http://")) {
    u = `https://${u.slice(7)}`;
  }
  // 过滤明显的小图标、透明占位图、客服头像
  if (
    /(favicon|logo|icon_|sprite|blank\.gif|spacer|avatar|qrcode|erweima|badge|flag\.png)/i.test(u)
  ) {
    return null;
  }
  return u;
}

function extractJsonLdProduct(html: string, baseUrl: URL): {
  title: string | null;
  images: string[];
  price: number | null;
  description: string | null;
} {
  const scripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of scripts) {
    try {
      const raw = JSON.parse(m[1].trim());
      const items = Array.isArray(raw) ? raw : [raw];
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const typeStr = String(item["@type"] || "");
        if (/Product|Offer/i.test(typeStr) || item.name) {
          const title = typeof item.name === "string" ? cleanTitleCandidate(item.name) : null;
          const rawImgs = Array.isArray(item.image)
            ? item.image
            : typeof item.image === "string"
            ? [item.image]
            : [];
          const images = rawImgs
            .map((x: unknown) =>
              typeof x === "string"
                ? normalizeImageUrl(x, baseUrl)
                : x && typeof x === "object" && "url" in x
                ? normalizeImageUrl(String((x as { url: unknown }).url), baseUrl)
                : null
            )
            .filter((x: string | null): x is string => Boolean(x));

          const offers = Array.isArray(item.offers) ? item.offers[0] : item.offers;
          const rawPrice = offers?.price ?? offers?.lowPrice ?? item.price;
          const p = rawPrice != null ? Number(rawPrice) : null;
          const price = p != null && Number.isFinite(p) && p > 0 ? p : null;
          const description = typeof item.description === "string" ? item.description.trim() : null;
          if (title || images.length > 0) {
            return { title, images, price, description };
          }
        }
      }
    } catch {
      // ignore invalid json-ld
    }
  }
  return { title: null, images: [], price: null, description: null };
}

function extractPlatformSpecificData(
  html: string,
  finalUrl: URL,
  platform: string
): {
  title: string | null;
  images: string[];
  price: number | null;
  redirectUrl: string | null;
} {
  const host = finalUrl.hostname.toLowerCase();
  const images: string[] = [];
  let title: string | null = null;
  let price: number | null = null;
  let redirectUrl: string | null = null;

  // 1. 淘宝 / 天猫短链中转页（e.tb.cn / m.tb.cn）
  if (host.includes("tb.cn") || platform === "淘宝") {
    const varUrl = html.match(/var\s+url\s*=\s*['"](https?:\/\/[^'"]+)['"]/i)?.[1];
    if (varUrl) redirectUrl = decodeHtmlEntities(varUrl);

    const extraTitle =
      html.match(/"title"\s*:\s*"([^"]{3,140})"/i)?.[1] ??
      html.match(/var\s+title\s*=\s*['"]([^'"]{3,140})['"]/i)?.[1];
    if (extraTitle) title = cleanTitleCandidate(decodeHtmlEntities(extraTitle));

    const extraPic =
      html.match(/"(?:pic|picUrl|image|imgUrl)"\s*:\s*"((?:https?:)?\\?\/\\?\/[^"]+)"/i)?.[1];
    const normPic = normalizeImageUrl(extraPic, finalUrl);
    if (normPic) images.push(normPic);

    const extraPrice = html.match(
      /"(?:price|reservePrice|discountPrice|promotionPrice)"\s*:\s*"?(\d{1,6}(?:\.\d{1,2})?)"?/i
    )?.[1];
    if (extraPrice) {
      const v = Number(extraPrice);
      if (Number.isFinite(v) && v > 0) price = v;
    }

    // 淘宝/天猫详情页主图 CDN 兜底匹配
    const aliImgs = html.match(
      /(?:https?:)?\/\/(?:img|gw)\.alicdn\.com\/(?:imgextra|bao\/uploaded|i\d)\/[^"'\s<>\\]+?\.(?:jpg|jpeg|png|webp)/gi
    );
    if (aliImgs) {
      for (const raw of aliImgs.slice(0, 6)) {
        const u = normalizeImageUrl(raw, finalUrl);
        if (u && !images.includes(u)) images.push(u);
        if (images.length >= 3) break;
      }
    }
  }

  // 2. 京东详情页与短链（item.jd.com / item.m.jd.com / 3.cn）
  if (host.includes("jd.com") || host.includes("3.cn") || platform === "京东") {
    const skuName =
      html.match(/"(?:skuName|wareName)"\s*:\s*"([^"]{3,160})"/i)?.[1];
    if (skuName) {
      title = cleanTitleCandidate(decodeHtmlEntities(skuName));
    }

    // 京东移动详情页高清主图数组："image":["jfs/t1/..."]
    const imgArrayMatch = html.match(/"image"\s*:\s*\[([^\]]{10,1200})\]/i);
    if (imgArrayMatch?.[1]) {
      const paths = [...imgArrayMatch[1].matchAll(/"(jfs\/[^"]+\.(?:jpg|jpeg|png|webp))"/gi)];
      for (const p of paths.slice(0, 4)) {
        const full = `https://img14.360buyimg.com/n1/${p[1]}`;
        if (!images.includes(full)) images.push(full);
      }
    }

    // 京东直链 360buyimg 商品图（排除 imagetools/jdphoto 等小图标）
    if (images.length === 0) {
      const jdImgs = html.match(
        /(?:https?:)?\/\/(?:img\d+|m)\.360buyimg\.com\/(?:n\d|mobilecms|pop)\/[^"'\s<>\\]+?\.(?:jpg|jpeg|png|webp)/gi
      );
      if (jdImgs) {
        for (const raw of jdImgs.slice(0, 6)) {
          const u = normalizeImageUrl(raw, finalUrl);
          if (u && !images.includes(u)) images.push(u);
          if (images.length >= 3) break;
        }
      }
    }

    // 京东价格（严格排除包含 ? 或 * 的未登录脱敏价）
    const jdPrice = html.match(
      /"(?:jdPrice|pcpPrice|salePrice|price)"\s*:\s*"(\d{1,6}(?:\.\d{1,2})?)"/i
    )?.[1];
    if (jdPrice) {
      const v = Number(jdPrice);
      if (Number.isFinite(v) && v > 0) price = v;
    }
  }

  // 3. 小红书笔记与商品页（xiaohongshu.com / xhslink.com）
  if (host.includes("xiaohongshu.com") || host.includes("xhslink.com") || platform === "小红书") {
    const xhsTitle =
      extractMetaTag(html, "og:title") ??
      html.match(/"title"\s*:\s*"([^"]{2,120})"/i)?.[1];
    if (xhsTitle && !isGarbageTitle(xhsTitle)) {
      title = cleanTitleCandidate(decodeHtmlEntities(xhsTitle));
    }

    const xhsMetaImg = extractMetaTag(html, "og:image");
    const normMeta = normalizeImageUrl(xhsMetaImg, finalUrl);
    if (normMeta && !images.includes(normMeta)) images.push(normMeta);

    const xhsImgs = html.match(
      /(?:https?:)?\/\/(?:sns-webpic|ci|qimg)[^"'\s<>\\]*?xhscdn\.com\/[^"'\s<>\\]+/gi
    );
    if (xhsImgs) {
      for (const raw of xhsImgs.slice(0, 6)) {
        const cleaned = raw.replace(/\\u002F/gi, "/").replace(/\\\//g, "/");
        const u = normalizeImageUrl(cleaned, finalUrl);
        if (u && !images.includes(u)) images.push(u);
        if (images.length >= 3) break;
      }
    }

    const xhsPrice = html.match(
      /"(?:minPrice|salePrice|price|originPrice)"\s*:\s*"?(\d{1,6}(?:\.\d{1,2})?)"?/i
    )?.[1];
    if (xhsPrice) {
      const v = Number(xhsPrice);
      // 小红书部分接口价格以分为单位，若过大不贸然采用
      if (Number.isFinite(v) && v > 0 && v < 100_000) price = v;
    }
  }

  // 4. 拼多多页面
  if (host.includes("pinduoduo.com") || host.includes("yangkeduo.com") || platform === "拼多多") {
    const pddTitle = html.match(/"goodsName"\s*:\s*"([^"]{3,160})"/i)?.[1];
    if (pddTitle) title = cleanTitleCandidate(decodeHtmlEntities(pddTitle));

    const pddImgs = html.match(
      /(?:https?:)?\/\/[^"'\s<>\\]*?pddpic\.com\/[^"'\s<>\\]+?\.(?:jpg|jpeg|png|webp)/gi
    );
    if (pddImgs) {
      for (const raw of pddImgs.slice(0, 4)) {
        const u = normalizeImageUrl(raw, finalUrl);
        if (u && !images.includes(u)) images.push(u);
        if (images.length >= 3) break;
      }
    }
  }

  // 通用 meta refresh 跳转检测
  if (!redirectUrl) {
    const metaRefresh = html.match(
      /<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"'\s>]+)/i
    )?.[1];
    if (metaRefresh) {
      try {
        redirectUrl = new URL(decodeHtmlEntities(metaRefresh), finalUrl).toString();
      } catch {
        // ignore
      }
    }
  }

  return { title, images, price, redirectUrl };
}

async function fetchHtmlOnce(targetUrl: string, mobile = true): Promise<{
  ok: boolean;
  finalUrl: string;
  contentType: string;
  html: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": mobile
          ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
          : "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
      },
    });
    const contentType = res.headers.get("content-type") ?? "";
    if (!res.ok) {
      return { ok: false, finalUrl: res.url || targetUrl, contentType, html: "" };
    }
    const html = contentType.includes("text/html") || contentType.includes("xhtml")
      ? (await res.text()).slice(0, 400_000)
      : "";
    return { ok: true, finalUrl: res.url || targetUrl, contentType, html };
  } finally {
    clearTimeout(timer);
  }
}

function buildExtractedFields(res: {
  title: string | null;
  coverImage: string | null;
  price: number | null;
  url: string | null;
}): string[] {
  const fields: string[] = [];
  if (res.title) fields.push("物品名称");
  if (res.price != null) fields.push("参考价格");
  if (res.coverImage) fields.push("封面图");
  if (res.url) fields.push("购买链接");
  return fields;
}

export async function parseProductShareInput(rawInput: string): Promise<ParsedLinkResult> {
  const input = rawInput.trim();
  const url = extractUrlFromText(input);
  const platform = detectPlatform(input);
  const textTitleHint = extractTitleHintFromShareText(input, url);
  const { price: textPriceHint, priceMax: textPriceMaxHint } = extractPricesFromText(input);

  // 情况 1：纯分享文案（无 URL）
  if (!url) {
    const suggestedCategory = suggestCategoryFromTitle(textTitleHint);
    const extractedFields = buildExtractedFields({
      title: textTitleHint,
      coverImage: null,
      price: textPriceHint,
      url: null,
    });
    return {
      url: null,
      finalUrl: null,
      platform,
      title: textTitleHint,
      coverImage: null,
      images: [],
      price: textPriceHint,
      priceMax: textPriceMaxHint,
      suggestedCategory,
      description: null,
      fetchedLive: false,
      extractedFields,
      notice: textTitleHint
        ? `已从${platform === "其他" ? "分享文案" : platform + "文案"}提取${extractedFields.join("、")}；可补充链接或直接粘贴截图作为封面。`
        : "未识别到商品链接或有效名称，请直接手动输入物品名称。",
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    const suggestedCategory = suggestCategoryFromTitle(textTitleHint);
    const extractedFields = buildExtractedFields({
      title: textTitleHint,
      coverImage: null,
      price: textPriceHint,
      url: null,
    });
    return {
      url: null,
      finalUrl: null,
      platform,
      title: textTitleHint,
      coverImage: null,
      images: [],
      price: textPriceHint,
      priceMax: textPriceMaxHint,
      suggestedCategory,
      description: null,
      fetchedLive: false,
      extractedFields,
      notice: "链接格式不完整，已尽量提取文案信息，请检查后手动补全。",
    };
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol) || isPrivateOrLocalHostname(parsedUrl.hostname)) {
    return {
      url: null,
      finalUrl: null,
      platform,
      title: textTitleHint,
      coverImage: null,
      images: [],
      price: textPriceHint,
      priceMax: textPriceMaxHint,
      suggestedCategory: suggestCategoryFromTitle(textTitleHint),
      description: null,
      fetchedLive: false,
      extractedFields: buildExtractedFields({
        title: textTitleHint,
        coverImage: null,
        price: textPriceHint,
        url: null,
      }),
      notice: "链接地址受限，已跳过远程访问，请手动填写物品信息。",
    };
  }

  let liveTitle: string | null = null;
  let liveImages: string[] = [];
  let livePrice: number | null = null;
  let liveDesc: string | null = null;
  let finalUrlStr = parsedUrl.toString();

  try {
    let fetchRes = await fetchHtmlOnce(parsedUrl.toString(), true);
    if (fetchRes.finalUrl) finalUrlStr = fetchRes.finalUrl;

    if (fetchRes.ok && fetchRes.html) {
      let currentUrl = new URL(finalUrlStr);
      const resolvedPlatform = detectPlatform(`${platform} ${finalUrlStr}`);
      let spec = extractPlatformSpecificData(fetchRes.html, currentUrl, resolvedPlatform);

      // 若是短链 JS/meta 中转页，自动再跟进 1 跳（先检查 SSRF）
      if (spec.redirectUrl && !spec.title && spec.images.length === 0) {
        try {
          const hopUrl = new URL(spec.redirectUrl);
          if (
            ["http:", "https:"].includes(hopUrl.protocol) &&
            !isPrivateOrLocalHostname(hopUrl.hostname)
          ) {
            const hopRes = await fetchHtmlOnce(hopUrl.toString(), true);
            if (hopRes.ok && hopRes.html) {
              fetchRes = hopRes;
              finalUrlStr = hopRes.finalUrl || hopUrl.toString();
              currentUrl = new URL(finalUrlStr);
              spec = extractPlatformSpecificData(fetchRes.html, currentUrl, resolvedPlatform);
            }
          }
        } catch {
          // ignore hop failure
        }
      }

      const jsonLd = extractJsonLdProduct(fetchRes.html, currentUrl);
      const ogTitle =
        extractMetaTag(fetchRes.html, "og:title") ??
        extractMetaTag(fetchRes.html, "twitter:title");
      const htmlTitleRaw = fetchRes.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      const htmlTitle = htmlTitleRaw ? cleanTitleCandidate(decodeHtmlEntities(htmlTitleRaw)) : null;

      const titleCandidates = [spec.title, jsonLd.title, ogTitle ? cleanTitleCandidate(ogTitle) : null, htmlTitle];
      for (const cand of titleCandidates) {
        if (cand && !isGarbageTitle(cand)) {
          liveTitle = cand.slice(0, 110);
          break;
        }
      }

      const ogImg = normalizeImageUrl(
        extractMetaTag(fetchRes.html, "og:image") ?? extractMetaTag(fetchRes.html, "twitter:image"),
        currentUrl
      );
      const mergedImgs = [...spec.images, ...jsonLd.images, ...(ogImg ? [ogImg] : [])];
      liveImages = [...new Set(mergedImgs)].slice(0, 4);

      const metaPriceRaw =
        extractMetaTag(fetchRes.html, "product:price:amount") ??
        extractMetaTag(fetchRes.html, "og:price:amount");
      const metaPrice = metaPriceRaw ? Number(metaPriceRaw) : null;
      livePrice =
        spec.price ??
        jsonLd.price ??
        (metaPrice && Number.isFinite(metaPrice) && metaPrice > 0 ? metaPrice : null);

      liveDesc =
        jsonLd.description ??
        extractMetaTag(fetchRes.html, "og:description") ??
        extractMetaTag(fetchRes.html, "description");
    }
  } catch {
    // 远程抓取受限或超时时静默降级到文案提取结果，绝不阻断添加心愿
  }

  // 合并策略：如果分享文案里已经带了清晰商品名且远程没抓到，使用文案商品名；优先保留更完整的信息
  const resolvedTitle = liveTitle || textTitleHint || null;
  const resolvedPrice = livePrice ?? textPriceHint ?? null;
  const resolvedPriceMax = livePrice != null ? null : textPriceMaxHint;
  const resolvedPlatform = detectPlatform(`${platform} ${finalUrlStr}`);
  const coverImage = liveImages[0] ?? null;
  const suggestedCategory = suggestCategoryFromTitle(resolvedTitle);

  const extractedFields = buildExtractedFields({
    title: resolvedTitle,
    coverImage,
    price: resolvedPrice,
    url: parsedUrl.toString(),
  });

  const fetchedLive = Boolean(liveTitle || liveImages.length > 0 || livePrice != null);

  let notice: string;
  if (fetchedLive && coverImage) {
    notice = `已自动识别${resolvedPlatform}商品（${extractedFields.join("、")}），确认无误后可直接保存。`;
  } else if (resolvedTitle) {
    notice = `已提取${resolvedPlatform}的${extractedFields.join("、")}；目标平台限制了图片抓取，你可以直接粘贴截图或手动传封面图。`;
  } else {
    notice = `${resolvedPlatform}开启了登录或防爬验证，已保留商品链接，请手动补充物品名称（支持直接粘贴截图当封面）。`;
  }

  return {
    url: parsedUrl.toString(),
    finalUrl: finalUrlStr,
    platform: resolvedPlatform,
    title: resolvedTitle,
    coverImage,
    images: liveImages,
    price: resolvedPrice,
    priceMax: resolvedPriceMax,
    suggestedCategory,
    description: liveDesc,
    fetchedLive,
    extractedFields,
    notice,
  };
}
