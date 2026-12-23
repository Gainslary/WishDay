import { getDefaultCategoryForKind, type WishKind } from "./constants";

// 浏览器与服务端使用同一套规则。优先看实际域名，避免从推广语或 URL 参数误认平台。
const domains: Record<string, string[]> = {
  淘宝: ["taobao.com", "taobao.cn", "tb.cn", "tmall.com", "tmall.hk"],
  拼多多: ["yangkeduo.com", "pinduoduo.com", "pinduoduo.cn", "pdd.cn"],
  京东: ["jd.com", "jd.hk", "3.cn", "jingxi.com"],
  抖音商城: ["jinritemai.com", "douyinec.com", "douyinmall.com"],
  抖音: ["douyin.com", "iesdouyin.com"],
  B站: ["bilibili.com", "b23.tv", "bili2233.cn"],
  下厨房: ["xiachufang.com"],
  大众点评: ["dianping.com", "dpurl.cn"],
  美团: ["meituan.com"],
  高德地图: ["amap.com"],
  小红书: ["xiaohongshu.com", "xhslink.com", "rednote.com"],
  官方店: ["apple.com", "mi.com", "xiaomiyoupin.com", "dewu.com", "poizon.com"],
};

export function platformFromHostname(hostname: string): string {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  for (const [platform, suffixes] of Object.entries(domains)) {
    if (suffixes.some((d) => host === d || host.endsWith("." + d))) return platform;
  }
  if (/(^|\.)amazon\.(com|cn|co\.jp|co\.uk|com\.au|com\.br|ca|fr|de|it|es|nl|in)$/.test(host)) return "Amazon";
  return "其他";
}

const urlPattern = /https?:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#][A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]*)?/gi;
const tokenPattern = /[￥¥₴$€《₤¢₽](?:[A-Z]{2}\d{3,6}\s+)?(?=[a-z0-9]*[a-z])[a-z0-9]{6,24}[￥¥₴$€》《₤¢₽]/i;

