import assert from "node:assert/strict";
import dns from "node:dns";
import { EventEmitter } from "node:events";
import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import { Readable } from "node:stream";
import { test, type TestContext } from "node:test";
import { gzipSync } from "node:zlib";
import { fetchPublicResource, isPublicHttpUrl } from "../src/lib/public-resource";
import { downloadRemoteImageToLocal } from "../src/lib/remote-image";

const product = new URL("https://shop.example/item");
const signal = new AbortController().signal;

// 在 HTTP 客户端入口替换网络，测试不需要连接任何平台。
function responses(t: TestContext, pages: { headers?: Record<string, string>; body?: Buffer }[]) {
  type Options = { headers: Record<string, string>; lookup: LookupFunction; rejectUnauthorized: boolean };
  const requests: (Options & { url: URL })[] = [];
  const get = (url: URL, options: Options, done: (r: Readable) => void) => {
    requests.push({ url, ...options });
    const page = pages.shift();
    assert.ok(page, "意外的请求");
    const headers = page.headers ?? {};
    const response = Object.assign(Readable.from([page.body ?? Buffer.alloc(0)]), {
      headers, statusCode: headers.location ? 302 : 200,
    });
    done(response);
    return new EventEmitter();
  };
  t.mock.method(https, "get", get);
  t.mock.method(http, "get", get);
  return requests;
}

test("仅允许公开 HTTP(S) 地址", () => {
  for (const url of [
    "https://e.tb.cn/h.abc", "http://3.cn/abcd", "https://[2606:4700:4700::1111]/",
    "https://item.m.jd.com:443/product",
  ]) assert.equal(isPublicHttpUrl(new URL(url)), true, url);
  for (const url of [
    "file:///tmp/image", "https://user@shop.example/", "https://shop.example:8080/",
    "http://localhost./", "https://nas.local/", "http://127.1/", "https://10.0.1.2/",
    "http://192.168.0.2/", "http://169.254.1.2/", "http://[::1]/", "http://[::ffff:127.0.0.1]/",
    "https://[fc00::2]/", "http://[fe80::3]/", "https://[2001:db8::1]/",
  ]) assert.equal(isPublicHttpUrl(new URL(url)), false, url);
});

test("连接仅使用通过校验的 DNS 结果", async (t) => {
  const requests = responses(t, [{}]);
  await fetchPublicResource(product, "page", signal);
  const addresses = [{ address: "1.1.1.1", family: 4 }];
  t.mock.method(dns, "lookup", (_: string, options: dns.LookupOptions, done: (err: null, list: dns.LookupAddress[]) => void) => {
    assert.equal(options.all, true);
    done(null, addresses);
  });
  const lookup = (all: boolean) => new Promise((resolve, reject) => {
    requests[0].lookup(product.hostname, { all }, (error, address) => error ? reject(error) : resolve(address));
  });
  assert.deepEqual(await lookup(true), addresses);
  assert.equal(await lookup(false), "1.1.1.1");
  addresses.push({ address: "127.0.0.1", family: 4 });
  await assert.rejects(lookup(true), /公网/);
});

test("每次页面或图片重定向都重新校验目标", async (t) => {
  const redirect = { headers: { location: "https://192.168.0.1/" } };
  const requests = responses(t, [redirect, redirect]);
  await assert.rejects(fetchPublicResource(product, "page", signal), /公网/);
  assert.equal(await downloadRemoteImageToLocal(product.href), null);
  assert.equal(requests.length, 2);
});

