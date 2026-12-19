import { z } from "zod";

export const statusKinds = ["active", "trial", "paused", "cancel_pending", "cancelled"] as const;
export const values = ["Vital", "Nice to have", "Review it"] as const;
export const cycles = ["monthly", "annual", "one-time"] as const;
export const decisions = ["Keep", "Cancel", "Downgrade", "Undecided"] as const;
const name = z.string().trim().min(1, "Enter a name.").max(120);
const date = z.iso.date().nullable();
const money = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, "Enter a positive amount with up to two decimal places.");
const website = z.string().max(2048).refine((value) => {
  try { return ["https:", "http:"].includes(new URL(value).protocol); } catch { return false; }
}, "Use a full website address starting with https://.").nullable();
const logo = z.string().max(250_000, "Use an image smaller than 180 KB after resizing.").refine(
  (value) => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value) || /^https?:\/\//.test(value),
  "Upload a PNG, JPEG, or WebP image.",
).nullable();
export const categorySchema = z.object({
  id: z.uuid(), name, color: z.string().regex(/^#[0-9a-f]{6}$/i), sortOrder: z.number().int().min(0),
});
export const tagSchema = z.object({ id: z.uuid(), name, sortOrder: z.number().int().min(0) });
export const statusSchema = tagSchema.extend({
  kind: z.enum(statusKinds), includeInMonthlyTotal: z.boolean(),
});
export const serviceSchema = z.object({
  id: z.uuid(), name, website, logoUrl: logo,
  planName: z.string().max(120).nullable(),
  cost: money, currency: z.string().regex(/^[A-Z]{3}$/, "Use a three-letter currency code."),
  billingCycle: z.enum(cycles),
  startDate: date,
  paymentMethodNickname: z.string().max(80).refine(
    (value) => value.replace(/\D/g, "").length <= 4, "Use a nickname only, with at most the last four digits.",
  ).nullable(),
  loginEmail: z.union([z.email(), z.literal("")]).nullable(),
  notes: z.string().max(10000).nullable(),
  categoryId: z.uuid("Choose a category."), statusId: z.uuid("Choose a status."),
  hasTrial: z.boolean(), trialStart: date, trialEnd: date,
  priceAfterTrial: money.nullable(), cancelBy: date, nextRenewalDate: date,
  renewalDecision: z.enum(decisions), decisionNote: z.string().max(2000).nullable(),
  decidedOn: date, valueRating: z.enum(values), businessTagIds: z.array(z.uuid()).max(100),
}).superRefine((value, ctx) => {
  if (value.hasTrial) {
    for (const key of ["trialStart", "trialEnd", "priceAfterTrial", "cancelBy"] as const) {
      if (value[key] === null) ctx.addIssue({ code: "custom", path: [key], message: "Required for a trial." });
    }
  }
  if (value.trialStart && value.trialEnd && value.trialStart > value.trialEnd)
    ctx.addIssue({ code: "custom", path: ["trialEnd"], message: "Trial end must follow trial start." });
  if (value.hasTrial && value.cancelBy && value.trialEnd && value.cancelBy > value.trialEnd)
    ctx.addIssue({ code: "custom", path: ["cancelBy"], message: "Cancel-by must be on or before trial end." });
});

export type Service = z.infer<typeof serviceSchema>;
export type Category = z.infer<typeof categorySchema>;
export type BusinessTag = z.infer<typeof tagSchema>;
export type Status = z.infer<typeof statusSchema>;
export type Snapshot = { services: Service[]; categories: Category[]; businessTags: BusinessTag[]; statuses: Status[] };
export const snapshotSchema = z.object({
  services: z.array(serviceSchema), categories: z.array(categorySchema),
  businessTags: z.array(tagSchema), statuses: z.array(statusSchema),
});
export type LookupList = "categories" | "businessTags" | "statuses";
export const mutationSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("save-service"), service: serviceSchema }),
  z.object({ type: z.literal("delete-service"), id: z.uuid() }),
  z.object({ type: z.literal("save-category"), item: categorySchema }),
  z.object({ type: z.literal("save-tag"), item: tagSchema }),
  z.object({ type: z.literal("save-status"), item: statusSchema }),
  z.object({ type: z.literal("reorder"), list: z.enum(["categories", "businessTags", "statuses"]), ids: z.array(z.uuid()) }),
]);
export type Mutation = z.infer<typeof mutationSchema>;

/** The demo obeys the same validation and reference rules as real writes. */
export function applyMutation(snapshot: Snapshot, raw: Mutation): Snapshot {
  const mutation = mutationSchema.parse(raw);
  const next = structuredClone(snapshot);
  if (mutation.type === "save-service") {
    const service = mutation.service;
    if (!next.categories.some((c) => c.id === service.categoryId) ||
        !next.statuses.some((s) => s.id === service.statusId) ||
        service.businessTagIds.some((id) => !next.businessTags.some((t) => t.id === id)))
      throw new Error("A selected category, status, or business tag no longer exists.");
    const index = next.services.findIndex((s) => s.id === service.id);
    if (index < 0) next.services.push(service); else next.services[index] = service;
  } else if (mutation.type === "delete-service") {
    next.services = next.services.filter((s) => s.id !== mutation.id);
  } else if (mutation.type === "reorder") {
    const list = next[mutation.list];
    if (new Set(mutation.ids).size !== list.length || mutation.ids.length !== list.length ||
        list.some((row) => !mutation.ids.includes(row.id))) throw new Error("The list changed. Reload and try again.");
    list.forEach((row) => { row.sortOrder = mutation.ids.indexOf(row.id); });
  } else {
    const key = mutation.type === "save-category" ? "categories" : mutation.type === "save-tag" ? "businessTags" : "statuses";
    const list = next[key] as (Category | BusinessTag | Status)[];
    if (list.some((row) => row.id !== mutation.item.id && row.name.toLowerCase() === mutation.item.name.toLowerCase()))
      throw new Error("That name is already in this list.");
    const index = list.findIndex((row) => row.id === mutation.item.id);
    if (index < 0) list.push(mutation.item); else list[index] = mutation.item;
  }
  return next;
}

export function blankService(snapshot: Snapshot): Service {
  return {
    id: crypto.randomUUID(), name: "", website: null, logoUrl: null, planName: null,
    cost: "0", currency: "USD", billingCycle: "monthly", startDate: null,
    paymentMethodNickname: null, loginEmail: null, notes: null,
    categoryId: [...snapshot.categories].sort((a, b) => a.sortOrder - b.sortOrder)[0]?.id ?? "",
    statusId: snapshot.statuses.find((s) => s.kind === "active")?.id ?? snapshot.statuses[0]?.id ?? "",
    hasTrial: false, trialStart: null, trialEnd: null, priceAfterTrial: null, cancelBy: null,
    nextRenewalDate: null, renewalDecision: "Undecided", decisionNote: null, decidedOn: null,
    valueRating: "Review it", businessTagIds: [],
  };
}

export function offsetDate(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function displayDate(date: string | null) {
  return date ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00Z`)) : "Not set";
}

export function shortDate(date: string | null) {
  return date ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00Z`)) : "Not set";
}
