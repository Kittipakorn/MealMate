import type { ParsedLineEvent } from "./webhook";

/**
 * Keep only 1:1 events from allowlisted LINE users.
 *
 * An empty allowlist keeps the previous behaviour (anyone who adds the bot),
 * which is useful for a first install but should be configured in production.
 * Group and room events are always dropped: the household bot is meant to be
 * used in a private chat with its owner.
 */
export function filterAllowedLineEvents(
  events: ParsedLineEvent[],
  allowedUserIds: ReadonlySet<string>,
): { allowed: ParsedLineEvent[]; blocked: number } {
  if (allowedUserIds.size === 0) {
    return { allowed: events, blocked: 0 };
  }

  const allowed = events.filter((event) => {
    if (event.source?.type !== "user") {
      return false;
    }
    const userId = event.source.userId;
    return Boolean(userId && allowedUserIds.has(userId));
  });

  return { allowed, blocked: events.length - allowed.length };
}
