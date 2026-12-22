import assert from "node:assert/strict";
import test from "node:test";
import { parseProductShareInput } from "../src/lib/link-parser";
import { getProductHints, savedLinkTitle } from "../src/lib/product-hints";

const short = "https://v.douyin.com/DemoShop123/";
const title = "袜子男款秋冬季新疆棉中筒青少年初高中学生春秋运动纯色黑白长袜";
const share = "9.97 Uyt:/ C@u.SY 08/02 【抖音商城】" + short + " " + title +
  " 长按复制此条消息，打开抖音商城搜索，查看商品详情！:5pm";
const image = "https://p3-item.ecombdimg.com/product.png";
const card = new URL("https://haohuo.jinritemai.com/views/product/item2");
card.searchParams.set("goods_detail", JSON.stringify({
  title, sales: 45001, min_price: 2980, max_price: 2980, img: { url_list: [image] },
}));

test("抖音裸短链和整段文案均能从跳转卡片识别商品，保存原链接", async () => {
  for (const input of [short, share]) {
    const result = await parseProductShareInput(input, undefined, async (url, kind, signal, stop) => {
      assert.equal(url.href, short);
      assert.ok(stop?.(card));
      return { url: card, contentType: "", body: Buffer.alloc(0) };
    });
    assert.equal(result.platform, "抖音商城");
    assert.equal(result.url, short);
    assert.equal(result.title, title);
    assert.equal(result.price, 29.8);
    assert.equal(result.priceMax, null);
    assert.equal(result.suggestedCategory, "服饰鞋包");
    assert.equal(result.coverImage, image);
  }
});

test("离线保留文案，不把抖音口令当金额，淘口令没有链接时仍能读取标题", async () => {
  const result = await parseProductShareInput(share, undefined, async () => { throw new Error("offline"); });
  assert.equal(result.title, title);
  assert.equal(result.price, null);
  assert.equal(result.fetchedLive, false);
  const taobao = getProductHints("【淘宝】￥CZ0001 Abc123￥「小白鞋」到手价￥129");
  assert.equal(taobao.title, "小白鞋");
  assert.equal(taobao.price, 129);
  assert.equal(taobao.url, null);
});

test("登录页或失效页丢弃站点配图，允许直接先存链接", async () => {
  for (const [link, heading] of [
    ["https://www.xiaohongshu.com/explore/demo", "小红书 - 你访问的页面不见了"],
    ["https://detail.tmall.com/item.htm?id=123456", "请登录淘宝"],
  ]) {
    const result = await parseProductShareInput(link, undefined, async url => ({
      url, contentType: "text/html",
      body: Buffer.from('<title>' + heading + '</title><meta property="og:image" content="' + image + '">'),
    }));
    assert.equal(result.title, null);
    assert.equal(result.coverImage, null);
    assert.equal(result.url, link);
    assert.ok(savedLinkTitle(result.platform, link).includes("链接"));
  }
});

test("京东宣传语和移动端引导不覆盖商品，保留用户到手价和选择的规格", async () => {
  const result = await parseProductShareInput("【京东】https://item.jd.com/123456.html 已选：白色 到手价￥129", undefined, async url => ({
    url, contentType: "text/html",
    body: Buffer.from(`<title>无线耳机【图片 价格 品牌 报价】-京东</title>
      <meta property="og:title" content="又好又便宜">
      <meta property="og:price" content="169"><meta property="og:image" content="${image}">
      <script>location.href="https://item.m.jd.com/product/123456.html"</script>`),
  }));
  assert.equal(result.title, "无线耳机");
  assert.equal(result.price, 129);
  assert.equal(result.specs, "白色");
  assert.equal(result.finalUrl, result.url);
});

