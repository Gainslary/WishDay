import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  getAiParserConfig,
  mergeAiResultIntoParsed,
  parseWishWithAi,
  shouldTriggerTextAi,
  type AiMediaImage,
  type AiMediaVideo,
} from "@/lib/ai-parser";
import { getAuthContext } from "@/lib/auth";
import { describeProduct, parseProductShareInput } from "@/lib/link-parser";
import { prisma } from "@/lib/prisma";
import { MAX_SHARE_LENGTH } from "@/lib/product-hints";
import { downloadRemoteImageToLocal, matchesImageType } from "@/lib/remote-image";
import {
  ensureUploadDir,
  generateAssetFilename,
  getSafeExtForMime,
  MAX_UPLOAD_BYTES,
  resolveSafeAssetPath,
} from "@/lib/storage";

const MAX_AI_IMAGES = 4;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB
const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/quicktime", "video/webm"]);

const jsonSchema = z.object({
  input: z.string().trim().max(MAX_SHARE_LENGTH, "分享内容过长，请只粘贴链接").optional().default(""),
  scope: z.enum(["SPACE", "SECRET"]).default("SPACE"),
  imageUrls: z.array(z.string().trim().max(300)).max(MAX_AI_IMAGES).optional().default([]),
  useAi: z.boolean().optional().default(true),
});

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const config = getAiParserConfig();
  return NextResponse.json({
    aiConfigured: Boolean(config),
    model: config?.model ?? null,
    omniModel: config?.omniModel ?? null,
  });
}

