import {
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const mealTypeEnum = pgEnum("meal_type", ["breakfast", "lunch", "dinner", "snack"]);
export const confidenceEnum = pgEnum("food_log_confidence", ["low", "medium", "high"]);
export const messageRoleEnum = pgEnum("message_role", ["user", "assistant", "system", "tool"]);
export const channelEnum = pgEnum("conversation_channel", ["line"]);
export const actorEnum = pgEnum("actor", ["line", "dashboard", "system"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lineUserId: varchar("line_user_id", { length: 64 }).notNull(),
    displayName: varchar("display_name", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("ix_users_line_user_id").on(table.lineUserId)],
);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    dailyCalories: integer("daily_calories").notNull(),
    protein: numeric("protein", { precision: 7, scale: 2 }).notNull(),
    carbohydrates: numeric("carbohydrates", { precision: 7, scale: 2 }).notNull(),
    fat: numeric("fat", { precision: 7, scale: 2 }).notNull(),
    targetWeight: numeric("target_weight", { precision: 5, scale: 2 }),
    effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull().defaultNow(),
    createdBy: actorEnum("created_by").notNull().default("line"),
    updatedBy: actorEnum("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ix_goals_user_id_effective_from").on(table.userId, table.effectiveFrom),
  ],
);

export const foodLogs = pgTable(
  "food_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    foodName: varchar("food_name", { length: 255 }).notNull(),
    portionDescription: varchar("portion_description", { length: 255 }),
    calories: integer("calories").notNull().default(0),
    protein: numeric("protein", { precision: 7, scale: 2 }).notNull().default("0"),
    carbohydrates: numeric("carbohydrates", { precision: 7, scale: 2 })
      .notNull()
      .default("0"),
    fat: numeric("fat", { precision: 7, scale: 2 }).notNull().default("0"),
    mealType: mealTypeEnum("meal_type").notNull(),
    imagePath: varchar("image_path", { length: 512 }),
    confidence: confidenceEnum("confidence"),
    eatenAt: timestamp("eaten_at", { withTimezone: true }).notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdBy: actorEnum("created_by").notNull().default("line"),
    updatedBy: actorEnum("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ix_food_logs_user_id_eaten_at").on(table.userId, table.eatenAt),
    index("ix_food_logs_user_id_deleted_at").on(table.userId, table.deletedAt),
  ],
);

export const weightLogs = pgTable(
  "weight_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weight: numeric("weight", { precision: 5, scale: 2 }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ix_weight_logs_user_id_recorded_at").on(table.userId, table.recordedAt),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channel: channelEnum("channel").notNull().default("line"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("ix_conversations_user_id_channel").on(table.userId, table.channel),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ix_messages_conversation_id_created_at").on(
      table.conversationId,
      table.createdAt,
    ),
  ],
);

export const processedEvents = pgTable(
  "processed_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: varchar("event_id", { length: 128 }).notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("ix_processed_events_event_id").on(table.eventId)],
);

export type User = typeof users.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type FoodLog = typeof foodLogs.$inferSelect;
export type Goal = typeof goals.$inferSelect;
export type WeightLog = typeof weightLogs.$inferSelect;
export type ProcessedEvent = typeof processedEvents.$inferSelect;
