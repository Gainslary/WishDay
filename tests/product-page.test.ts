import { test } from "node:test";
import assert from "node:assert/strict";
import { parseProductPage } from "../src/lib/product-page";

test("淘宝短链保留分享标题和静态跳转，天猫详情兼容嵌套价格区间", () => {
  const share = parseProductPage(
    String.raw`<script>var url = 'https:\/\/detail.tmall.com\/item.htm?id=98&amp;skuId=200';var title='麦色针织围巾';</script>`,
    new URL("https://e.tb.cn/h.aBcD"), "淘宝"
  );
  assert.equal(share.redirectUrl, "https://detail.tmall.com/item.htm?id=98&skuId=200");
  assert.equal(share.title, "麦色针织围巾");
  const result = parseProductPage(
    String.raw`<script>window.__INIT_DATA__={"item":{"title":"羊绒围巾","images":["\u002F\u002Fimg.alicdn.com\u002Fa.jpg"]},"price":{"price":{"priceText":"¥189.00-¥239.00"}}}</script>`,
    new URL(share.redirectUrl!), "淘宝"
  );
  assert.equal(result.title, "羊绒围巾");
  assert.deepEqual(result.images, ["https://img.alicdn.com/a.jpg"]);
  assert.deepEqual([result.price, result.priceMax], [189, 239]);
});

test("拼多多拼单价按分换算，主图来自商品而非推荐和店铺", () => {
  const result = parseProductPage(
    `<script>window.rawData = {"store":{"initDataObj":{
      "recommend":{"goodsName":"别的杯子","minGroupPrice":50},
      "shop":{"title":"店铺名称","image":"//img.pddpic.com/store.png"},
      "goods":{"goodsName":"保温水杯","minGroupPrice":2590,"maxGroupPrice":3690,
        "topGallery":[{"url":"//img.pddpic.com/cup.webp"}]}
    }}};</script>`,
    new URL("https://mobile.yangkeduo.com/goods.html?goods_id=42"), "拼多多"
  );
  assert.equal(result.title, "保温水杯");
  assert.deepEqual([result.price, result.priceMax], [25.9, 36.9]);
  assert.deepEqual(result.images, ["https://img.pddpic.com/cup.webp"]);
});

test("京东页面配置支持 JS 单引号、jfs 图片和脱敏价格", () => {
  const result = parseProductPage(
    `<script>var pageConfig={product:{skuName:'无线降噪耳机',image:['jfs/t1/main.jpg'],jdPrice:'18??',},};</script>`,
    new URL("https://item.jd.com/42.html"), "京东"
  );
  assert.equal(result.title, "无线降噪耳机");
  assert.deepEqual(result.images, ["https://img14.360buyimg.com/n1/jfs/t1/main.jpg"]);
  assert.equal(result.price, null);
});

test("抖音商城 RENDER_DATA 兼容 URL 编码、分价及 url_list", () => {
  const state = encodeURIComponent(JSON.stringify({
    product_info: {
      product_name: "球形小夜灯", discount_price: 999,
      image_list: [{ url_list: ["https://p3.example.com/lamp.jpeg"] }],
    },
  }));
  const result = parseProductPage(
    '<script id="RENDER_DATA" type="application/json">' + state + "</script>",
    new URL("https://haohuo.jinritemai.com/views/product/detail?id=99"), "抖音商城"
  );
  assert.equal(result.title, "球形小夜灯");
  assert.equal(result.price, 9.99);
  assert.deepEqual(result.images, ["https://p3.example.com/lamp.jpeg"]);
});

test("小红书只取当前笔记，不把昵称或其他笔记当商品", () => {
  const result = parseProductPage(
    `<script>window.__INITIAL_STATE__={"user":{"name":"作者"},"note":{"noteDetailMap":{
      "def":{"note":{"title":"另一篇笔记"}},"abc":{"note":{"title":"手账本分享",
      "author":undefined,"imageList":[{"urlDefault":"//sns-webpic.xhscdn.com/note"}]}}
    }}}</script>`,
    new URL("https://www.xiaohongshu.com/explore/abc"), "小红书"
  );
  assert.equal(result.title, "手账本分享");
  assert.deepEqual(result.images, ["https://sns-webpic.xhscdn.com/note"]);
});

