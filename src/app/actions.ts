"use server";

import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { loadSnapshot } from "@/db/snapshot";
import { services, serviceBusinessTags, categories, businessTags, statuses } from "@/db/schema";
import { applyMutation, mutationSchema, type Snapshot } from "@/lib/model";

export async function saveChange(raw: unknown): Promise<{ data?: Snapshot; error?: string }> {
  // Until admin auth is added, private data editing is available only in local development.
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL)
    return { error: "Private data editing needs admin authentication before deployment. The local app and demo remain available." };
  const parsed = mutationSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const change = parsed.data;
  try {
    const current = await loadSnapshot();
    applyMutation(current, change); // Validate references and lookup names before writing.
    const db = getDb();
    await db.transaction(async (tx) => {
      if (change.type === "save-service") {
        const { businessTagIds, ...service } = change.service;
        await tx.insert(services).values(service).onConflictDoUpdate({ target: services.id, set: service });
        await tx.delete(serviceBusinessTags).where(eq(serviceBusinessTags.serviceId, service.id));
        if (businessTagIds.length) await tx.insert(serviceBusinessTags)
          .values([...new Set(businessTagIds)].map((id) => ({ serviceId: service.id, businessTagId: id })));
      } else if (change.type === "delete-service") {
        await tx.delete(services).where(eq(services.id, change.id));
      } else if (change.type === "save-category") {
        await tx.insert(categories).values(change.item).onConflictDoUpdate({ target: categories.id, set: change.item });
      } else if (change.type === "save-tag") {
        await tx.insert(businessTags).values(change.item).onConflictDoUpdate({ target: businessTags.id, set: change.item });
      } else if (change.type === "save-status") {
        await tx.insert(statuses).values(change.item).onConflictDoUpdate({ target: statuses.id, set: change.item });
      } else {
        const table = change.list === "categories" ? categories : change.list === "businessTags" ? businessTags : statuses;
        // Recheck under a table lock so concurrent additions cannot corrupt ordering.
        await tx.execute(sql`LOCK TABLE ${table} IN SHARE ROW EXCLUSIVE MODE`);
        const rows = await tx.select({ id: table.id }).from(table);
        if (rows.length !== change.ids.length || rows.some((row) => !change.ids.includes(row.id)))
          throw new Error("List changed");
        for (const [sortOrder, id] of change.ids.entries())
          await tx.update(table).set({ sortOrder }).where(eq(table.id, id));
      }
    });
    return { data: await loadSnapshot() };
  } catch {
    return { error: "Changes could not be saved. Check the database connection and try again. Names in each list must be unique." };
  }
}
