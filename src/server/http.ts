export function clientIp(request: Request): string {
  const cfConnectingIp = request.headers.get("cf-connecting-ip");
  if (cfConnectingIp) {
    return cfConnectingIp.trim();
  }
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",", 1)[0].trim();
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

export class BodyTooLargeError extends Error {
  constructor() {
    super("request body exceeds the allowed size");
  }
}

/**
 * Read a request body with a hard byte cap. Route handlers otherwise accept
 * unbounded payloads, which is an easy memory-exhaustion vector.
 */
export async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<Buffer> {
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    const size = Number(declared);
    if (Number.isFinite(size) && size > maxBytes) {
      throw new BodyTooLargeError();
    }
  }

  const body = request.body;
  if (!body) {
    return Buffer.alloc(0);
  }

  const reader = body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new BodyTooLargeError();
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks);
}
