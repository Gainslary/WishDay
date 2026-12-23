import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBailianRequestBody,
  DEFAULT_DASHSCOPE_BASE_URL,
  DEFAULT_DASHSCOPE_MODEL,
  DEFAULT_DASHSCOPE_OMNI_MODEL,
  extractJsonFromModelText,
  getAiParserConfig,
  mergeAiResultIntoParsed,
  parseSseContent,
  parseWishWithAi,
  selectModelForRequest,
  shouldTriggerTextAi,
} from "../src/lib/ai-parser";
import { parseProductShareInput } from "../src/lib/link-parser";

const demoConfig = {
  apiKey: "sk-test-bailian",
  baseUrl: DEFAULT_DASHSCOPE_BASE_URL,
  model: "qwen3.8-flash",
  omniModel: "qwen3.8-omni-flash",
  fallbackModel: "qwen3.5-omni-flash",
};

test("百炼配置读取：无 Key 返回 null，支持默认模型和自定义模型", () => {
  assert.equal(getAiParserConfig({}), null);
  assert.equal(getAiParserConfig({ DASHSCOPE_API_KEY: "   " }), null);

  const def = getAiParserConfig({ DASHSCOPE_API_KEY: "sk-abc" });
  assert.deepEqual(def, {
    apiKey: "sk-abc",
    baseUrl: DEFAULT_DASHSCOPE_BASE_URL,
    model: DEFAULT_DASHSCOPE_MODEL,
    omniModel: DEFAULT_DASHSCOPE_OMNI_MODEL,
    fallbackModel: "qwen3.5-omni-flash",
  });

  const custom = getAiParserConfig({
    DASHSCOPE_API_KEY: "sk-xyz",
    DASHSCOPE_BASE_URL: "https://example.aliyuncs.com/compatible-mode/v1/",
    DASHSCOPE_MODEL: "deepseek-v4.1-flash",
    DASHSCOPE_OMNI_MODEL: "qwen3.8-omni-flash",
  });
  assert.equal(custom?.baseUrl, "https://example.aliyuncs.com/compatible-mode/v1");
  assert.equal(custom?.model, "deepseek-v4.1-flash");
});

test("模型路由与请求体构建：图文走 flash，含视频自动切 omni-flash，非 Qwen 不传 enable_thinking", () => {
  assert.equal(selectModelForRequest(demoConfig, false), "qwen3.8-flash");
  assert.equal(selectModelForRequest(demoConfig, true), "qwen3.8-omni-flash");

  const imgReq = buildBailianRequestBody(demoConfig, {
    rawInput: "拼多多商品截图",
    images: [{ dataUrl: "data:image/jpeg;base64,AAAA" }],
  });
  assert.equal(imgReq.model, "qwen3.8-flash");
  assert.equal(imgReq.body.stream, true);
  assert.equal(imgReq.body.enable_thinking, false);
  assert.deepEqual(imgReq.body.response_format, { type: "json_object" });

  const videoReq = buildBailianRequestBody(demoConfig, {
    rawInput: "红烧肉做法视频",
    video: { url: "data:video/mp4;base64,BBBB" },
  });
  assert.equal(videoReq.model, "qwen3.8-omni-flash");
  const messages = videoReq.body.messages as Array<{ role: string; content: unknown }>;
  assert.match(String(messages[0].content), /JSON/);
  const userContent = messages[1].content as Array<{ type: string }>;
  assert.equal(userContent[0].type, "video_url");

  const deepseekReq = buildBailianRequestBody(
    { ...demoConfig, model: "deepseek-v4.1-flash" },
    { rawInput: "测试文本" }
  );
  assert.equal(deepseekReq.model, "deepseek-v4.1-flash");
  assert.equal("enable_thinking" in deepseekReq.body, false);
});

