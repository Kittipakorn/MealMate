import { describe, expect, it } from "vitest";

import { SlidingWindowLimiter } from "@/server/auth/rate-limit";

describe("SlidingWindowLimiter", () => {
  it("blocks after the configured number of attempts", () => {
    const limiter = new SlidingWindowLimiter(3, 60);

    expect(limiter.allow("1.2.3.4")).toBe(true);
    expect(limiter.allow("1.2.3.4")).toBe(true);
    expect(limiter.allow("1.2.3.4")).toBe(true);
    expect(limiter.allow("1.2.3.4")).toBe(false);
    expect(limiter.allow("5.6.7.8")).toBe(true);
    expect(limiter.retryAfterSeconds("1.2.3.4")).toBeGreaterThan(0);

    limiter.reset("1.2.3.4");
    expect(limiter.allow("1.2.3.4")).toBe(true);
  });
});
