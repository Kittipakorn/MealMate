CREATE TYPE "public"."actor" AS ENUM('line', 'dashboard', 'system');--> statement-breakpoint
CREATE TYPE "public"."conversation_channel" AS ENUM('line');--> statement-breakpoint
CREATE TYPE "public"."food_log_confidence" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."meal_type" AS ENUM('breakfast', 'lunch', 'dinner', 'snack');--> statement-breakpoint
CREATE TYPE "public"."message_role" AS ENUM('user', 'assistant', 'system', 'tool');--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"channel" "conversation_channel" DEFAULT 'line' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"food_name" varchar(255) NOT NULL,
	"portion_description" varchar(255),
	"calories" integer DEFAULT 0 NOT NULL,
	"protein" numeric(7, 2) DEFAULT '0' NOT NULL,
	"carbohydrates" numeric(7, 2) DEFAULT '0' NOT NULL,
	"fat" numeric(7, 2) DEFAULT '0' NOT NULL,
	"meal_type" "meal_type" NOT NULL,
	"image_path" varchar(512),
	"confidence" "food_log_confidence",
	"eaten_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_by" "actor" DEFAULT 'line' NOT NULL,
	"updated_by" "actor",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"daily_calories" integer NOT NULL,
	"protein" numeric(7, 2) NOT NULL,
	"carbohydrates" numeric(7, 2) NOT NULL,
	"fat" numeric(7, 2) NOT NULL,
	"target_weight" numeric(5, 2),
	"effective_from" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" "actor" DEFAULT 'line' NOT NULL,
	"updated_by" "actor",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" "message_role" NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "processed_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" varchar(128) NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"line_user_id" varchar(64) NOT NULL,
	"display_name" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weight_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"weight" numeric(5, 2) NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_logs" ADD CONSTRAINT "food_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weight_logs" ADD CONSTRAINT "weight_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ix_conversations_user_id_channel" ON "conversations" USING btree ("user_id","channel");--> statement-breakpoint
CREATE INDEX "ix_food_logs_user_id_eaten_at" ON "food_logs" USING btree ("user_id","eaten_at");--> statement-breakpoint
CREATE INDEX "ix_food_logs_user_id_deleted_at" ON "food_logs" USING btree ("user_id","deleted_at");--> statement-breakpoint
CREATE INDEX "ix_goals_user_id_effective_from" ON "goals" USING btree ("user_id","effective_from");--> statement-breakpoint
CREATE INDEX "ix_messages_conversation_id_created_at" ON "messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ix_processed_events_event_id" ON "processed_events" USING btree ("event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ix_users_line_user_id" ON "users" USING btree ("line_user_id");--> statement-breakpoint
CREATE INDEX "ix_weight_logs_user_id_recorded_at" ON "weight_logs" USING btree ("user_id","recorded_at");