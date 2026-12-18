import Decimal from "decimal.js";

type BillingCycle = "monthly" | "annual" | "one-time";

/** Normalized recurring cost. Round only for display, never before summing. */
export function monthlyCost(cost: string, cycle: BillingCycle): Decimal {
  const amount = new Decimal(cost);
  if (!amount.isFinite() || amount.isNegative()) {
    throw new Error("Cost must be a finite, nonnegative amount.");
  }
  switch (cycle) {
    case "monthly": return amount;
    case "annual": return amount.dividedBy(12);
    case "one-time": return new Decimal(0);
    default: throw new Error("Unknown billing cycle.");
  }
}

export function monthlyTotals(
  services: ReadonlyArray<{
    cost: string; billingCycle: BillingCycle; currency: string; includeInMonthlyTotal: boolean;
  }>,
): Record<string, Decimal> {
  const totals: Record<string, Decimal> = {};
  for (const service of services) {
    const previous = totals[service.currency] ?? new Decimal(0);
    totals[service.currency] = service.includeInMonthlyTotal
      ? previous.plus(monthlyCost(service.cost, service.billingCycle))
      : previous;
  }
  return totals;
}

export function formatMoney(amount: Decimal | string, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    new Decimal(amount).toNumber(),
  );
}