test("Fake-IP 只接受显式启用的指定平台及图片域名的 HTTPS 解析结果", async (t) => {
  const previous = process.env.WISHDAY_FAKE_IP_PROXY;
  t.after(() => {
    if (previous === undefined) delete process.env.WISHDAY_FAKE_IP_PROXY;
    else process.env.WISHDAY_FAKE_IP_PROXY = previous;
  });
  const pages: { headers?: Record<string, string> }[] = [];
  const requests = responses(t, pages);
  const addresses = [{ address: "198.18.0.23", family: 4 }, { address: "198.19.255.1", family: 4 }];
  t.mock.method(dns, "lookup", (_: string, __: unknown, done: (err: null, list: dns.LookupAddress[]) => void) => {
    done(null, addresses);
  });
  async function resolve(href: string, redirect?: string) {
    if (redirect) pages.push({ headers: { location: redirect } });
    pages.push({});
    await fetchPublicResource(new URL(href), "page", signal);
    const req = requests.at(-1)!;
    if (req.url.protocol === "https:") assert.equal(req.rejectUnauthorized, true);
    return new Promise((ok, fail) => {
      req.lookup(req.url.hostname, { all: true }, (err, list) => err ? fail(err) : ok(list));
    });
  }
  delete process.env.WISHDAY_FAKE_IP_PROXY;
  await assert.rejects(resolve("https://v.douyin.com/"), /公网/);
  process.env.WISHDAY_FAKE_IP_PROXY = "true";
  for (const host of [
    "api.bilibili.com", "b23.tv", "www.xiachufang.com", "dpurl.cn", "m.meituan.com",
    "surl.amap.com", "i0.hdslb.com", "i2.chuimg.com",
    "v.douyin.com", "item.taobao.com", "mobile.yangkeduo.com", "3.cn", "xhslink.com",
    "p3-item.ecombdimg.com", "p26-item.ecombdimg.com", "img.alicdn.com",
    "img14.360buyimg.com", "img.pddpic.com", "sns-webpic.xhscdn.com",
  ]) assert.deepEqual(await resolve(`https://${host}:443/`), addresses);
  for (const url of [
    "http://v.douyin.com", "https://notdouyin.com", "https://ecombdimg.com.example",
    "https://amazon.com", "https://apple.com", "https://hdslb.com.example", "https://fakechuimg.com",
  ]) await assert.rejects(resolve(url), /公网/);
  await assert.rejects(resolve("https://v.douyin.com", "https://other.example"), /公网/);
  for (const url of ["https://198.18.0.23", "https://198.19.255.1", "https://jd.com:8080"]) {
    await assert.rejects(fetchPublicResource(new URL(url), "page", signal), /公网/);
  }
  addresses.push({ address: "192.168.1.4", family: 4 });
  await assert.rejects(resolve("https://item.jd.com"), /公网/);
});

test("调用者可从已校验的重定向目标提取信息并提前停止", async (t) => {
  const target = "https://haohuo.jinritemai.com/views/product/item?id=12345";
  const requests = responses(t, [
    { headers: { location: "/share" } },
    { headers: { location: target } },
    { headers: { location: "http://127.0.0.1/" } },
  ]);
  const seen: string[] = [];
  const onRedirect = (url: URL) => {
    seen.push(url.href);
    return url.searchParams.has("id");
  };
  const result = await fetchPublicResource(product, "page", signal, onRedirect);
  assert.equal(result.url.href, target);
  assert.equal(result.body.length, 0);
  assert.equal(result.contentType, "");
  assert.equal(requests.length, 2);
  await assert.rejects(fetchPublicResource(product, "page", signal, onRedirect), /公网/);
  assert.deepEqual(seen, ["https://shop.example/share", target]);
});

test("保留重定向后的 URL 和原始字符集，解压后截取超长网页头部", async (t) => {
  const contentType = "text/html; charset=gbk";
  const html = Buffer.concat([Buffer.from("<title>Product</title>"), Buffer.alloc(1024 * 1024)]);
  const requests = responses(t, [
    { headers: { location: "/detail" } },
    { headers: { "content-type": contentType, "content-encoding": "gzip" }, body: gzipSync(html) },
  ]);
  const result = await fetchPublicResource(product, "page", signal);
  assert.equal(requests.length, 2);
  assert.equal(result.url.pathname, "/detail");
  assert.equal(result.contentType, contentType);
  assert.deepEqual(result.body, html.subarray(0, 1024 * 1024));
});

test("异常图片或已取消的解析不写入上传目录", async (t) => {
  const headers = { "content-type": "image/jpeg" };
  const requests = responses(t, [
    { headers, body: Buffer.alloc(8 * 1024 * 1024 + 1) },
    { headers, body: Buffer.from("<html>Invalid</html>".repeat(20)) },
  ]);
  await assert.rejects(fetchPublicResource(product, "image", signal), /图片过大/);
  assert.equal(await downloadRemoteImageToLocal(product.href), null);
  await assert.rejects(fetchPublicResource(product, "page", AbortSignal.abort()), { name: "AbortError" });
  assert.equal(requests.length, 2);
});

test("限定预览请求头，图片按域名补 Referer 且不跳过私网重定向检查", async t => {
  const redirect = { headers: { location: "https://127.0.0.1/private" } };
  const requests = responses(t, [redirect, redirect, redirect]);
  await assert.rejects(fetchPublicResource(product, "page", signal, undefined,
    { headers: { "User-Agent": "Mozilla/5.0", Host: "localhost", Cookie: "ignored" } }), /公网/);
  assert.equal(requests[0].headers["User-Agent"], "Mozilla/5.0");
  assert.equal(requests[0].headers.Host, undefined);
  assert.equal(requests[0].headers.Cookie, undefined);
  assert.equal(await downloadRemoteImageToLocal("https://i0.hdslb.com/a.jpg"), null);
  assert.equal(await downloadRemoteImageToLocal("https://i2.chuimg.com/b.jpg"), null);
  assert.equal(requests[1].headers.Referer, "https://www.bilibili.com/");
  assert.equal(requests[2].headers.Referer, "https://www.xiachufang.com/");
  assert.equal(requests.length, 3);
});
