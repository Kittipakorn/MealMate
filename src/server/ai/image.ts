import sharp from "sharp";

export type PreparedVisionImage = {
  data: Buffer;
  mimeType: string;
  detail: "low" | "high";
};

const MAX_DIMENSION = 1600;
const MAX_FALLBACK_BYTES = 6 * 1024 * 1024;
const LARGE_IMAGE_BYTES = 1_500_000;

/**
 * LINE photos are often 3-10 MB. Downscaling to a 1280 px JPEG before the
 * vision request keeps uploads small and avoids provider timeouts, while the
 * original file on disk stays untouched.
 */
export async function prepareVisionImage(
  data: Buffer,
  mimeType: string,
): Promise<PreparedVisionImage | null> {
  if (mimeType === "image/heic") {
    return null;
  }

  const originalSize = data.length;

  try {
    const image = sharp(data, { failOn: "none" }).rotate();
    const metadata = await image.metadata();

    const resized = await image
      .resize({
        width: MAX_DIMENSION,
        height: MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();

    const alreadySmall =
      (metadata.width ?? 0) <= MAX_DIMENSION &&
      (metadata.height ?? 0) <= MAX_DIMENSION &&
      resized.length >= originalSize;

    if (alreadySmall) {
      return {
        data,
        mimeType,
        detail: originalSize > LARGE_IMAGE_BYTES ? "low" : "high",
      };
    }

    return { data: resized, mimeType: "image/jpeg", detail: "high" };
  } catch (error) {
    console.warn("[vision] could not resize image, using the original", error);
    if (originalSize > MAX_FALLBACK_BYTES) {
      return null;
    }
    return {
      data,
      mimeType,
      detail: originalSize > LARGE_IMAGE_BYTES ? "low" : "high",
    };
  }
}
