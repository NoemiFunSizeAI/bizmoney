import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "./client";
import { categories, services, statuses } from "./schema";

export async function listServices() {
  return getDb().select({
    id: services.id,
    name: services.name,
    cost: services.cost,
    currency: services.currency,
    billingCycle: services.billingCycle,
    category: categories.name,
    status: statuses.name,
    includeInMonthlyTotal: statuses.includeInMonthlyTotal,
    hasTrial: services.hasTrial,
    trialEnd: services.trialEnd,
    cancelBy: services.cancelBy,
    priceAfterTrial: services.priceAfterTrial,
  }).from(services)
    .innerJoin(categories, eq(services.categoryId, categories.id))
    .innerJoin(statuses, eq(services.statusId, statuses.id))
    .orderBy(asc(services.name));
}