function normalize(text: string) {
  return text.replace(/[\u200b-\u200d\ufeff]/g, "").replace(/(https?)：\/\//gi, "$1://").replace(/&amp;/gi, "&");
}

function parseLink(raw: string) {
  const explicit = /^https?:\/\//i.test(raw);
  let link = raw.replace(/[.,;!')\]]+$/, "");
  // 已有查询串时，末尾问号可能是脱敏价格的一部分。
  if (link.endsWith("?") && link.indexOf("?") === link.length - 1) link = link.slice(0, -1);
  const url = (explicit ? "" : "https://") + link;
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) return null;
    const platform = platformFromHostname(parsed.hostname);
    return explicit || platform !== "其他" ? { url, platform } : null;
  } catch {
    return null;
  }
}

export function extractUrlFromText(rawText: string): string | null {
  let fallback: string | null = null;
  for (const match of normalize(rawText).matchAll(urlPattern)) {
    const link = parseLink(match[0]);
    if (!link) continue;
    if (link.platform !== "其他") return link.url;
    fallback ??= link.url;
  }
  return fallback;
}

export function detectPlatform(urlOrText: string): string {
  const url = extractUrlFromText(urlOrText);
  if (url) {
    const parsed = new URL(url);
    const platform = platformFromHostname(parsed.hostname);
    if (platform === "抖音" && (/【抖音商城】|打开抖音商城/.test(urlOrText) || parsed.searchParams.has("goods_detail"))) return "抖音商城";
    return platform;
  }
  if (/淘宝|天猫/.test(urlOrText) || tokenPattern.test(urlOrText)) return "淘宝";
  if (/京东/.test(urlOrText)) return "京东";
  if (/拼多多/.test(urlOrText)) return "拼多多";
  if (/抖音商城/.test(urlOrText)) return "抖音商城";
  if (/哔哩哔哩|B站/i.test(urlOrText)) return "B站";
  for (const name of ["下厨房", "大众点评", "美团", "高德地图", "抖音"]) {
    if (urlOrText.includes(name)) return name;
  }
  if (/小红书/.test(urlOrText)) return "小红书";
  return "其他";
}

function withoutLinksAndTokens(text: string): string {
  return normalize(text)
    .replace(urlPattern, (raw) => parseLink(raw) ? " " : raw)
    .replace(new RegExp(tokenPattern.source, "gi"), " ")
    .replace(/\b(?:HU|CZ|MF|CA|ZH|TK|AC|AA|BB)\d{3,6}\b/gi, " ")
    .replace(/(?:😆|😄|📷)\s*[a-zA-Z0-9_-]{6,60}\s*(?:😆|😄|📷)/g, " ");
}

export function cleanTitleCandidate(raw: string): string {
  const title = raw
    .replace(/\s+/g, " ")
    .replace(/\s*[-–—|_]\s*(?:哔哩哔哩(?:_bilibili)?|bilibili|(?:做法_)?下厨房|大众点评(?:网)?|美团(?:网)?|高德地图)$/i, "")
    .replace(/[【〖]图片\s*价格\s*品牌\s*(?:评论|报价)[】〗]\s*[-–—]?\s*京东(?:商城)?$/i, "")
    .replace(/(?:\s+[-–—]\s+[^|]{1,40})?\s*\|\s*小红书\s*[-–—].*$/, "")
    .replace(/\s*[-–—|_]\s*(淘宝网?|tmall\.com天猫|天猫|京东商城|京东|拼多多|抖音(?:商城)?|小红书|Amazon(?:\.[a-z.]+)?)$/i, "")
    .replace(/^[\s\-–—:：|,，。、!！?？·•]+|[\s\-–—:：|,，。、!！?？·•]+$/g, "")
    .trim();
  const shorter = title.replace(/[\s\-–—|_·]*(?:官方)?(?:海外)?(?:旗舰店|自营店|专卖店|专营店)$/, "");
  return isGarbageTitle(shorter) ? title : shorter;
}

export function isGarbageTitle(title: string | null | undefined): boolean {
  const t = title?.trim();
  return !t || t.length < 2 || !/[a-z\u3400-\u9fff]/i.test(t) ||
    /^(?:哔哩哔哩|bilibili|B站|下厨房|大众点评网?|美团网?|高德地图|快来看吧|视频详情|菜谱详情)$/i.test(t) ||
    /^(?:淘宝网?|天猫|京东(?:商城|自营)?|拼多多(?:商城)?|抖音(?:商城)?|小红书|官方|自营|旗舰店|得物|又好又便宜|商品详情|商品分享|分享商品|分享视频|推荐给你|分享给你|好物推荐|注册|验证|出错了|页面不存在|error|forbidden|access denied|just a moment.*)$/i.test(t) ||
    /(?:https?:\/\/|登录|安全验证|滑块验证|人机验证|访问受限|页面不见了|验证中心|验证码|请稍候|页面加载中|淘！我喜欢|你的生活兴趣社区|京东\(JD\.COM\)|新电商开创者|记录美好生活|复制打开|快来看看吧|发布了一篇小红书|的作品$|App\s*下载|下载\s*App)/i.test(t) ||
    /^(?:满\d+减\d+|百亿补贴|大促价保|\d+天无理由(?:退货)?|退货宝|假一赔四|正品险|包邮|限时特惠|聚划算|热销|领券|优惠券|拍\d+件)$/.test(t);
}

// 金额必须有提示词、货币符号或“元”，避免把商品 ID、口令和容量当成价格。
const priceLabel = /券后(?:到手)?价?|拼单价?|拼团价?|到手价?|预估到手价?|单买价?|(?:活动|促销|秒杀|折后|团购|会员|优惠|参考|商品|抖音|现|售|原|划线|日常)价|价格|仅售|只要/;
const amount = /(?:\d{1,3},\d{3}|\d{1,6})(?:\.\d{1,2})?/;
const prices = new RegExp(
  "(?:(" + priceLabel.source + ")\\s*(?:仅需|只要|仅|约)?\\s*[:：]?\\s*)?" +
  "([¥￥]|RMB)?[ \\t]*(" + amount.source + ")(?:\\s*[-~～至—]\\s*[¥￥]?\\s*(" + amount.source + "))?" +
  "(?![0-9?？*A-Za-z]|\\.\\d)[ \\t]*(元)?起?", "gi"
);

export function extractPricesFromText(text: string) {
  const source = withoutLinksAndTokens(text);
  let result: { price: number | null; priceMax: number | null } = { price: null, priceMax: null };
  let best = 0;
  for (const match of source.matchAll(prices)) {
    const [raw, label, symbol, low, high, yuan] = match;
    if (!label && !symbol && !yuan) continue;
    const before = source.slice(0, match.index).trimEnd();
    const after = source.slice((match.index ?? 0) + raw.length).trimStart();
    if (/^(原|划线|日常)/.test(label ?? "") ||
        (!label && !symbol && /[0-9?？*]$/.test(before)) ||
        /(?:满|省|减|返|补贴|领券|优惠券|直降|立减|运费|定金)[:：]?$/.test(before) ||
        /^(?:优惠券|券|红包|立减|减\d|[-~～至—]\s*[¥￥]?\s*[\d?？*])/.test(after)) continue;
    const price = Number(low.replace(",", ""));
    const max = high ? Number(high.replace(",", "")) : price;
    const score = /^(券后|到手|拼单|拼团|预估到手)/.test(label ?? "") ? 3 : label ? 2 : 1;
    if (price <= 0 || max < price || score <= best) continue;
    result = { price, priceMax: max > price ? max : null };
    best = score;
  }
  return result;
}

const specField = /(?:已选(?:规格)?|规格(?:型号)?|颜色(?:分类)?|尺码|尺寸|容量|型号|款式|色号|版本)\s*[:：]\s*/g;

export function extractSpecsFromText(text: string): string | null {
  const source = withoutLinksAndTokens(text);
  const fields = source.split(specField).slice(1);
  const specs = fields.map((field) =>
    cleanTitleCandidate(field.split(/[。！？\n；;|【】「」¥￥]|(?:到手价|券后价|拼单价|价格|点击|复制|打开)/)[0])
  ).filter((value) => value && value.length <= 60);
  const unit = /(?<![\d.])(?:[1-9]\d*|0)(?:\.\d+)?\s*(?:kg|g|ml|l|千克|克|磅|毫升|升|片|盒|粒|罐|袋|瓶|支|包)(?![a-z])/gi;
  const key = (value: string) => value.replace(/\s/g, "").toLowerCase();
  const seen = new Set(specs.flatMap(value => (value.match(unit) ?? []).map(key)));
  for (const [value] of source.matchAll(unit)) {
    if (parseFloat(value) > 0 && !seen.has(key(value))) specs.push(value);
    seen.add(key(value));
  }
  return [...new Set(specs)].join(" · ").slice(0, 240) || null;
}

export function extractTitleHintFromShareText(rawText: string, url: string | null): string | null {
  const text = withoutLinksAndTokens(url ? rawText.replace(url, " ") : rawText);
  const clean = (raw: string) => cleanTitleCandidate(raw.split(specField)[0]
    .replace(/满\d+元?减\d+元?|领?\d+元(?:优惠)?券|(?:官方)?立减\d+(?:元|%)?|\d+天无理由退货|大促价保|退货宝/g, " ")
    .replace(prices, (raw, label, symbol, _low, _high, yuan) => label || symbol || yuan ? " " : raw)
    .replace(/(?:点击链接|复制本条|复制此|复制打开|复制链接|打开(?:淘宝|京东|天猫|拼多多|抖音|小红书)|快来(?:看|拼|买)|长按复制|立即抢购|去看看|或者\s*淘宝搜索).*$/gi, "")
    .replace(/^(?:商品(?:名称|名|标题)|品名|标题)[:：]\s*/, "")
  );

  for (const match of text.matchAll(/[「“『]([^」”』\n]{2,160})[」”』]/g)) {
    const title = clean(match[1]);
    if (!isGarbageTitle(title)) return title.slice(0, 110);
  }
  const content = text
    // “xx 发布了一篇小红书笔记”中的 xx 是作者，不能据此猜商品名。
    .replace(/^.*发布了一篇小红书(?:笔记|视频)[，,：:\s]*(?:快来看看?吧[！!]?)?/gm, "")
    .replace(/(?:地址|地点|位置|人均)\s*[:：][^\n]*/g, "")
    .replace(/(?:分享自|来自)\s*(?:大众点评|高德地图|下厨房|美团).*$/gm, "")
    .replace(/【([^】]+)】\s*[-_]\s*哔哩哔哩/g, "$1")
    .replace(/^[^\n]*?复制打开抖音[，,]?\s*(?:看看)?(?:【[^】]*的作品】)?/gm, "")
    // 抖音商城在前后附带时间、短码和口令，不能把口令之后的商品名一起去掉。
    .replace(/^[\da-z@.:/\s_-]+(?=【抖音(?:商城)?】)/i, "")
    .replace(/(?:长按复制|复制此条|复制本条).*$/gim, "")
    .replace(/(?:\s+(?:[a-z\d]@[a-z]\.[a-z]+|[a-z\d]{2,4}:\/|\d{2}\/\d{2}))+\s*$/i, "")
    .replace(/【([^】]{1,180})】/g, (_match, inner) => {
      const tag = cleanTitleCandidate(inner);
      return isGarbageTitle(tag) ? " " : " " + tag + " ";
    })
    .replace(/[😆🔥✨👍🎉💖❤️🛒📦]/gu, " ");
  for (const line of content.split(/[\n。！]/)) {
    const candidate = clean(line.trim()
      .replace(/^.*?(?:发现了(?:一个|一件|这件|一款)?(?:好物|好东西|宝贝|商品)?|推荐给你|分享给你)[:：，,]?\s*/, "")
      .replace(/^(?:淘宝|天猫|京东|拼多多|抖音商城|小红书|大众点评|高德地图|美团|下厨房|B站)[:：\s]+/, "")
      .replace(/\s+#[^\n]+$/, ""));
    if (!isGarbageTitle(candidate)) return candidate.slice(0, 110);
  }
  return null;
}

export function extractLocationFromShareText(rawText: string): string | null {
  const text = withoutLinksAndTokens(rawText);
  const match = text.match(/(?:地址|地点|位置|导航至|定位)\s*[:：]\s*([^\n；;。|】]+)/)
    ?? text.match(/(?:位于|📍)\s*([^，,\n；;。|】]+)/u)
    ?? text.match(/([\u4e00-\u9fa5]{2,10}(?:市|区|县)[^，,\n；;。|】]{1,60}(?:街|路|巷|镇)\d*号?)/);
  return match?.[1].split(/(?:人均|评分|电话|营业时间|点击|打开|查看|分享自|https?)/)[0]
    .replace(/[，,、\s]+$/, "").trim().slice(0, 200) || null;
}

export function suggestKindFromContext(platform: string, title: string | null, rawText = ""): WishKind | null {
  const text = [title, withoutLinksAndTokens(rawText)].join(" ");
  if (platform === "下厨房") return "DISH";
  if (platform === "B站") return /探店|旅游|旅行|打卡|游玩/.test(text) ? "PLACE" : "DISH";
  if (["大众点评", "美团", "高德地图"].includes(platform)) return "PLACE";
  if (["小红书", "抖音"].includes(platform)) {
    if (/食谱|菜谱|做法|家常菜|教程|配料|食材|下厨/.test(text)) return "DISH";
    if (/探店|餐厅|美食店|咖啡馆|密室|展览?|景点|游玩|打卡|攻略|旅游/.test(text)) return "PLACE";
  }
  return ["淘宝", "京东", "拼多多", "抖音商城", "Amazon", "官方店"].includes(platform) ? "ITEM" : null;
}

export function isVideoLink(platform: string, source: string) {
  return platform === "B站" || platform === "抖音" ||
    (platform === "小红书" && /小红书视频|\/video\/|[?&](?:type|note_type)=video/i.test(source));
}

export function suggestCategoryFromTitle(title: string | null, kind?: WishKind | null): string | null {
  if (kind === "PLACE" || kind === "DISH") {
    const rules: [RegExp, string][] = kind === "PLACE" ? [
      [/咖啡|甜品|下午茶|烘焙/, "咖啡甜品"], [/展|音乐会|演出|演唱会/, "逛展演出"],
      [/露营|户外|徒步/, "户外露营"], [/桌游|密室|剧本杀/, "桌游密室"],
      [/电影|运动|球馆/, "电影运动"], [/短途|周边游|旅行|旅游|景点/, "周末短途"],
    ] : [
      [/快手|下饭/, "快手下饭"], [/汤|煲|炖/, "汤煲炖菜"], [/甜品|烘焙|蛋糕|饼干/, "甜品烘焙"],
      [/减脂|轻食|沙拉/, "减脂轻食"], [/火锅|烤肉/, "火锅烤肉"],
      [/饮品|调酒|咖啡|奶茶/, "饮品特调"], [/面|主食|炒饭|饺子/, "面食主食"],
    ];
    return rules.find(([pattern]) => pattern.test(title ?? ""))?.[1] ?? getDefaultCategoryForKind(kind);
  }
  if (!title) return null;
  const t = title.toLowerCase();
  if (/(相机|镜头|耳机|键盘|鼠标|音箱|手机|iphone|ipad|airpods|手表|手环|充电|显示器|电脑|switch|ps5|kindle|胶片|数码)/.test(t)) return "数码科技";
  if (/(门票|酒店|露营|帐篷|行李箱|登山|徒步|温泉|机票|旅行)/.test(t)) return "体验旅行";
  if (/(面霜|精华|水乳|口红|唇膏|香水|防晒|眼霜|面膜|洁面|洗发|护发|吹风机|剃须刀|美容仪|护肤|彩妆)/.test(t)) return "美妆护肤";
  if (/(蛋白粉|营养品|代餐|麦片|饮品|饮料|保健食品|咖啡|手冲|茶具|茶叶|零食|巧克力|蛋糕|酒|茅台|抹茶|滤杯|磨豆|保温杯|水杯)/.test(t)) return "美食咖啡";
  if (/(筋膜枪|瑜伽垫|哑铃|弹力带|壶铃|香薰|蜡烛|投影|台灯|落地灯|床品|四件套|枕头|被子|收纳|花瓶|地毯|沙发|锅|碗|盘|空气炸锅|吸尘器|加湿器|除湿)/.test(t)) return "家居生活";
  if (/(围巾|大衣|毛衣|外套|裙|裤|鞋|靴|袜|背包|箱包|包包|手提包|挎包|钱包|睡衣|家居服|羊绒|羽绒|衬衫|t恤|卫衣|帽子|项链|耳环|戒指|腕表)/.test(t)) return "服饰鞋包";
  if (/(书|小说|手账|钢笔|墨水|文具|画册|黑胶|唱片|拼图|乐高|积木)/.test(t)) return "书籍文创";
  return null;
}

export type ProductBlockReason = "LOGIN_REQUIRED" | "VERIFICATION" | "NOT_FOUND" | "NETWORK_ERROR" | "NO_IMAGE";

export function describeBlockReason(reason: ProductBlockReason, platform: string) {
  const site = platform === "其他" ? "商品" : platform;
  const reasons = {
    LOGIN_REQUIRED: site + "页面需要登录验证",
    VERIFICATION: site + "页面需要安全验证",
    NOT_FOUND: "商品已下架或链接已失效",
    NETWORK_ERROR: "暂时无法访问商品页",
    NO_IMAGE: "未能获取商品主图",
  };
  return reasons[reason];
}

export function parseProductHttpUrl(raw?: string | null): URL | null {
  const value = raw?.trim();
  if (!value || !/^https?:\/\/[^/\\\s]/i.test(value) || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.username || url.password ? null : url;
}

// 平台标签可以手改，商品 ID 与目标域名必须从实际地址识别。
export function normalizeCanonicalProductUrl(rawUrl: string | null | undefined, _platform?: string): string | null {
  void _platform;
  const url = parseProductHttpUrl(rawUrl);
  if (!url) return null;
  const { hostname: host, pathname: path, searchParams: query } = url;
  const id = query.get("id") ?? "";
  const sku = query.get("skuId") ?? "";
  const platform = platformFromHostname(host);
  if (platform === "B站") {
    const video = path.match(/\/(BV[0-9A-Za-z]{8,16}|av\d+)\/?$/)?.[1];
    if (video) return "https://www.bilibili.com/video/" + video;
  }
  if (platform === "下厨房") {
    const recipe = path.match(/^\/recipe\/(\d+)\/?$/)?.[1];
    if (recipe) return "https://www.xiachufang.com/recipe/" + recipe + "/";
  }
  if (platform === "大众点评") {
    const shop = path.match(/^\/shop\/([A-Za-z0-9]+)\/?$/)?.[1] ??
      (/\/shopinfo\/?$/i.test(path) && /^[A-Za-z0-9]+$/.test(id) ? id : null);
    if (shop) return "https://m.dianping.com/shop/" + shop;
  }
  if (platform === "抖音") {
    const video = path.match(/^\/(?:share\/)?video\/(\d+)\/?$/)?.[1];
    if (video) return "https://www.douyin.com/video/" + video;
  }
  if (["item.taobao.com", "detail.tmall.com", "detail.tmall.hk", "h5.m.taobao.com", "item.m.taobao.com"].includes(host)
    && /^\/(?:awp\/core\/)?(?:item|detail)\.html?\/?$/i.test(path) && /^\d{4,24}$/.test(id)) {
    const target = host.endsWith(".taobao.com") ? "item.taobao.com" : host;
    return `https://${target}/item.htm?id=${id}` + (/^\d+$/.test(sku) ? `&skuId=${sku}` : "");
  }
  if (["item.jd.com", "item.m.jd.com", "npcitem.jd.hk", "item.jd.hk"].includes(host)) {
    const product = path.match(/^\/(?:product\/)?(\d+)\.html\/?$/)?.[1] ?? sku;
    if (/^\d+$/.test(product)) return `https://item.jd.com/${product}.html`;
  }
  if (/(^|\.)(yangkeduo|pinduoduo)\.com$/.test(host)) {
    const goods = query.get("goods_id") ?? "";
    if (/^\d+$/.test(goods)) return `https://mobile.yangkeduo.com/goods.html?goods_id=${goods}`;
  }
  if (/(^|\.)xiaohongshu\.com$/.test(host)) {
    const match = path.match(/^\/(explore|discovery\/item|goods-detail)\/([A-Za-z0-9_-]{8,64})\/?$/);
    if (match) return `https://www.xiaohongshu.com/${match[1] === "goods-detail" ? "goods-detail" : "explore"}/${match[2]}`;
    if (/^\/login\/?$/i.test(path)) {
      const redirect = parseProductHttpUrl(query.get("redirectPath"));
      if (redirect && /(^|\.)xiaohongshu\.com$/.test(redirect.hostname)) {
        const inner = redirect.pathname.match(/^\/(explore|discovery\/item|goods-detail)\/([A-Za-z0-9_-]{8,64})\/?$/);
        if (inner) return `https://www.xiaohongshu.com/${inner[1] === "goods-detail" ? "goods-detail" : "explore"}/${inner[2]}`;
      }
    }
  }
  if (host === "haohuo.jinritemai.com" && /^\/views\/product\/(item\d*|detail)\/?$/.test(path) && /^\d+$/.test(id)) {
    return `https://haohuo.jinritemai.com/views/product/item2?id=${id}`;
  }
  return null;
}
