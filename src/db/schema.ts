import { sql } from "drizzle-orm";
import {
  boolean, check, date, index, integer, numeric, pgEnum, pgTable,
  primaryKey, text, timestamp, uuid, varchar,
} from "drizzle-orm/pg-core";

export const billingCycle = pgEnum("billing_cycle", ["monthly", "annual", "one-time"]);
export const renewalDecision = pgEnum("renewal_decision", ["Keep", "Cancel", "Downgrade", "Undecided"]);
export const valueRating = pgEnum("value_rating", ["Vital", "Nice to have", "Review it"]);
export const statusKind = pgEnum("status_kind", ["active", "trial", "paused", "cancel_pending", "cancelled"]);

export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  color: varchar("color", { length: 7 }).notNull().default("#64748b"),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [check("category_color_hex", sql`${t.color} ~ '^#[0-9A-Fa-f]{6}$'`)]);

export const statuses = pgTable("statuses", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  // Behavior survives renaming a status and is editable along with the list.
  includeInMonthlyTotal: boolean("include_in_monthly_total").notNull().default(true),
  kind: statusKind("kind").notNull().default("active"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const businessTags = pgTable("business_tags", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const services = pgTable("services", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  website: text("website"),
  logoUrl: text("logo_url"),
  planName: text("plan_name"),
  cost: numeric("cost", { precision: 14, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("USD"),
  billingCycle: billingCycle("billing_cycle").notNull().default("monthly"),
  startDate: date("start_date"),
  paymentMethodNickname: varchar("payment_method_nickname", { length: 80 }),
  loginEmail: text("login_email"),
  notes: text("notes"),
  categoryId: uuid("category_id").notNull().references(() => categories.id, { onDelete: "restrict" }),
  statusId: uuid("status_id").notNull().references(() => statuses.id, { onDelete: "restrict" }),
  hasTrial: boolean("has_trial").notNull().default(false),
  trialStart: date("trial_start"),
  trialEnd: date("trial_end"),
  priceAfterTrial: numeric("price_after_trial", { precision: 14, scale: 2 }),
  cancelBy: date("cancel_by"),
  nextRenewalDate: date("next_renewal_date"),
  renewalDecision: renewalDecision("renewal_decision").notNull().default("Undecided"),
  decisionNote: text("decision_note"),
  decidedOn: date("decided_on"),
  valueRating: valueRating("value_rating").notNull().default("Review it"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("services_category_idx").on(t.categoryId),
  index("services_status_idx").on(t.statusId),
  index("services_trial_end_idx").on(t.trialEnd),
  index("services_cancel_by_idx").on(t.cancelBy),
  index("services_renewal_idx").on(t.nextRenewalDate),
  check("cost_nonnegative", sql`${t.cost} >= 0`),
  check("trial_price_nonnegative", sql`${t.priceAfterTrial} >= 0`),
  check("currency_uppercase", sql`${t.currency} ~ '^[A-Z]{3}$'`),
  check("trial_details_required", sql`NOT ${t.hasTrial} OR (
    ${t.trialStart} IS NOT NULL AND ${t.trialEnd} IS NOT NULL
    AND ${t.priceAfterTrial} IS NOT NULL AND ${t.cancelBy} IS NOT NULL)`),
  check("trial_dates_ordered", sql`${t.trialEnd} >= ${t.trialStart}`),
  check("cancel_by_before_trial_end", sql`NOT ${t.hasTrial} OR ${t.cancelBy} <= ${t.trialEnd}`),
  // Nicknames such as "Business Visa" or "Visa ending 4417" only.
  check("payment_nickname_no_long_numbers", sql`
    ${t.paymentMethodNickname} IS NULL OR
    regexp_replace(${t.paymentMethodNickname}, '[^0-9]', '', 'g') !~ '[0-9]{5}'`),
]);

export const serviceBusinessTags = pgTable("service_business_tags", {
  serviceId: uuid("service_id").notNull().references(() => services.id, { onDelete: "cascade" }),
  businessTagId: uuid("business_tag_id").notNull().references(() => businessTags.id, { onDelete: "restrict" }),
}, (t) => [
  primaryKey({ columns: [t.serviceId, t.businessTagId] }),
  index("service_business_tags_tag_idx").on(t.businessTagId),
]);