async function readLocalAssetAsDataUrl(
  url: string,
  spaceId: string,
  userId: string
): Promise<AiMediaImage | null> {
  const match = url.match(/^\/api\/uploads\/([a-zA-Z0-9._-]+)$/);
  if (!match) return null;
  const filename = match[1];
  const asset = await prisma.uploadedAsset.findUnique({ where: { filename } });
  if (!asset || asset.spaceId !== spaceId) return null;
  if (asset.scope === "SECRET" && asset.uploaderId !== userId) return null;
  const fullPath = resolveSafeAssetPath(filename);
  if (!fullPath) return null;
  try {
    const buf = await fs.readFile(fullPath);
    if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) return null;
    return { dataUrl: `data:${asset.mimeType};base64,${buf.toString("base64")}` };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx || !ctx.space) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const spaceId = ctx.space.id;
  const contentType = request.headers.get("content-type") ?? "";

  let input = "";
  let scope: "SPACE" | "SECRET" = "SPACE";
  let useAi = true;
  let existingImageUrls: string[] = [];
  const uploadedFiles: File[] = [];
  let videoFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json({ error: "请求内容格式无效" }, { status: 400 });
    }
    const rawInput = formData.get("input");
    input = typeof rawInput === "string" ? rawInput.trim().slice(0, MAX_SHARE_LENGTH) : "";
    scope = formData.get("scope") === "SECRET" ? "SECRET" : "SPACE";
    useAi = formData.get("useAi") !== "false";

    for (const entry of formData.getAll("images")) {
      if (entry instanceof File && entry.size > 0) {
        uploadedFiles.push(entry);
      }
    }
    if (uploadedFiles.length > MAX_AI_IMAGES) {
      return NextResponse.json({ error: `单次最多上传 ${MAX_AI_IMAGES} 张截图` }, { status: 400 });
    }
    const rawVideo = formData.get("video");
    if (rawVideo instanceof File && rawVideo.size > 0) {
      videoFile = rawVideo;
    }
  } else {
    const parsed = jsonSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "内容无效" },
        { status: 400 }
      );
    }
    input = parsed.data.input;
    scope = parsed.data.scope;
    useAi = parsed.data.useAi;
    existingImageUrls = parsed.data.imageUrls;
  }

  if (!input && !uploadedFiles.length && !existingImageUrls.length && !videoFile) {
    return NextResponse.json({ error: "请粘贴链接、分享文本，或上传截图/短视频" }, { status: 400 });
  }

  // 1. 校验并保存本次上传的截图，转为 Base64 供百炼模型读取（避免防盗链）
  const uploadedUrls: string[] = [];
  const aiImages: AiMediaImage[] = [];

  if (uploadedFiles.length > 0) {
    const uploadDir = await ensureUploadDir();
    for (const file of uploadedFiles) {
      if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: "单张截图大小不能超过 10 MB" }, { status: 400 });
      }
      const mimeType = file.type.split(";")[0].trim().toLowerCase();
      const ext = getSafeExtForMime(mimeType);
      if (!ext) {
        return NextResponse.json({ error: "仅支持 JPG、PNG、WebP 或 GIF 截图" }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      if (!matchesImageType(buffer, ext)) {
        return NextResponse.json({ error: "截图文件格式无效或已损坏" }, { status: 400 });
      }
      const filename = generateAssetFilename(ext);
      await fs.writeFile(path.join(uploadDir, filename), buffer);
      await prisma.uploadedAsset.create({
        data: {
          filename,
          originalName: (file.name || "ai-screenshot").slice(0, 120),
          mimeType,
          size: buffer.length,
          uploaderId: ctx.user.id,
          spaceId,
          scope,
        },
      });
      uploadedUrls.push(`/api/uploads/${filename}`);
      aiImages.push({ dataUrl: `data:${mimeType};base64,${buffer.toString("base64")}` });
    }
  }

  // 2. 校验可选短视频（仅在内存中编码发往 qwen3.8-omni-flash，不占用磁盘持久卷）
  let aiVideo: AiMediaVideo | null = null;
  if (videoFile) {
    if (videoFile.size > MAX_VIDEO_BYTES) {
      return NextResponse.json({ error: "短视频大小不能超过 20 MB" }, { status: 400 });
    }
    const videoMime = videoFile.type.split(";")[0].trim().toLowerCase();
    if (!ALLOWED_VIDEO_MIMES.has(videoMime)) {
      return NextResponse.json({ error: "仅支持 MP4、MOV 或 WebM 格式短视频" }, { status: 400 });
    }
    const videoBuf = Buffer.from(await videoFile.arrayBuffer());
    aiVideo = { url: `data:${videoMime};base64,${videoBuf.toString("base64")}` };
  }

  // 3. L1 规则解析（链接展开、规范化、公开页面提取与封面图转存）
  const result = await parseProductShareInput(input, request.signal);
  const localizedUrls: string[] = [];

  if (result.images.length) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(3500)]);
    const localized = await Promise.allSettled(
      result.images.slice(0, 2).map(async (url) => {
        const saved = await downloadRemoteImageToLocal(url, signal);
        if (!saved) return null;
        await prisma.uploadedAsset.create({
          data: {
            filename: saved.filename,
            originalName: "parsed-cover",
            mimeType: saved.mimeType,
            size: saved.size,
            uploaderId: ctx.user.id,
            spaceId,
            scope,
          },
        });
        return saved.url;
      })
    );
    for (const item of localized) {
      if (item.status === "fulfilled" && item.value) localizedUrls.push(item.value);
    }
  }

  // 校验通过 JSON 传入的已上传本地图片归属，并读取给百炼视觉分析
  const verifiedExistingUrls: string[] = [];
  for (const localUrl of existingImageUrls) {
    if (aiImages.length >= MAX_AI_IMAGES) break;
    const loaded = await readLocalAssetAsDataUrl(localUrl, spaceId, ctx.user.id);
    if (loaded) {
      verifiedExistingUrls.push(localUrl);
      aiImages.push(loaded);
    }
  }
  for (const localUrl of localizedUrls) {
    if (aiImages.length >= MAX_AI_IMAGES) break;
    const loaded = await readLocalAssetAsDataUrl(localUrl, spaceId, ctx.user.id);
    if (loaded) aiImages.push(loaded);
  }

  // 合并用户上传的截图与网页转存图（用户主动传的截图放前面，便于截屏识别自动成图）
  result.images = [...new Set([...uploadedUrls, ...verifiedExistingUrls, ...localizedUrls])].slice(0, 4);
  result.coverImage = result.images[0] ?? null;

  const aiConfig = getAiParserConfig();
  const hasUserMedia = uploadedFiles.length > 0 || verifiedExistingUrls.length > 0 || Boolean(videoFile);
  // 若页面公开 meta 中直接暴露了 mp4/webm/mov 媒体流且未手动传视频，也可交给全模态模型理解
  if (!aiVideo && result.videoUrl && /\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(result.videoUrl)) {
    aiVideo = { url: result.videoUrl };
  }
  let finalResult = result;

  if (useAi && aiConfig && (hasUserMedia || shouldTriggerTextAi(input, result))) {
    try {
      const aiExtracted = await parseWishWithAi({
        rawInput: input,
        baseResult: result,
        images: aiImages,
        video: aiVideo,
        signal: request.signal,
        config: aiConfig,
      });
      if (aiExtracted) {
        finalResult = mergeAiResultIntoParsed(result, aiExtracted, { hasUserMedia });
        if (videoFile) finalResult.isVideoSource = true;
      }
    } catch {
      // 百炼接口超时或异常时静默降级为 L1 规则结果
    }
  }

  Object.assign(finalResult, describeProduct(finalResult));
  if (hasUserMedia && !aiConfig) {
    finalResult.notice =
      (uploadedUrls.length ? "已上传截图；" : "") +
      "如需开启 AI 自动识别截图与视频内容，请在服务端环境变量配置 DASHSCOPE_API_KEY。";
  }

  return NextResponse.json({
    result: finalResult,
    aiConfigured: Boolean(aiConfig),
  });
}
