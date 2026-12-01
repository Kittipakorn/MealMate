import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import {
  ImageTooLargeError,
  StorageError,
  UnsupportedImageTypeError,
  resolveStoredImage,
  saveLineImage,
} from "@/server/storage/images";

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

let storageDir: string;

beforeEach(async () => {
  storageDir = await mkdtemp(path.join(os.tmpdir(), "mealmate-storage-"));
});

describe("saveLineImage", () => {
  it("writes a JPEG below food-images/<user>/", async () => {
    const relative = await saveLineImage({
      storageDir,
      userId: "user-1",
      messageId: "1234567890",
      data: JPEG,
      maxBytes: 1024,
    });

    expect(relative).toBe("food-images/user-1/1234567890.jpg");
    const stored = await readFile(path.join(storageDir, relative));
    expect(stored.equals(JPEG)).toBe(true);
  });

  it("detects PNG content", async () => {
    const relative = await saveLineImage({
      storageDir,
      userId: "user-1",
      messageId: "9988776655",
      data: PNG,
      maxBytes: 1024,
    });

    expect(relative.endsWith(".png")).toBe(true);
  });

  it("rejects unknown formats", async () => {
    await expect(
      saveLineImage({
        storageDir,
        userId: "user-1",
        messageId: "123",
        data: Buffer.from("%PDF-1.4"),
        maxBytes: 1024,
      }),
    ).rejects.toBeInstanceOf(UnsupportedImageTypeError);
  });

  it("rejects oversized images", async () => {
    await expect(
      saveLineImage({
        storageDir,
        userId: "user-1",
        messageId: "123",
        data: JPEG,
        maxBytes: 4,
      }),
    ).rejects.toBeInstanceOf(ImageTooLargeError);
  });

  it("rejects path tricks in the message id", async () => {
    await expect(
      saveLineImage({
        storageDir,
        userId: "user-1",
        messageId: "../../evil",
        data: JPEG,
        maxBytes: 1024,
      }),
    ).rejects.toBeInstanceOf(StorageError);
  });
});

describe("resolveStoredImage", () => {
  it("blocks traversal outside the storage root", () => {
    expect(() => resolveStoredImage(storageDir, "../escape.jpg")).toThrow(StorageError);
  });
});
