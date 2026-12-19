import Decimal from "decimal.js";
import { monthlyCost } from "./billing";
import { offsetDate, type Service, type Status } from "./model";

const DAY_MS = 86400000;
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export type DecisionEntry = {
  service: Service;
  kind: "trial" | "renewal";
  /** Decision deadline: cancel-by for trials, next renewal date otherwise. */
  date: string;
  trialEnd: string | null;
  overdue: boolean;
  daysLeft: number;
};

function billable(status: Status | undefined) {
  return status && status.kind !== "cancelled" && status.kind !== "paused";
}

/** Trials use their cancel-by date; everything else uses the next renewal date. */
export function upcomingDecisions(services: Service[], statuses: Status[], today: string, horizonDays = 30): DecisionEntry[] {
  const byId = new Map(statuses.map((s) => [s.id, s]));
  const limit = offsetDate(today, horizonDays);
  const entries: DecisionEntry[] = [];
  for (const service of services) {
    const status = byId.get(service.statusId);
    if (!billable(status)) continue;
    const base = { service, trialEnd: service.trialEnd, overdue: false, daysLeft: 0 };
    if (service.hasTrial && status?.kind === "trial" && service.cancelBy) {
      if (service.cancelBy > limit) continue;
      entries.push({ ...base, kind: "trial", date: service.cancelBy,
        overdue: service.cancelBy < today, daysLeft: Math.ceil((day(service.cancelBy) - day(today)) / DAY_MS) });
    } else if (service.nextRenewalDate && service.nextRenewalDate <= limit) {
      entries.push({ ...base, kind: "renewal", date: service.nextRenewalDate,
        overdue: service.nextRenewalDate < today, daysLeft: Math.ceil((day(service.nextRenewalDate) - day(today)) / DAY_MS) });
    }
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/** What gets charged in the next 7 days if nothing changes: ending trials plus undecided renewals. */
export function moneyAtRisk(services: Service[], statuses: Status[], today: string): Record<string, Decimal> {
  const byId = new Map(statuses.map((s) => [s.id, s]));
  const limit = offsetDate(today, 7);
  const totals: Record<string, Decimal> = {};
  const add = (currency: string, amount: Decimal) => {
    totals[currency] = (totals[currency] ?? new Decimal(0)).plus(amount);
  };
  for (const service of services) {
    const status = byId.get(service.statusId);
    if (!billable(status)) continue;
    if (service.hasTrial && status?.kind === "trial" && service.cancelBy && service.cancelBy <= limit) {
      add(service.currency, monthlyCost(service.priceAfterTrial ?? service.cost, service.billingCycle));
    } else if (service.nextRenewalDate && service.nextRenewalDate <= limit && ["Cancel", "Undecided"].includes(service.renewalDecision)) {
      add(service.currency, monthlyCost(service.cost, service.billingCycle));
    }
  }
  return totals;
}

/** Trials whose cancel-by date has passed without a Keep decision or a cancelled status. */
export function overdueTrialDeadlines(services: Service[], statuses: Status[], today: string): Service[] {
  const byId = new Map(statuses.map((s) => [s.id, s]));
  return services.filter((service) => {
    const status = byId.get(service.statusId);
    return service.hasTrial && service.cancelBy && service.cancelBy < today &&
      billable(status) && service.renewalDecision !== "Keep";
  });
}