test("SSE 流式解析与 JSON 抽取：忽略 reasoning_content，容错 markdown 代码块", () => {
  const sse = [
    'data: {"choices":[{"delta":{"reasoning_content":"先分析一下..."}}]}',
    'data: {"choices":[{"delta":{"content":"```json\\n{\\"title\\":\\"手冲咖啡壶\\""}}]}',
    'data: {"choices":[{"delta":{"content":",\\"price\\":129}\\n```"}}]}',
    "data: [DONE]",
  ].join("\n");

  const text = parseSseContent(sse);
  assert.deepEqual(extractJsonFromModelText(text), {
    title: "手冲咖啡壶",
    price: 129,
  });
});

test("parseWishWithAi：视频请求自动路由到 qwen3.8-omni-flash，400 时降级重试并正确清洗结果", async () => {
  const seenBodies: Array<Record<string, unknown>> = [];
  const mockFetch: typeof fetch = async (input, init) => {
    assert.equal(String(input), `${DEFAULT_DASHSCOPE_BASE_URL}/chat/completions`);
    const parsedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    seenBodies.push(parsedBody);
    if (seenBodies.length === 1) {
      return new Response('{"error":"unsupported"}', { status: 400 });
    }
    const payload = JSON.stringify({
      suggestedKind: "DISH",
      suggestedCategory: "家常硬菜",
      platform: "小红书",
      title: "秘制糖醋排骨 - 小红书",
      price: null,
      priceMax: null,
      specs: "酸甜口",
      location: null,
      sceneTag: null,
      ingredients: ["猪肋排 500g", "冰糖 30g", "陈醋 3勺"],
      tutorialText: "1. 排骨冷水下锅焯水\n2. 炒糖色翻炒上色\n3. 加醋小火焖煮25分钟收汁",
      author: "阿花下厨",
      reason: "色泽红亮，酸甜酥软超下饭",
      coverCropBox: [150, 80, 720, 920],
    });
    const sse = `data: ${JSON.stringify({ choices: [{ delta: { content: payload } }] })}\ndata: [DONE]\n`;
    return new Response(sse, {
      status: 200,
      headers: { "content-type": "text/event-stream; charset=utf-8" },
    });
  };

  const result = await parseWishWithAi({
    rawInput: "小红书做菜视频",
    video: { url: "data:video/mp4;base64,AAAA" },
    config: demoConfig,
    fetchImpl: mockFetch,
  });

  assert.equal(seenBodies.length, 2);
  assert.equal(seenBodies[0].model, "qwen3.8-omni-flash");
  assert.equal("response_format" in seenBodies[1], false);
  assert.equal("enable_thinking" in seenBodies[1], false);

  assert.ok(result);
  assert.equal(result.model, "qwen3.8-omni-flash");
  assert.equal(result.suggestedKind, "DISH");
  assert.equal(result.suggestedCategory, "家常硬菜");
  assert.equal(result.title, "秘制糖醋排骨");
  assert.deepEqual(result.ingredients, ["猪肋排 500g", "冰糖 30g", "陈醋 3勺"]);
  assert.match(result.tutorialText!, /炒糖色/);
  assert.deepEqual(result.coverCropBox, [150, 80, 720, 920]);
});

