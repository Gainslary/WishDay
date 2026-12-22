import test from "node:test";
import assert from "node:assert/strict";
import { createWishSchema, updateWishSchema, wishMetaSchema } from "../src/lib/validators";
import { safeJsonParseObject } from "../src/lib/constants";

test("旧心愿默认好物，局部状态更新不能重置类型、教程、图片或私密状态", () => {
  const wish = createWishSchema.parse({ title: "相机" });
  assert.equal(wish.kind, "ITEM");
  assert.deepEqual(wish.meta, {});
  assert.deepEqual(updateWishSchema.parse({ status: "WISHING" }), { status: "WISHING" });
  for (const raw of ["null", "[]", "{", "1", ""]) assert.deepEqual(safeJsonParseObject(raw, {}), {});
});

test("食材、步骤图、视频和时长遵守上限", () => {
  for (const raw of [
    { ingredients: [" "] }, { ingredients: Array(61).fill("盐") }, { durationSec: 86401 },
    { tutorial: { images: Array(13).fill("a") } }, { tutorial: { text: "a".repeat(5001) } },
    { tutorial: { videoLinks: [{ platform: "B站", url: "javascript:void(0)" }] } },
  ]) assert.equal(wishMetaSchema.safeParse(raw).success, false);
});
