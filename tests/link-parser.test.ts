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
