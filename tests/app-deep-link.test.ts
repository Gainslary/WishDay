import assert from "node:assert/strict";
import test from "node:test";
import { buildAppDeepLinkPlan, openProductLink, productAnchorProps } from "../src/lib/app-deep-link";
import { normalizeCanonicalProductUrl as normalize } from "../src/lib/product-share";
import { parseProductShareInput } from "../src/lib/link-parser";
import { wishLinkSchema } from "../src/lib/validators";

const android = "Android Chrome/135.0 Mobile Safari/537.36";
const ios = "iPhone Mobile Safari/605";
const taobao = "https://item.taobao.com/item.htm?id=123456&skuId=8765";
const link = { url: "https://e.tb.cn/demo", canonicalUrl: taobao, shareText: " ￥abcdef123￥ " };

test("按实际域名清洗五个平台的商品页，保留淘宝 SKU", () => {
  assert.equal(normalize("http://h5.m.taobao.com/awp/core/detail.htm?bxsign=a&id=123456&skuId=8765&ut_sk=b&wxsign=c&suid=d&spm=e"), taobao);
  assert.equal(normalize("https://detail.tmall.hk/item.htm?id=1234&skuId=x"), "https://detail.tmall.hk/item.htm?id=1234");
  for (const path of ["item.jd.com/123456.html", "item.m.jd.com/product/123456.html", "npcitem.jd.hk/?skuId=123456"]) {
    assert.equal(normalize("https://" + path), "https://item.jd.com/123456.html");
  }
  assert.equal(normalize("https://m.pinduoduo.com/goods.html?goods_id=876&ref=9"), "https://mobile.yangkeduo.com/goods.html?goods_id=876");
  assert.equal(normalize("https://www.xiaohongshu.com/discovery/item/abcD_123-?foo=x"), "https://www.xiaohongshu.com/explore/abcD_123-");
  assert.equal(normalize("https://www.xiaohongshu.com/goods-detail/abcd1234?ref=a"), "https://www.xiaohongshu.com/goods-detail/abcd1234");
  assert.equal(normalize("https://haohuo.jinritemai.com/views/product/detail?id=123&ref=9"), "https://haohuo.jinritemai.com/views/product/item2?id=123");
});

test("短链、仿冒域名、无效 ID 无法触发 App", () => {
  for (const path of ["e.tb.cn/demo", "v.douyin.com/a", "xhslink.com/a", "3.cn/demo",
    "item.taobao.com/item.htm?id=123", "item.taobao.com/item.htm?id=1234x",
    "item.jd.com.evil.test/123456.html", "evilxiaohongshu.com/explore/12345678"]) {
    const url = "https://" + path;
    assert.equal(normalize(url, "淘宝"), null);
    assert.equal(buildAppDeepLinkPlan({ url, platform: "淘宝" }, ios).appUrl, null);
  }
});

test("桌面端保留网页，微信只提供复制内容", () => {
  const desktop = buildAppDeepLinkPlan(link, "Macintosh Chrome/135");
  assert.equal(desktop.appUrl, null);
  assert.equal(desktop.webUrl, taobao);
  assert.equal(productAnchorProps(link, () => {}).href, taobao);
  const wechat = buildAppDeepLinkPlan(link, android + " MicroMessenger/8");
  assert.equal(wechat.isWeChat, true);
  assert.equal(wechat.isAndroidChrome, false);
  assert.equal(wechat.appUrl, null);
  assert.equal(wechat.hasShareText, true);
  assert.equal(wechat.copyText, "￥abcdef123￥");
  assert.equal(buildAppDeepLinkPlan({ ...link, shareText: " " }, ios).copyText, taobao);
});

test("仅 Android Chrome 生成淘宝 Intent 和编码后的网页兜底", () => {
  assert.equal(buildAppDeepLinkPlan(link, android).appUrl,
    "intent://item.taobao.com/item.htm?id=123456&skuId=8765#Intent;scheme=taobao;package=com.taobao.taobao;S.browser_fallback_url=" + encodeURIComponent(taobao) + ";end");
  for (const ua of [ios, "Harmony", ...[" QQ/8", " EdgA/123", " OPR/8"].map(s => android + s)]) {
    assert.equal(buildAppDeepLinkPlan(link, ua).appUrl, "taobao://item.taobao.com/item.htm?id=123456&skuId=8765");
  }
});

test("移动端按商品生成协议，小红书网页保留访问令牌", () => {
  const app = (url: string) => buildAppDeepLinkPlan({ url }, ios).appUrl;
  assert.equal(app("https://item.m.jd.com/product/123456.html"), "openapp.jdmobile://virtual?params=" +
    encodeURIComponent(JSON.stringify({ category: "jump", des: "productDetail", skuId: "123456", sourceType: "M_sourceFrom" })));
  assert.equal(app("https://mobile.yangkeduo.com/goods.html?goods_id=123"), "pinduoduo://com.xunmeng.pinduoduo/goods.html?goods_id=123");
  const target = "https://haohuo.jinritemai.com/views/product/item2?id=98765";
  assert.equal(app(target + "&ref=abc"), "snssdk1128://webview?url=" + encodeURIComponent(target));
  const url = "https://www.xiaohongshu.com/discovery/item/abc12345?xsec_token=ABC";
  const plan = buildAppDeepLinkPlan({ url, canonicalUrl: normalize(url)! }, ios);
  assert.equal(plan.webUrl, url);
  assert.equal(plan.appUrl, "xhsdiscover://item/abc12345");
  assert.equal(app("https://www.xiaohongshu.com/goods-detail/abc12345"), null);
});