test("拼多多文案在页面无商品数据时保留拼单价，网址参数中的 ID 不能当作价格", async () => {
  const link = "https://mobile.yangkeduo.com/goods.html?goods_id=9031229088";
  const result = await parseProductShareInput("【拼多多】便携手冲壶，拼单价只要9.9元 " + link, undefined, async url => ({
    url, contentType: "text/html", body: Buffer.from("<title>拼多多</title>"),
  }));
  assert.equal(result.title, "便携手冲壶");
  assert.equal(result.price, 9.9);
  assert.equal(getProductHints(link).price, null);
  assert.equal(savedLinkTitle(result.platform, link), "拼多多链接 #9031229088");
});

test("淘宝中间页跳转后遭遇登录墙或超时，保留商品参数和原始短链", async () => {
  const input = "https://e.tb.cn/h.demo";
  for (const timeout of [false, true]) {
    const next = new URL("https://item.taobao.com/item.htm?id=123&price=301.9");
    next.searchParams.set("xTitle", "蛋白粉500g 官方旗舰店");
    if (timeout) next.searchParams.set("xImage", image);
    const calls: string[] = [];
    const result = await parseProductShareInput(input, undefined, async url => {
      calls.push(url.href);
      if (url.href === input) return { url, contentType: "text/html", body: Buffer.from("<script>var url='" + next.href + "';</script>") };
      if (timeout) throw new Error("timeout");
      return { url, contentType: "text/html", body: Buffer.from('<script>location.href="/_____tmd_____/login_jump"</script><meta property="og:image" content="/logo.png">') };
    });
    assert.deepEqual(calls, [input, next.href]);
    assert.equal(result.url, input);
    assert.equal(result.finalUrl, next.href);
    assert.equal(result.title, "蛋白粉500g");
    assert.equal(result.specs, "500g");
    assert.equal(result.price, 301.9);
    assert.equal(result.coverImage, timeout ? image : null);
    assert.equal(result.blockReason, timeout ? "NETWORK_ERROR" : "LOGIN_REQUIRED");
    assert.match(result.notice, timeout ? /无法访问/ : /淘宝页面需要登录验证.*粘贴图片链接/);
  }
});

test("HTTP 跳转后保留有效价格，过滤内网配图和脱敏金额", async () => {
  const base = "https://item.taobao.com/item.htm?";
  for (const price of ["0", "-1", "1*9", "31%3F", "31?", "301.9abc", "10000001", "1e3", "1.234"]) {
    assert.equal(getProductHints(base + "price=" + price).price, null);
  }
  for (const key of ["price", "salePrice", "item_price", "zk_final_price"]) {
    assert.equal(getProductHints(base + "priceText=***&" + key + "=10000000").price, 10000000);
  }
  const result = await parseProductShareInput("https://e.tb.cn/demo", undefined, async (url, kind, signal, redirect) => {
    redirect?.(new URL(base + "price=301.9&picUrl=http://127.0.0.1/logo.jpg"));
    throw new Error("timeout");
  });
  assert.equal(result.price, 301.9);
  assert.equal(result.coverImage, null);
});

test("图片参数必须使用有效 HTTP(S) 地址，缺图时提示补图", async () => {
  const load = async (url: URL) => ({ url, contentType: "text/html", body: Buffer.alloc(0) });
  for (const key of ["xImage", "picUrl", "pic_url", "imgUrl"]) {
    const link = new URL("https://item.taobao.com/item.htm?priceText=99-129");
    link.searchParams.set("skuTitle", "筋膜枪旗舰版");
    link.searchParams.set(key, image);
    const result = await parseProductShareInput(link.href, undefined, load);
    assert.equal(result.title, "筋膜枪旗舰版");
    assert.equal(result.priceMax, 129);
    assert.equal(result.coverImage, image);
    assert.equal(result.blockReason, null);
  }
  const missing = await parseProductShareInput("https://item.taobao.com/item.htm?xImage=javascript:bad", undefined, load);
  assert.equal(missing.blockReason, "NO_IMAGE");
  assert.match(missing.notice, /未能获取商品主图/);
});

