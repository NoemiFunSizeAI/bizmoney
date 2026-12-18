CREATE TYPE "public"."billing_cycle" AS ENUM('monthly', 'annual', 'one-time');--> statement-breakpoint
CREATE TYPE "public"."renewal_decision" AS ENUM('Keep', 'Cancel', 'Downgrade', 'Undecided');--> statement-breakpoint
CREATE TYPE "public"."value_rating" AS ENUM('Vital', 'Nice to have', 'Review it');--> statement-breakpoint
CREATE TABLE "business_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "business_tags_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"color" varchar(7) DEFAULT '#64748b' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "categories_name_unique" UNIQUE("name"),
	CONSTRAINT "category_color_hex" CHECK ("categories"."color" ~ '^#[0-9A-Fa-f]{6}$')
);
--> statement-breakpoint
CREATE TABLE "service_business_tags" (
	"service_id" uuid NOT NULL,
	"business_tag_id" uuid NOT NULL,
	CONSTRAINT "service_business_tags_service_id_business_tag_id_pk" PRIMARY KEY("service_id","business_tag_id")
);
--> statement-breakpoint
CREATE TABLE "services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"website" text,
	"logo_url" text,
	"plan_name" text,
	"cost" numeric(14, 2) NOT NULL,
	"currency" varchar(3) DEFAULT 'USD' NOT NULL,
	"billing_cycle" "billing_cycle" DEFAULT 'monthly' NOT NULL,
	"start_date" date,
	"payment_method_nickname" varchar(80),
	"login_email" text,
	"notes" text,
	"category_id" uuid NOT NULL,
	"status_id" uuid NOT NULL,
	"has_trial" boolean DEFAULT false NOT NULL,
	"trial_start" date,
	"trial_end" date,
	"price_after_trial" numeric(14, 2),
	"cancel_by" date,
	"next_renewal_date" date,
	"renewal_decision" "renewal_decision" DEFAULT 'Undecided' NOT NULL,
	"decision_note" text,
	"decided_on" date,
	"value_rating" "value_rating" DEFAULT 'Review it' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cost_nonnegative" CHECK ("services"."cost" >= 0),
	CONSTRAINT "trial_price_nonnegative" CHECK ("services"."price_after_trial" >= 0),
	CONSTRAINT "currency_uppercase" CHECK ("services"."currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "trial_details_required" CHECK (NOT "services"."has_trial" OR (
    "services"."trial_start" IS NOT NULL AND "services"."trial_end" IS NOT NULL
    AND "services"."price_after_trial" IS NOT NULL AND "services"."cancel_by" IS NOT NULL)),
	CONSTRAINT "trial_dates_ordered" CHECK ("services"."trial_end" >= "services"."trial_start"),
	CONSTRAINT "cancel_by_before_trial_end" CHECK (NOT "services"."has_trial" OR "services"."cancel_by" <= "services"."trial_end"),
	CONSTRAINT "payment_nickname_no_long_numbers" CHECK (
    "services"."payment_method_nickname" IS NULL OR
    regexp_replace("services"."payment_method_nickname", '[^0-9]', '', 'g') !~ '[0-9]{5}')
);
--> statement-breakpoint
CREATE TABLE "statuses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"include_in_monthly_total" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "statuses_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "service_business_tags" ADD CONSTRAINT "service_business_tags_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_business_tags" ADD CONSTRAINT "service_business_tags_business_tag_id_business_tags_id_fk" FOREIGN KEY ("business_tag_id") REFERENCES "public"."business_tags"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_status_id_statuses_id_fk" FOREIGN KEY ("status_id") REFERENCES "public"."statuses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "service_business_tags_tag_idx" ON "service_business_tags" USING btree ("business_tag_id");--> statement-breakpoint
CREATE INDEX "services_category_idx" ON "services" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "services_status_idx" ON "services" USING btree ("status_id");--> statement-breakpoint
CREATE INDEX "services_trial_end_idx" ON "services" USING btree ("trial_end");--> statement-breakpoint
CREATE INDEX "services_cancel_by_idx" ON "services" USING btree ("cancel_by");--> statement-breakpoint
CREATE INDEX "services_renewal_idx" ON "services" USING btree ("next_renewal_date");