test("拒绝危险协议及带凭据的原始链接或规范链接", () => {
  for (const url of ["javascript:alert(1)", "data:text/plain,test", "file:///tmp/item", "https://user:pass@item.taobao.com/item.htm?id=1234"]) {
    assert.equal(normalize(url), null);
    for (const candidate of [{ ...link, url }, { ...link, canonicalUrl: url }]) {
      const plan = buildAppDeepLinkPlan(candidate, android);
      assert.equal(plan.webUrl, null);
      assert.equal(plan.appUrl, null);
      assert.equal(productAnchorProps(candidate, () => {}).href, undefined);
    }
    assert.equal(wishLinkSchema.safeParse({ ...link, platform: "淘宝", canonicalUrl: url }).success, false);
  }
});

test("旧 JSON 仍可保存，空规范链接归一，分享文案限制长度", () => {
  const legacy = { platform: "淘宝", url: link.url };
  assert.deepEqual(wishLinkSchema.parse(legacy), legacy);
  assert.equal(wishLinkSchema.parse({ ...legacy, canonicalUrl: " " }).canonicalUrl, undefined);
  assert.equal(wishLinkSchema.parse({ ...legacy, ...link }).shareText, "￥abcdef123￥");
  assert.equal(wishLinkSchema.safeParse({ ...legacy, shareText: "字".repeat(1001) }).success, false);
  assert.equal(wishLinkSchema.safeParse({ ...legacy, canonicalUrl: taobao + "1".repeat(2000) }).success, false);
});

test("短链解析后保留原地址并提取最终商品页", async () => {
  const result = await parseProductShareInput(link.url, undefined, async () => ({
    url: new URL(taobao + "&spm=abc"), body: Buffer.from(""), contentType: "text/html",
  }));
  assert.equal(result.url, link.url);
  assert.equal(result.canonicalUrl, taobao);
});

test("模拟浏览器切后台时取消回退，停留前台时回退，微信复制失败打开网页", async t => {
  const location = { href: "" };
  let timeout: (() => void) | undefined;
  const browser = Object.assign(new EventTarget(), {
    location,
    setTimeout(callback: () => void, delay: number) {
      assert.equal(delay, 1200);
      timeout = callback;
      return 1;
    },
    clearTimeout() { timeout = undefined; },
  });
  const page = Object.assign(new EventTarget(), { hidden: false });
  const nav = { userAgent: ios, clipboard: { async writeText(text: string) {
    assert.equal(text, "￥abcdef123￥");
  } } };
  for (const [key, value] of Object.entries({ window: browser, document: page, navigator: nav })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  await openProductLink(link);
  assert.match(location.href, /^taobao:/);
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(timeout, undefined);
  page.hidden = false;
  await openProductLink(link);
  browser.dispatchEvent(new Event("pagehide"));
  assert.equal(timeout, undefined);
  await openProductLink(link);
  const runTimer = () => timeout?.();
  runTimer();
  assert.equal(location.href, taobao);
  nav.userAgent = android + " MicroMessenger";
  location.href = "";
  const messages: string[] = [];
  const options = { onNotify: (msg: string) => messages.push(msg) };
  await openProductLink(link, options);
  assert.equal(location.href, "");
  assert.match(messages[0], /已复制淘宝口令/);
  nav.clipboard.writeText = async () => { throw new Error("denied"); };
  await openProductLink(link, options);
  assert.match(messages[1], /右上角/);
  assert.equal(location.href, taobao);
});

test("B站、点评、抖音唤起，微信复制与高德 H5 兜底", () => {
  for (const [url, app] of [
    ["https://www.bilibili.com/video/BV1xx411c7mD", "bilibili://video/BV1xx411c7mD"],
    ["https://www.bilibili.com/video/av123", "bilibili://video/123"],
    ["https://m.dianping.com/shop/Ab123", "dianping://shopinfo?id=Ab123"],
    ["https://www.douyin.com/video/123", "snssdk1128://webview?url=" + encodeURIComponent("https://www.douyin.com/video/123")],
    ["https://surl.amap.com/abc", null],
  ] as const) {
    assert.equal(buildAppDeepLinkPlan({ url }, ios).appUrl, app);
    const wechat = buildAppDeepLinkPlan({ url }, ios + " MicroMessenger");
    assert.equal(wechat.appUrl, null);
    assert.equal(wechat.copyText, url);
  }
});
