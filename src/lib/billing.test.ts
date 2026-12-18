import assert from "node:assert/strict";
import { test } from "node:test";
import { monthlyCost, monthlyTotals } from "./billing";

test("normalizes actual billing cycles without rounding annual costs early", () => {
  assert.equal(monthlyCost("20.50", "monthly").toString(), "20.5");
  assert.equal(monthlyCost("120", "annual").toString(), "10");
  assert.equal(monthlyCost("69", "one-time").toString(), "0");
  const totals = monthlyTotals(Array.from({ length: 3 }, () => ({
    cost: "100", billingCycle: "annual" as const, currency: "USD", includeInMonthlyTotal: true,
  })));
  assert.equal(totals.USD.toFixed(2), "25.00");
});

test("excludes statuses by database behavior and keeps currencies separate", () => {
  const totals = monthlyTotals([
    { cost: "20", billingCycle: "monthly", currency: "USD", includeInMonthlyTotal: true },
    { cost: "120", billingCycle: "annual", currency: "USD", includeInMonthlyTotal: true },
    { cost: "29", billingCycle: "monthly", currency: "USD", includeInMonthlyTotal: false },
    { cost: "12", billingCycle: "monthly", currency: "USD", includeInMonthlyTotal: false },
    { cost: "69", billingCycle: "one-time", currency: "USD", includeInMonthlyTotal: true },
    { cost: "0", billingCycle: "monthly", currency: "USD", includeInMonthlyTotal: true },
    { cost: "8", billingCycle: "monthly", currency: "EUR", includeInMonthlyTotal: true },
  ]);
  assert.equal(totals.USD.toString(), "30");
  assert.equal(totals.EUR.toString(), "8");
  assert.deepEqual(monthlyTotals([]), {});
});

test("rejects invalid money instead of silently poisoning totals", () => {
  for (const cost of ["-1", "NaN", "Infinity", "invalid"]) {
    assert.throws(() => monthlyCost(cost, "monthly"));
  }
});
