import assert from "node:assert/strict";
import test from "node:test";
import {
  cleanTitleCandidate,
  suggestKindFromContext, extractLocationFromShareText, normalizeCanonicalProductUrl,
  detectPlatform,
  extractPricesFromText,
  extractSpecsFromText,
  extractTitleHintFromShareText,
  extractUrlFromText,
  isGarbageTitle,
  suggestCategoryFromTitle,
} from "../src/lib/product-share";

const titleOf = (s: string) => extractTitleHintFromShareText(s, extractUrlFromText(s));

test("抖音商城整段分享，忽略口令、时间和复制指引", () => {
  const text = "9.97 Uyt:/ C@u.SY 08/02 【抖音商城】https://v.douyin.com/DemoShop123/ 袜子男款秋冬季新疆棉中筒青少年初高中学生春秋运动纯色黑白长袜 长按复制此条消息，打开抖音商城搜索，查看商品详情！:5pm";
  assert.equal(extractUrlFromText(text), "https://v.douyin.com/DemoShop123/");
  assert.equal(detectPlatform(text), "抖音商城");
  assert.equal(titleOf(text), "袜子男款秋冬季新疆棉中筒青少年初高中学生春秋运动纯色黑白长袜");
  assert.equal(suggestCategoryFromTitle(titleOf(text)), "服饰鞋包");
  assert.deepEqual(extractPricesFromText(text), { price: null, priceMax: null });
  assert.equal(extractSpecsFromText(text), null);
  assert.equal(titleOf("【抖音商城】v.douyin.com/x/ 长按复制此条消息，打开抖音商城搜索，查看商品详情！:5pm"), null);
});

test("淘宝、京东、拼多多的分享模板和明确规格", () => {
  const taobao = "【淘宝】7天无理由退货 e.tb.cn/h.Xyz?tk=XX123 CZ0000 「纯棉家居服」颜色分类：奶白，尺码：L 点击链接直接打开";
  assert.equal(titleOf(taobao), "纯棉家居服");
  assert.equal(extractUrlFromText(taobao), "https://e.tb.cn/h.Xyz?tk=XX123");
  assert.equal(extractSpecsFromText(taobao), "奶白 · L");
  const pdd = "【拼多多】我在拼多多发现了一个好物：便携手冲壶，拼单价只要9.9元 p.pinduoduo.com/abc";
  assert.equal(titleOf(pdd), "便携手冲壶");
  assert.equal(extractPricesFromText(pdd).price, 9.9);
  const jd = "【京东】https://3.cn/abc 「Sony WH-1000XM5」已选：黑色；到手价￥1,299.00";
  assert.equal(titleOf(jd), "Sony WH-1000XM5");
  assert.equal(extractSpecsFromText(jd), "黑色");
  assert.equal(extractPricesFromText(jd).price, 1299);
  assert.equal(cleanTitleCandidate("降噪耳机〖图片 价格 品牌 报价〗-京东"), "降噪耳机");
});

test("小红书分享去掉作者名，缺少标题时不把昵称拿来替代", () => {
  assert.equal(titleOf("【手冲咖啡杯 - 小丸 | 小红书 - 你的生活兴趣社区】http://xhslink.com/xyz"), "手冲咖啡杯");
  assert.equal(titleOf("52 小丸发布了一篇小红书笔记，快来看吧！ 😆 abcdef 😆 http://xhslink.com/a/abc，复制本条信息，打开【小红书】App 查看精彩内容！"), null);
});

