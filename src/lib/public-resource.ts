import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { createBrotliDecompress, createUnzip } from "node:zlib";
import { platformFromHostname } from "./product-share";

const nonPublic = new BlockList();
for (const cidr of [
  "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
  "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24",
  "192.88.99.0/24", "192.168.0.0/16", "198.18.0.0/15", "198.51.100.0/24",
  "203.0.113.0/24", "224.0.0.0/3",
  "2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20",
]) {
  const [address, prefix] = cidr.split("/");
  nonPublic.addSubnet(address, Number(prefix), isIP(address) === 6 ? "ipv6" : "ipv4");
}

function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) return !nonPublic.check(address, "ipv4");
  // 仅接受全球单播段 2000::/3，排除映射地址、链路本地等特殊地址。
  return isIP(address) === 6 && /^[23]/.test(address) && !nonPublic.check(address, "ipv6");
}

export function isPublicHttpUrl(url: URL): boolean {
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password) {
    return false;
  }
  const host = url.hostname.replace(/^\[|\]$|\.$/g, "");
  if (isIP(host)) return isPublicAddress(host);
  return /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(host) &&
    !/\.(localhost|local|internal|lan|home\.arpa)$/i.test(host);
}

const proxyPlatforms = new Set(["淘宝", "拼多多", "京东", "抖音商城", "小红书", "B站", "下厨房", "大众点评", "美团", "高德地图", "抖音"]);
const proxyCdn = /(?:^|\.)(?:alicdn\.com|360buyimg\.com|pddpic\.com|ecombdimg\.com|xhscdn\.com|hdslb\.com|chuimg\.com)$/;

// 让连接直接使用校验过的 DNS 结果。代理例外只作用于当次 HTTPS 请求，
// 不放宽原始链接、下一跳域名或 IP 字面量的校验。
function lookupPublic(url: URL): LookupFunction {
  const fakeIp = process.env.WISHDAY_FAKE_IP_PROXY === "true" &&
    url.protocol === "https:" && !url.port &&
    (proxyPlatforms.has(platformFromHostname(url.hostname)) || proxyCdn.test(url.hostname));
  return (host, options, callback) => {
    dns.lookup(host, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, []);
      const valid = addresses.every(({ address, family }) => isPublicAddress(address) ||
        (fakeIp && host === url.hostname && family === 4 && isIP(address) === 4 && /^198\.(18|19)\./.test(address)));
      if (!addresses.length || !valid) return callback(new Error("仅支持公网地址"), []);
      if (options.all) return callback(null, addresses);
      callback(null, addresses[0].address, addresses[0].family);
    });
  };
}

type ResourceKind = "page" | "image";
const acceptedTypes = {
  page: ["text/html", "application/xhtml+xml", "text/plain", "application/json", "application/ld+json"],
  image: ["image/webp", "image/jpeg", "image/png", "image/gif", "image/jpg"],
};

async function readBody(response: http.IncomingMessage, kind: ResourceKind, signal: AbortSignal) {
  const limit = kind === "page" ? 1024 * 1024 : 8 * 1024 * 1024;
  const encoding = response.headers["content-encoding"]?.toLowerCase();
  if (kind === "image" && Number(response.headers["content-length"]) > limit) {
    throw new Error("图片过大");
  }
  const decoder = encoding === "br" ? createBrotliDecompress()
    : encoding === "gzip" || encoding === "deflate" ? createUnzip() : null;
  if (encoding && !decoder && encoding !== "identity") throw new Error("不支持的压缩格式");
  if (decoder) response.on("error", (err) => decoder.destroy(err));
  const stream = decoder ? response.pipe(decoder) : response;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    signal.throwIfAborted();
    if (kind === "image" && size + chunk.length > limit) throw new Error("图片过大");
    if (kind === "page" && size + chunk.length >= limit) {
      // 商品元数据通常位于页面头部，超长详情页保留前段即可。
      chunks.push(chunk.subarray(0, limit - size));
      break;
    }
    chunks.push(chunk);
    size += chunk.length;
  }
  return Buffer.concat(chunks);
}

export async function fetchPublicResource(
  url: URL,
  kind: ResourceKind,
  signal: AbortSignal,
  onRedirect?: (target: URL) => boolean,
  options?: { headers?: Record<string, string> }
) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(kind === "page" ? 7000 : 5000)]);
  let current = new URL(url);
  for (let hop = 0; hop <= 5; hop++) {
    deadline.throwIfAborted();
    if (!isPublicHttpUrl(current)) throw new Error("仅支持公网 HTTP(S) 链接");
    if (hop > 0 && onRedirect?.(new URL(current))) {
      return { url: current, body: Buffer.alloc(0), contentType: "" };
    }
    const client = current.protocol === "https:" ? https : http;
    const response = await new Promise<http.IncomingMessage>((resolve, reject) => {
      client.get(current, {
        signal: deadline,
        agent: false,
        lookup: lookupPublic(current),
        rejectUnauthorized: true,
        headers: {
          "User-Agent": options?.headers?.["User-Agent"] ?? "Wishday/1.0 (Product link preview)",
          ...(options?.headers?.Referer && { Referer: options.headers.Referer }),
          "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
          "Accept-Encoding": "gzip, deflate, br",
          Accept: acceptedTypes[kind].join(", "),
        },
      }, resolve).on("error", reject);
    });
    try {
      const status = response.statusCode ?? 0;
      if ([301, 302, 303, 307, 308].includes(status) && response.headers.location) {
        current = new URL(response.headers.location, current);
        continue;
      }
      if (status < 200 || status >= 300) throw new Error(`HTTP ${status}`);
      const contentType = response.headers["content-type"] ?? "";
      const mime = contentType.split(";")[0].trim().toLowerCase();
      if ((mime || kind === "image") && !acceptedTypes[kind].includes(mime)) {
        throw new Error("不支持的资源格式");
      }
      const body = await readBody(response, kind, deadline);
      return { url: current, body, contentType };
    } finally {
      response.destroy();
    }
  }
  throw new Error("跳转次数过多");
}
