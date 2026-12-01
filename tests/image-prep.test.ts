import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { prepareVisionImage } from "@/server/ai/image";

describe("prepareVisionImage", () => {
  it("downscales a large photo to a small JPEG", async () => {
    const original = await sharp({
      create: {
        width: 3000,
        height: 2000,
        channels: 3,
        background: { r: 180, g: 120, b: 80 },
      },
    })
      .jpeg({ quality: 95 })
      .toBuffer();

    const prepared = await prepareVisionImage(original, "image/jpeg");

    expect(prepared).not.toBeNull();
    expect(prepared?.mimeType).toBe("image/jpeg");
    expect(prepared!.data.length).toBeLessThan(original.length);

    const metadata = await sharp(prepared!.data).metadata();
    expect(metadata.width).toBeLessThanOrEqual(1280);
    expect(metadata.height).toBeLessThanOrEqual(1280);
  });

  it("keeps a small image within the dimension limit", async () => {
    const original = await sharp({
      create: {
        width: 640,
        height: 480,
        channels: 3,
        background: { r: 90, g: 140, b: 90 },
      },
    })
      .jpeg()
      .toBuffer();

    const prepared = await prepareVisionImage(original, "image/jpeg");
    const metadata = await sharp(prepared!.data).metadata();

    expect(metadata.width).toBeLessThanOrEqual(1280);
    expect(metadata.height).toBeLessThanOrEqual(1280);
  });

  it("returns null for HEIC", async () => {
    expect(await prepareVisionImage(Buffer.from("heic"), "image/heic")).toBeNull();
  });

  it("returns null for an unreadable image above the fallback limit", async () => {
    const huge = Buffer.alloc(7 * 1024 * 1024);
    expect(await prepareVisionImage(huge, "image/jpeg")).toBeNull();
  });
});
