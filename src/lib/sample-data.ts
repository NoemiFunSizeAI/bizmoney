import { statusKinds, type Snapshot } from "./model";

// Illustrative fixtures shared by the database seed and the password-free demo.
type Sample = {
  name: string; website: string | null; category: string; status: string;
  cost: string; cycle?: "annual" | "one-time"; trialDays?: number;
  afterTrial?: string; tags: string[];
};

export const samples: Sample[] = [
  { name: "ChatGPT", website: "https://chatgpt.com", category: "LLMs", status: "Active", cost: "20", tags: ["Reyes Business Advisory", "Unlocked AI"] },
  { name: "Claude", website: "https://claude.ai", category: "LLMs", status: "Active", cost: "20", tags: ["Unlocked AI"] },
  { name: "Canva", website: "https://canva.com", category: "Creative", status: "Active", cost: "120", cycle: "annual", tags: ["Personal brand"] },
  { name: "Runway", website: "https://runwayml.com", category: "Video", status: "Trial", cost: "0", trialDays: 5, afterTrial: "15", tags: ["Unlocked AI"] },
  { name: "ElevenLabs", website: "https://elevenlabs.io", category: "Voice", status: "Trial", cost: "0", trialDays: 9, afterTrial: "22", tags: ["Personal brand"] },
  { name: "Vercel", website: "https://vercel.com", category: "Hosting", status: "Active", cost: "0", tags: ["Unlocked AI"] },
  { name: "Zapier", website: "https://zapier.com", category: "Automation", status: "Cancelled", cost: "29", tags: ["Reyes Business Advisory"] },
  { name: "Notion", website: "https://notion.so", category: "Productivity", status: "Paused", cost: "12", tags: ["Lakeshore"] },
  { name: "Google Workspace", website: "https://workspace.google.com", category: "Productivity", status: "Active", cost: "14", tags: ["Reyes Business Advisory", "Lakeshore"] },
  { name: "BizMoney", website: null, category: "Other", status: "Active", cost: "0", tags: ["Reyes Business Advisory"] },
  { name: "Make", website: "https://make.com", category: "Automation", status: "Cancel pending", cost: "9", tags: ["Unlocked AI"] },
  { name: "Affinity", website: "https://affinity.serif.com", category: "Creative", status: "Active", cost: "69", cycle: "one-time", tags: ["Personal brand"] },
  { name: "Descript", website: "https://descript.com", category: "Voice", status: "Trial", cost: "0", trialDays: 60, afterTrial: "24", tags: ["Personal brand"] },
  { name: "Gamma", website: "https://gamma.app", category: "Productivity", status: "Trial", cost: "0", trialDays: 90, afterTrial: "15", tags: ["Unlocked AI"] },
];

export function demoServices() {
  const today = new Date();
  const date = (offset: number) => {
    const value = new Date(today);
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  };
  return samples.map((sample, index) => ({
    id: `demo-${index}`,
    name: sample.name,
    category: sample.category,
    status: sample.status,
    cost: sample.cost,
    currency: "USD",
    billingCycle: sample.cycle ?? "monthly" as const,
    includeInMonthlyTotal: !["Paused", "Cancelled"].includes(sample.status),
    hasTrial: Boolean(sample.trialDays),
    trialEnd: sample.trialDays ? date(sample.trialDays) : null,
    cancelBy: sample.trialDays ? date(sample.trialDays - 2) : null,
    priceAfterTrial: sample.afterTrial ?? null,
  })).sort((a, b) => a.name.localeCompare(b.name));
}

export function createDemoSnapshot(): Snapshot { return buildDemoSnapshot(); }
export function restoreDemoSnapshot(): Snapshot { return buildDemoSnapshot(); }

// Saves made before a sample was added contain only legacy names; top those up once.
const LEGACY_SAMPLE_NAMES = [
  "ChatGPT", "Claude", "Canva", "Runway", "ElevenLabs", "Vercel", "Zapier",
  "Notion", "Google Workspace", "BizMoney", "Make", "Affinity",
];

export function migrateDemoSnapshot(snapshot: Snapshot): Snapshot {
  if (!snapshot.services.length ||
      !snapshot.services.every((service) => LEGACY_SAMPLE_NAMES.includes(service.name))) return snapshot;
  const fresh = buildDemoSnapshot();
  const missing = fresh.services.filter((service) => !snapshot.services.some((existing) => existing.id === service.id));
  return missing.length ? { ...snapshot, services: [...snapshot.services, ...missing] } : snapshot;
}

function buildDemoSnapshot(): Snapshot {
  const id = (group: number, index: number) => `b120000${group}-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
  // Service IDs use group 9 so they never collide with lookup IDs.
  const categories = [
    ["LLMs", "#2563eb"], ["Creative", "#b45309"], ["Video", "#b91c1c"],
    ["Voice", "#0f766e"], ["Hosting", "#475569"], ["Automation", "#0369a1"],
    ["Productivity", "#4d7c0f"], ["Other", "#57534e"],
  ].map(([name, color], sortOrder) => ({ id: id(1, sortOrder), name, color, sortOrder }));
  const statuses = ["Active", "Trial", "Paused", "Cancel pending", "Cancelled"].map((name, sortOrder) => ({
    id: id(2, sortOrder), name, sortOrder, kind: statusKinds[sortOrder],
    includeInMonthlyTotal: !["Paused", "Cancelled"].includes(name),
  }));
  const businessTags = ["Reyes Business Advisory", "Lakeshore", "Unlocked AI", "Personal brand"].map((name, sortOrder) => ({
    id: id(3, sortOrder), name, sortOrder,
  }));
  const today = new Date();
  const date = (offset: number) => {
    const value = new Date(today);
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  };
  return {
    categories, statuses, businessTags,
    services: samples.map((sample, index) => ({
      id: id(9, index), name: sample.name, website: sample.website, logoUrl: null,
      planName: ["Plus", "Pro", "Pro", "Standard trial", "Creator trial", "Hobby", "Professional", "Plus", "Business Starter", "Free", "Core", "Universal license", "Standard trial", "Pro"][index] ?? null,
      cost: sample.cost, currency: "USD", billingCycle: sample.cycle ?? "monthly",
      startDate: date(-30), paymentMethodNickname: "Business Visa", loginEmail: null,
      notes: "Illustrative sample data. Edit this service to try BizMoney.",
      categoryId: categories.find((c) => c.name === sample.category)!.id,
      statusId: statuses.find((s) => s.name === sample.status)!.id,
      hasTrial: Boolean(sample.trialDays), trialStart: sample.trialDays ? date(-2) : null,
      trialEnd: sample.trialDays ? date(sample.trialDays) : null,
      cancelBy: sample.trialDays ? date(sample.trialDays - 2) : null,
      priceAfterTrial: sample.afterTrial ?? null,
      nextRenewalDate: ["Cancelled", "Paused"].includes(sample.status) || sample.cycle === "one-time"
        ? null : date(sample.trialDays ?? (sample.cycle === "annual" ? 335 : 12 + index)),
      renewalDecision: sample.status === "Cancel pending" ? "Cancel" : "Undecided",
      decisionNote: null, decidedOn: null,
      valueRating: index < 2 || index === 8 ? "Vital" : index === 2 || index === 11 ? "Nice to have" : "Review it",
      businessTagIds: sample.tags.map((name) => businessTags.find((tag) => tag.name === name)!.id),
    })),
  };
}
