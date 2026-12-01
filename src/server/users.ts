import { asc, eq } from "drizzle-orm";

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

export async function getUserById(id: string): Promise<LinkedUser | null> {
  const db = await getDb();
  const [user] = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return user ?? null;
}