test("裸链接也能识别，只信任域名边界，不误判地址参数或伪装域名", () => {
  for (const [url, platform] of [
    ["detail.tmall.com/item.htm?id=123", "淘宝"],
    ["item.m.jd.com/product/123.html", "京东"],
    ["pdd.cn/abc", "拼多多"],
    ["mobile.yangkeduo.com/goods.html?goods_id=123", "拼多多"],
    ["haohuo.jinritemai.com/views/product/item2?id=123", "抖音商城"],
    ["a.douyinec.com/x", "抖音商城"],
    ["xhslink.com/a/B7", "小红书"],
    ["www.amazon.co.jp/dp/abc", "Amazon"],
    ["www.apple.com/cn/iphone", "官方店"],
  ]) {
    assert.equal(detectPlatform(url), platform);
    assert.equal(extractUrlFromText(url + "。"), "https://" + url);
    assert.equal(titleOf(url), null);
  }
  assert.equal(detectPlatform("https://notjd.com/?url=jd.com"), "其他");
  assert.equal(detectPlatform("https://jd.com.example.org/item"), "其他");
  assert.equal(extractUrlFromText("https://example.org/ 购物：https://u.jd.com/xyz，打开京东"), "https://u.jd.com/xyz");
  assert.equal(extractUrlFromText("天猫 https：//e.tb.cn/a?tk=123&amp;x=2"), "https://e.tb.cn/a?tk=123&x=2");
});

test("价格优先实付，保留区间，排除券、满减、口令、规格、脱敏价格", () => {
  for (const text of ["¥199-¥299", "199 ～ 299 元", "券后价: 199至299元"]) {
    assert.deepEqual(extractPricesFromText(text), { price: 199, priceMax: 299 });
  }
  assert.equal(extractPricesFromText("原价299元，券后价￥199，赠20元券").price, 199);
  for (const s of ["满200元减50元", "领20元券", "￥CZ0001 Abc123￥", "相机 X-M5 128GB", "￥1??9元", "¥123*5", "￥12.345", "¥999-199"]) {
    assert.equal(extractPricesFromText(s).price, null, s);
  }
  assert.equal(titleOf("商品名称：咖啡磨豆机 价格：￥399"), "咖啡磨豆机");
  assert.equal(titleOf("【淘宝】￥CZ0001 Abc123￥"), null);
  assert.equal(titleOf("【淘宝】7天无理由退货 e.tb.cn/h.XYZ 点击链接直接打开"), null);
  for (const t of ["拼多多APP下载", "京东安全验证", "小红书 - 你的生活兴趣社区", "请登录", "抖音 - 记录美好生活"]) {
    assert.equal(isGarbageTitle(t), true);
  }
});

test("只清理有效标题末尾的店铺后缀，保留型号", () => {
  for (const suffix of ["官方旗舰店", "旗舰店", "官方海外旗舰店", "官方自营店", "自营店", "专卖店", "专营店"]) {
    assert.equal(cleanTitleCandidate("筋膜枪旗舰版 - " + suffix + " - 淘宝"), "筋膜枪旗舰版");
  }
  assert.equal(cleanTitleCandidate("官方旗舰店"), "官方旗舰店");
  assert.equal(cleanTitleCandidate("京东自营店"), "京东自营店");
});

test("合并显式与无前缀规格，忽略链接和重复单位", () => {
  assert.equal(extractSpecsFromText("麦片500g 500G 2kg 2磅 颜色：白色；https://e.tb.cn/30g"), "白色 · 500g · 2kg · 2磅");
  assert.equal(extractSpecsFromText("饮品500ml 1.5L 30片 2盒 60粒 2罐 容量：500ml"), "500ml · 1.5L · 30片 · 2盒 · 60粒 · 2罐");
  assert.equal(extractSpecsFromText("手机128GB"), null);
});

test("营养食品与居家运动器材沿用现有分类", () => {
  for (const name of ["蛋白粉", "营养品", "代餐", "麦片", "饮品", "保健食品"]) assert.equal(suggestCategoryFromTitle(name), "美食咖啡");
  for (const name of ["筋膜枪", "瑜伽垫", "哑铃"]) assert.equal(suggestCategoryFromTitle(name), "家居生活");
});

test("只剥离孤立的句末问号，保留查询参数中的脱敏问号", () => {
  assert.equal(extractUrlFromText("你看这个怎么样 https://e.tb.cn/h.abc?"), "https://e.tb.cn/h.abc");
  const masked = "https://item.taobao.com/item.htm?price=31?";
  assert.equal(extractUrlFromText(masked), masked);
});

