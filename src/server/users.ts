import { asc } from "drizzle-orm";

import { getDb } from "./db/client";
import { users } from "./db/schema";

export type LinkedUser = {
  id: string;
  displayName: string | null;
  createdAt: Date;
};

export async function listUsers(): Promise<LinkedUser[]> {
  const db = await getDb();
  return db
    .select({
      id: users.id,
      displayName: users.displayName,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.createdAt));
}
