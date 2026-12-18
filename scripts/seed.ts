import { loadEnvConfig } from "@next/env";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { businessTags, categories, serviceBusinessTags, services, statuses } from "../src/db/schema";
import { samples } from "../src/lib/sample-data";
import { statusKinds } from "../src/lib/model";

async function main() {
  loadEnvConfig(process.cwd());
  if (!process.env.DATABASE_URL) throw new Error("Add DATABASE_URL to .env.local first.");
  const client = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, connect_timeout: 15 });
  const db = drizzle(client);
  const date = (offset: number) => {
    const value = new Date();
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  };
  try {
    await db.transaction(async (tx) => {
      await tx.insert(categories).values([
        ["LLMs", "#2563eb"], ["Creative", "#b45309"], ["Video", "#b91c1c"],
        ["Voice", "#0f766e"], ["Hosting", "#475569"], ["Automation", "#0369a1"],
        ["Productivity", "#4d7c0f"], ["Other", "#57534e"],
      ].map(([name, color], sortOrder) => ({ name, color, sortOrder }))).onConflictDoNothing();
      await tx.insert(statuses).values(
        ["Active", "Trial", "Paused", "Cancel pending", "Cancelled"].map((name, sortOrder) => ({
          name, sortOrder, kind: statusKinds[sortOrder], includeInMonthlyTotal: !["Paused", "Cancelled"].includes(name),
        })),
      ).onConflictDoNothing();
      await tx.insert(businessTags).values(
        ["Reyes Business Advisory", "Lakeshore", "Unlocked AI", "Personal brand"]
          .map((name, sortOrder) => ({ name, sortOrder })),
      ).onConflictDoNothing();

      const categoryIds = new Map((await tx.select().from(categories)).map((r) => [r.name, r.id]));
      const statusIds = new Map((await tx.select().from(statuses)).map((r) => [r.name, r.id]));
      const tagIds = new Map((await tx.select().from(businessTags)).map((r) => [r.name, r.id]));
      let inserted = 0;
      for (const [index, sample] of samples.entries()) {
        const id = `b1200000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
        const rows = await tx.insert(services).values({
          id, name: sample.name, website: sample.website,
          planName: "Illustrative sample plan",
          cost: sample.cost, currency: "USD", billingCycle: sample.cycle ?? "monthly",
          categoryId: categoryIds.get(sample.category)!, statusId: statusIds.get(sample.status)!,
          startDate: date(-30), paymentMethodNickname: "Business Visa",
          notes: "Sample data for testing; not a statement of current vendor pricing.",
          hasTrial: Boolean(sample.trialDays),
          trialStart: sample.trialDays ? date(-2) : null,
          trialEnd: sample.trialDays ? date(sample.trialDays) : null,
          priceAfterTrial: sample.afterTrial,
          // Database trigger supplies cancel_by = trial_end - 2 days.
          nextRenewalDate: ["Cancelled", "Paused"].includes(sample.status) || sample.cycle === "one-time"
            ? null : date(sample.trialDays ?? (sample.cycle === "annual" ? 335 : 20)),
          renewalDecision: sample.status === "Cancel pending" ? "Cancel" : "Undecided",
          valueRating: index < 2 ? "Vital" : "Review it",
        }).onConflictDoNothing({ target: services.id }).returning({ id: services.id });
        // Preserve user edits, including tag changes, on repeated runs.
        if (!rows.length) continue;
        inserted++;
        await tx.insert(serviceBusinessTags).values(sample.tags.map((tag) => ({
          serviceId: id, businessTagId: tagIds.get(tag)!,
        })));
      }
      console.log(`Added ${inserted} sample services. Existing services were left unchanged.`);
    });
  } finally {
    await client.end();
  }
}

main().catch(() => {
  console.error("Seed failed. Check DATABASE_URL and run npm run db:migrate first.");
  process.exitCode = 1;
});