test("内容平台识别、标题与地点清洗，按场景建议类型和分类", () => {
  for (const [url, platform, kind] of [
    ["b23.tv/abc", "B站", "DISH"], ["www.bilibili.com/video/av123", "B站", "DISH"],
    ["bili2233.cn/test", "B站", "DISH"], ["www.xiachufang.com/recipe/23/", "下厨房", "DISH"],
    ["dpurl.cn/demo", "大众点评", "PLACE"], ["m.dianping.com/shop/123", "大众点评", "PLACE"],
    ["m.meituan.com/shop/23", "美团", "PLACE"], ["surl.amap.com/test", "高德地图", "PLACE"],
    ["v.douyin.com/abc", "抖音", null], ["www.douyin.com/video/123", "抖音", null],
    ["www.iesdouyin.com/share/video/123", "抖音", null], ["douyinmall.com/item", "抖音商城", "ITEM"],
  ] as const) {
    assert.equal(detectPlatform(url), platform);
    assert.equal(suggestKindFromContext(platform, null), kind);
  }
  assert.equal(titleOf("小白发布了一篇小红书笔记，周末咖啡馆打卡。下次再来 http://xhslink.com/notes"), "周末咖啡馆打卡");
  assert.equal(titleOf("复制打开抖音，看看【小满的作品】西红柿炒蛋做法 https://v.douyin.com/demo"), "西红柿炒蛋做法");
  assert.equal(extractLocationFromShareText("【小店】地址：杭州市西湖区西溪路12号，人均：60元 https://dpurl.cn/demo"), "杭州市西湖区西溪路12号");
  assert.equal(cleanTitleCandidate("家常豆腐_做法_下厨房"), "家常豆腐");
  assert.equal(cleanTitleCandidate("家常豆腐_哔哩哔哩_bilibili"), "家常豆腐");
  assert.equal(suggestKindFromContext("B站", "旅行探店"), "PLACE");
  assert.equal(suggestKindFromContext("小红书", "周末咖啡馆"), "PLACE");
  assert.equal(suggestKindFromContext("抖音", null, "食谱分享"), "DISH");
  assert.equal(suggestCategoryFromTitle("咖啡馆", "PLACE"), "咖啡甜品");
  assert.equal(suggestCategoryFromTitle("快手菜", "DISH"), "快手下饭");
});

test("内容直达地址必须来自指定域名和路径", () => {
  for (const [path, expected] of [
    ["m.bilibili.com/video/BV1xx411c7mD?p=1", "www.bilibili.com/video/BV1xx411c7mD"],
    ["www.bilibili.com/video/av123/", "www.bilibili.com/video/av123"],
    ["m.xiachufang.com/recipe/123?source=x", "www.xiachufang.com/recipe/123/"],
    ["www.dianping.com/shop/Ab123", "m.dianping.com/shop/Ab123"],
    ["m.dianping.com/shopinfo?id=Ab123", "m.dianping.com/shop/Ab123"],
  ]) assert.equal(normalizeCanonicalProductUrl("https://" + path), "https://" + expected);
  assert.equal(normalizeCanonicalProductUrl("https://bilibili.com.fake.com/video/av123"), null);
  assert.equal(
    normalizeCanonicalProductUrl(
      "https://www.xiaohongshu.com/login?redirectPath=" +
        encodeURIComponent("http://www.xiaohongshu.com/discovery/item/698b0e59000000001d0247bf?app_platform=ios")
    ),
    "https://www.xiaohongshu.com/explore/698b0e59000000001d0247bf"
  );
  assert.equal(
    normalizeCanonicalProductUrl(
      "https://www.xiaohongshu.com/login?redirectPath=" +
        encodeURIComponent("https://evil.example.com/explore/698b0e59000000001d0247bf")
    ),
    null
  );
});