test("JSON-LD 优先选 Product，图集去重，多个报价合并为区间", () => {
  const result = parseProductPage(
    `<script type='application/ld+json'>{"@graph":[
      {"@type":"Organization","name":"商城"},
      {"@type":"Product","name":"条纹毛衣","color":"白色","size":"M",
       "image":["/front.png",{"contentUrl":"/back.png"}],
       "offers":[{"price":"158.00"},{"price":"138.00"}]}
    ]}</script><meta content='/front.png' property='og:image'>`,
    new URL("https://shop.example/goods/a"), "其他"
  );
  assert.equal(result.title, "条纹毛衣");
  assert.equal(result.specs, "白色 · M");
  assert.deepEqual([result.price, result.priceMax], [138, 158]);
  assert.deepEqual(result.images, ["https://shop.example/front.png", "https://shop.example/back.png"]);
});

test("损坏的状态数据不阻塞 OG 或 refresh，拒绝非网页链接", () => {
  const result = parseProductPage(
    `<script>window.state = {"title":broken}</script>
      <meta content="咖啡 &amp; 茶" property="og:title">
      <meta property='og:image' content='javascript:alert(1)'>
      <meta property="product:price:amount" content="1,299.00">
      <meta content="0; URL=/item/1" http-equiv="refresh">`,
    new URL("https://shop.example/go"), "其他"
  );
  assert.equal(result.title, "咖啡 & 茶");
  assert.equal(result.price, 1299);
  assert.deepEqual(result.images, []);
  assert.equal(result.redirectUrl, "https://shop.example/item/1");
  assert.equal(parseProductPage('<script>location.href="javascript:void(0)"</script>',
    new URL("https://example.com"), "其他").redirectUrl, null);
});

test("验证页面不提取误导性图片、推荐商品和跳转", () => {
  const result = parseProductPage(
    `<title>访问安全验证</title><meta property="og:title" content="推荐好物">
      <meta property="og:image" content="/captcha.jpg"><script>location.replace("/redirect")</script>`,
    new URL("https://item.jd.com/42.html"), "京东"
  );
  assert.equal(result.title, null);
  assert.equal(result.redirectUrl, null);
  assert.deepEqual(result.images, []);
});

test("淘宝网关脚本、验证和失效页不采集站点信息", () => {
  for (const [html, reason] of [
    ['<script>location.replace("https://login.m.taobao.com/")</script>', "LOGIN_REQUIRED"],
    ['<script>window._config_ = {"action": "login"}</script>', "LOGIN_REQUIRED"],
    ['<script>window._config_.action="login"</script>', "LOGIN_REQUIRED"],
    ["<title>安全验证</title>", "VERIFICATION"],
    ["<title>商品已下架</title>", "NOT_FOUND"],
  ]) {
    const page = parseProductPage(html + '<meta property="og:image" content="/logo.jpg"><h1 itemprop="name">站点导航</h1>',
      new URL("https://item.taobao.com/item.htm"), "淘宝");
    assert.equal(page.blockReason, reason);
    assert.equal(page.title, null);
    assert.equal(page.redirectUrl, null);
    assert.deepEqual(page.images, []);
  }
});

test("Recipe 支持图谱引用、分组步骤、字符串和 HowToStep", () => {
  const ld = { "@graph": [
    { "@type": "Person", "@id": "#chef", name: "阿圆" },
    { "@type": ["Recipe"], name: "南瓜汤", image: { url: "/cover.jpg" }, author: { "@id": "#chef" },
      recipeIngredient: ["南瓜 200g", "牛奶 100ml"],
      recipeInstructions: [{ "@type": "HowToSection", itemListElement: [
        { "@type": "HowToStep", text: "蒸熟南瓜" }, "加牛奶打匀",
      ] }, "盛出"] },
  ] };
  const result = parseProductPage('<script type="application/ld+json">' + JSON.stringify(ld) + '</script>', new URL("https://recipe.example.com/r"), "其他");
  assert.equal(result.title, "南瓜汤");
  assert.equal(result.author, "阿圆");
  assert.deepEqual(result.images, ["https://recipe.example.com/cover.jpg"]);
  assert.deepEqual(result.ingredients, ["南瓜 200g", "牛奶 100ml"]);
  assert.equal(result.tutorialText, "1. 蒸熟南瓜\n2. 加牛奶打匀\n3. 盛出");
});

test("下厨房无 JSON-LD 时用页面菜名、用料表与步骤", () => {
  const result = parseProductPage('<h1 class="page-title">清蒸鱼</h1><table class="ings"><tr><td class="name"><a>鲈鱼</a></td><td class="amount">1条</td></tr></table><li><p class="text">蒸八分钟</p></li>', new URL("https://www.xiachufang.com/recipe/123/"), "下厨房");
  assert.equal(result.title, "清蒸鱼");
  assert.deepEqual(result.ingredients, ["鲈鱼 1条"]);
  assert.equal(result.tutorialText, "1. 蒸八分钟");
});