test("mergeAiResultIntoParsed：保留确定性商品链接与规范 URL，用 AI 补齐淘宝/拼多多截屏信息", async () => {
  const link = "https://mobile.yangkeduo.com/goods.html?goods_id=9031229088";
  const base = await parseProductShareInput(link, undefined, async (url) => ({
    url,
    contentType: "text/html",
    body: Buffer.from("<title>请登录</title>"),
  }));
  base.images = ["/api/uploads/pdd-screen.png"];
  base.coverImage = "/api/uploads/pdd-screen.png";

  assert.equal(shouldTriggerTextAi(link, base), true);

  const merged = mergeAiResultIntoParsed(base, {
    suggestedKind: "ITEM",
    suggestedCategory: "家居生活",
    platform: "淘宝", // 已有明确域名拼多多时不应被模型覆盖
    title: "无印风便携折叠手冲咖啡壶",
    price: 59.9,
    priceMax: 79.9,
    specs: "奶白色 · 600ml",
    location: null,
    sceneTag: null,
    ingredients: [],
    tutorialText: null,
    author: null,
    reason: "可折叠收纳，露营和办公室都能用",
    coverCropBox: [120, 50, 560, 950],
    coverImageIndex: 0,
    model: "qwen3.8-flash",
  });

  assert.equal(merged.url, link);
  assert.equal(merged.canonicalUrl, link);
  assert.equal(merged.platform, "拼多多");
  assert.equal(merged.title, "无印风便携折叠手冲咖啡壶");
  assert.equal(merged.price, 59.9);
  assert.equal(merged.priceMax, 79.9);
  assert.equal(merged.specs, "奶白色 · 600ml");
  assert.equal(merged.suggestedCategory, "家居生活");
  assert.equal(merged.reason, "可折叠收纳，露营和办公室都能用");
  assert.equal(merged.blockReason, null);
  assert.equal(merged.aiEnhanced, true);
  assert.equal(merged.aiModel, "qwen3.8-flash");
  assert.equal(merged.coverImageIndex, 0);

  // 上传截屏时，截屏中的券后/入会价优先覆盖短链参数里的优惠前价格
  const taobaoBase = { ...base, price: 249, priceMax: null };
  const mergedWithShot = mergeAiResultIntoParsed(
    taobaoBase,
    {
      suggestedKind: "ITEM",
      suggestedCategory: "书籍文创",
      platform: "淘宝",
      title: "昔涟1/8手办",
      price: 244,
      priceMax: null,
      specs: "1/8比例",
      location: null,
      sceneTag: null,
      ingredients: [],
      tutorialText: null,
      author: null,
      reason: null,
      coverCropBox: [55, 0, 450, 1000],
      coverImageIndex: 1,
      model: "qwen3.8-flash",
    },
    { hasUserMedia: true }
  );
  assert.equal(mergedWithShot.price, 244);
  assert.equal(mergedWithShot.coverImageIndex, 1);
});

test("parseWishWithAi：兼容数组 specs/tutorialText、403 额度耗尽时自动降级到备用模型", async () => {
  const models: string[] = [];
  const mockFetch: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as { model: string };
    models.push(body.model);
    if (body.model === "qwen3.8-flash") {
      return new Response('{"error":{"message":"Free quota exhausted"}}', { status: 403 });
    }
    const payload = JSON.stringify({
      suggestedKind: "ITEM",
      suggestedCategory: "美食咖啡",
      platform: "拼多多",
      title: "304不锈钢手冲咖啡壶",
      price: 89.9,
      specs: ["奶油白", "600ml", "带温度计款"],
      ingredients: null,
      tutorialText: ["烧水至92度", "画圈闷蒸30秒"],
      coverCropBox: "invalid-format",
    });
    return new Response(
      `data: ${JSON.stringify({ choices: [{ delta: { content: payload } }] })}\ndata: [DONE]\n`,
      { status: 200, headers: { "content-type": "text/event-stream" } }
    );
  };

  const res = await parseWishWithAi({
    rawInput: "拼多多截屏",
    images: [{ dataUrl: "data:image/png;base64,AAAA" }],
    config: demoConfig,
    fetchImpl: mockFetch,
  });

  assert.deepEqual(models, ["qwen3.8-flash", "qwen3.5-omni-flash"]);
  assert.ok(res);
  assert.equal(res.model, "qwen3.5-omni-flash");
  assert.equal(res.specs, "奶油白 · 600ml · 带温度计款");
  assert.deepEqual(res.ingredients, []);
  assert.equal(res.tutorialText, "1. 烧水至92度\n2. 画圈闷蒸30秒");
  assert.equal(res.coverCropBox, null);
});
