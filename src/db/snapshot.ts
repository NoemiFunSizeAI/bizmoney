import "server-only";
import { getDb } from "./client";
import { businessTags, categories, serviceBusinessTags, services, statuses } from "./schema";
import type { Snapshot } from "@/lib/model";

export async function loadSnapshot(): Promise<Snapshot> {
  const db = getDb();
  const [rows, categoryRows, tagRows, statusRows, links] = await Promise.all([
    db.select().from(services), db.select().from(categories), db.select().from(businessTags),
    db.select().from(statuses), db.select().from(serviceBusinessTags),
  ]);
  return {
    services: rows.map(({ createdAt, ...service }) => {
      void createdAt; // Internal metadata is not sent to the editor.
      return { ...service, businessTagIds: links.filter((link) => link.serviceId === service.id).map((link) => link.businessTagId) };
    }),
    categories: categoryRows, businessTags: tagRows, statuses: statusRows,
  };
}
