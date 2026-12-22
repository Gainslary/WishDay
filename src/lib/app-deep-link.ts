import { normalizeCanonicalProductUrl, parseProductHttpUrl, platformFromHostname } from "./product-share";

type ProductLink = { platform?: string; url: string; canonicalUrl?: string; shareText?: string };
type Notify = (msg: string, tone?: "success" | "error") => void;

// 仅接收规范化函数生成的商品页，避免把用户提供的地址拼入自定义协议。
function appTarget(target: string, webUrl: string, androidChrome: boolean) {
  const { hostname, pathname, searchParams } = new URL(target);
  switch (platformFromHostname(hostname)) {
    case "淘宝": {
      const item = `item.taobao.com/item.htm?${searchParams}`;
      return androidChrome
        ? `intent://${item}#Intent;scheme=taobao;package=com.taobao.taobao;S.browser_fallback_url=${encodeURIComponent(webUrl)};end`
        : `taobao://${item}`;
    }
    case "京东": {
      const skuId = pathname.slice(1, -5);
      const params = { category: "jump", des: "productDetail", skuId, sourceType: "M_sourceFrom" };
      return `openapp.jdmobile://virtual?params=${encodeURIComponent(JSON.stringify(params))}`;
    }
    case "拼多多":
      return `pinduoduo://com.xunmeng.pinduoduo/goods.html?${searchParams}`;
    case "小红书":
      return pathname.startsWith("/explore/") ? `xhsdiscover://item/${pathname.slice(9)}` : null;
    case "B站":
      return "bilibili://video/" + pathname.slice("/video/".length).replace(/^av/, "");
    case "大众点评":
      return "dianping://shopinfo?id=" + pathname.slice("/shop/".length);
    case "抖音":
    case "抖音商城":
      return `snssdk1128://webview?url=${encodeURIComponent(target)}`;
    default:
      return null;
  }
}

export function buildAppDeepLinkPlan(link: ProductLink, ua: string) {
  const isMobile = /iPhone|iPad|iPod|Android|Mobile|Harmony/i.test(ua);
  const isWeChat = /MicroMessenger/i.test(ua);
  const isAndroidChrome = /Android/i.test(ua) && /Chrome\//i.test(ua) && !/MicroMessenger|QQ\/|EdgA|OPR/i.test(ua);
  const share = link.shareText?.trim();
  const flags = { isMobile, isWeChat, isAndroidChrome, hasShareText: Boolean(share) };
  const original = parseProductHttpUrl(link.url);
  const canonical = link.canonicalUrl?.trim();
  if (!original || (canonical && !parseProductHttpUrl(canonical))) {
    return { ...flags, webUrl: null, appUrl: null, copyText: "" };
  }
  const preferred = canonical || link.url.trim();
  const keepToken = platformFromHostname(original.hostname) === "小红书" && original.searchParams.has("xsec_token");
  const webUrl = keepToken ? link.url.trim() : preferred;
  const target = isMobile && !isWeChat
    ? normalizeCanonicalProductUrl(canonical) ?? normalizeCanonicalProductUrl(link.url)
    : null;
  return { ...flags, webUrl, appUrl: target && appTarget(target, webUrl, isAndroidChrome), copyText: share || preferred };
}

export async function copyProductLinkText(link: ProductLink, onNotify?: Notify) {
  const plan = buildAppDeepLinkPlan(link, navigator.userAgent);
  if (!plan.webUrl) {
    onNotify?.("链接无效", "error");
    return false;
  }
  try {
    await navigator.clipboard.writeText(plan.copyText);
  } catch {
    if (!plan.isWeChat) onNotify?.("复制失败，请手动复制", "error");
    else onNotify?.("复制失败，请点击右上角在浏览器中打开", "error");
    return false;
  }
  const platform = link.platform || platformFromHostname(new URL(plan.webUrl).hostname);
  onNotify?.(plan.hasShareText
    ? `已复制${platform}口令，打开 ${platform} App 即可查看`
    : "已复制链接，可粘贴到浏览器或对应 App 打开", "success");
  return true;
}

let cancelPending: (() => void) | undefined;

export async function openProductLink(link: ProductLink, { onNotify }: { onNotify?: Notify } = {}) {
  cancelPending?.();
  const { webUrl, appUrl, isWeChat } = buildAppDeepLinkPlan(link, navigator.userAgent);
  if (!webUrl) return onNotify?.("链接无效", "error");
  if (isWeChat) {
    if (!await copyProductLinkText(link, onNotify)) window.location.href = webUrl;
    return;
  }
  if (!appUrl) {
    window.open(webUrl, "_blank", "noopener,noreferrer");
    return;
  }
  if (appUrl.startsWith("intent://")) {
    window.location.href = appUrl;
    return;
  }

  function onVisibility() {
    if (document.hidden) cleanup();
  }
  function cleanup() {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", cleanup);
    cancelPending = undefined;
  }
  const timer = window.setTimeout(() => {
    cleanup();
    if (!document.hidden) window.location.href = webUrl;
  }, 1200);
  cancelPending = cleanup;
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", cleanup);
  try {
    window.location.href = appUrl;
  } catch {
    cleanup();
    window.location.href = webUrl;
  }
}

export function productAnchorProps(link: ProductLink, onNotify: Notify) {
  return {
    href: buildAppDeepLinkPlan(link, "").webUrl ?? undefined,
    onClick(event: { preventDefault(): void }) {
      const { isMobile, isWeChat, webUrl } = buildAppDeepLinkPlan(link, navigator.userAgent);
      if (webUrl && !isMobile && !isWeChat) return;
      event.preventDefault();
      void openProductLink(link, { onNotify });
    },
  };
}
