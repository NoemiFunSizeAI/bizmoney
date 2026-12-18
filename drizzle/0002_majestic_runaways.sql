CREATE TYPE "public"."status_kind" AS ENUM('active', 'trial', 'paused', 'cancel_pending', 'cancelled');--> statement-breakpoint
ALTER TABLE "statuses" ADD COLUMN "kind" "status_kind" DEFAULT 'active' NOT NULL;
--> statement-breakpoint
UPDATE "statuses" SET "kind" = CASE "name"
  WHEN 'Trial' THEN 'trial'::status_kind
  WHEN 'Paused' THEN 'paused'::status_kind
  WHEN 'Cancel pending' THEN 'cancel_pending'::status_kind
  WHEN 'Cancelled' THEN 'cancelled'::status_kind
  ELSE 'active'::status_kind
END;