test("B站短链在跳转后调用视频接口，读取简介、用料和 UP 主", async () => {
  const target = new URL("https://www.bilibili.com/video/BV1xx411c7mD/?p=1");
  const calls: string[] = [];
  const result = await parseProductShareInput("https://b23.tv/test", undefined, async (url, _, signal, redirect, options) => {
    calls.push(url.href);
    if (url.hostname === "b23.tv") {
      assert.equal(redirect?.(target), true);
      return { url: target, contentType: "", body: Buffer.alloc(0) };
    }
    assert.equal(options?.headers?.Referer, "https://www.bilibili.com/");
    assert.match(options?.headers?.["User-Agent"] ?? "", /Mozilla/);
    return { url, contentType: "application/json", body: Buffer.from(JSON.stringify({
      code: 0, data: { title: "蛋炒饭", owner: { name: "小厨" }, duration: 90, pic: "//i.hdslb.com/demo.jpg",
        desc: "食材：\n鸡蛋2个\n米饭一碗\n做法：翻炒" },
    })) };
  });
  assert.deepEqual(calls, ["https://b23.tv/test", "https://api.bilibili.com/x/web-interface/view?bvid=BV1xx411c7mD"]);
  assert.equal(result.title, "蛋炒饭");
  assert.equal(result.coverImage, "https://i.hdslb.com/demo.jpg");
  assert.equal(result.author, "小厨");
  assert.equal(result.durationSec, 90);
  assert.deepEqual(result.ingredients, ["鸡蛋2个", "米饭一碗"]);
  assert.match(result.tutorialText!, /翻炒/);
  assert.equal(result.suggestedKind, "DISH");
  assert.equal(result.isVideoSource, true);
  assert.doesNotMatch(result.notice, /价格/);
});

test("B站 av 接口风控后用网页或文案降级", async () => {
  for (const page of ["", "<title>番茄炒蛋_哔哩哔哩_bilibili</title>"]) {
    const calls: string[] = [];
    const result = await parseProductShareInput("【番茄炒蛋教程】 https://www.bilibili.com/video/av42", undefined, async url => {
      calls.push(url.href);
      if (url.hostname === "api.bilibili.com") return { url, contentType: "application/json", body: Buffer.from('{"code":-412}') };
      if (!page) throw new Error("offline");
      return { url, contentType: "text/html", body: Buffer.from(page) };
    });
    assert.deepEqual(calls, ["https://api.bilibili.com/x/web-interface/view?aid=42", "https://www.bilibili.com/video/av42"]);
    assert.equal(result.title, page ? "番茄炒蛋" : "番茄炒蛋教程");
    assert.equal(result.isVideoSource, true);
  }
});

test("下厨房食谱和普通 Recipe 站点，地点分享与图文笔记", async () => {
  for (const url of ["https://www.xiachufang.com/recipe/42", "https://recipes.example.org/soup"]) {
    const recipe = await parseProductShareInput(url, undefined, async url => ({
      url, contentType: "text/html", body: Buffer.from('<script type="application/ld+json">{"@type":"Recipe","name":"蛋花汤","recipeIngredient":["鸡蛋"],"recipeInstructions":["煮开"]}</script>'),
    }));
    assert.equal(recipe.suggestedKind, "DISH");
    assert.deepEqual(recipe.ingredients, ["鸡蛋"]);
    assert.equal(recipe.tutorialText, "1. 煮开");
    assert.equal(recipe.isVideoSource, false);
  }
  const offline = async () => { throw new Error("offline"); };
  for (const url of ["https://dpurl.cn/x", "https://surl.amap.com/demo"]) {
    const place = await parseProductShareInput("【山间咖啡】 地址：湖滨路8号 " + url, undefined, offline);
    assert.equal(place.title, "山间咖啡");
    assert.equal(place.location, "湖滨路8号");
    assert.equal(place.suggestedKind, "PLACE");
  }
  assert.equal((await parseProductShareInput("小白发布了一篇小红书笔记，炒饭做法 https://xhslink.com/xyz", undefined, offline)).isVideoSource, false);
});
