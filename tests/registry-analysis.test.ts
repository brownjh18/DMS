import { describe, expect, it } from "vitest";
import {
  buildRegistryAnalysis,
  buildRegistryReport,
  isRegistryPeriod,
  registryPeriodRange,
  type RegistryContactLike,
} from "@/lib/registry-analysis";

const asOf = new Date("2024-01-10T12:00:00.000Z");

const contacts: RegistryContactLike[] = [
  { id: "c1", name: "Ada", contact: "+256700000001", residence: "Kampala", church: "Grace Church", gender: "MALE", createdAt: "2024-01-09T10:00:00.000Z" },
  { id: "c2", name: "Brenda", contact: "brenda@example.com", residence: "Entebbe", church: "Grace Church", gender: "FEMALE", createdAt: "2024-01-10T08:00:00.000Z" },
  { id: "c3", name: "Charles", contact: "+256700000003", residence: "Kampala", church: "Hope Church", gender: "MALE", createdAt: "2024-01-03T09:00:00.000Z" },
  { id: "c4", name: "Diana", contact: "+256700000004", residence: "Kampala", church: "Grace Church", gender: "FEMALE", createdAt: "2023-12-20T09:00:00.000Z" },
  { id: "c5", name: "Edward", contact: "+256700000005", residence: "Entebbe", church: "Hope Church", gender: "OTHER", createdAt: "2023-12-15T09:00:00.000Z" },
];

describe("registry period ranges", () => {
  it("validates known period names", () => {
    expect(isRegistryPeriod("weekly")).toBe(true);
    expect(isRegistryPeriod("all")).toBe(true);
    expect(isRegistryPeriod("daily")).toBe(false);
    expect(isRegistryPeriod(null)).toBe(false);
  });

  it("computes a Monday-to-Monday weekly window", () => {
    const range = registryPeriodRange("weekly", asOf);
    expect(range.start.toISOString()).toBe("2024-01-08T00:00:00.000Z");
    expect(range.end.toISOString()).toBe("2024-01-15T00:00:00.000Z");
    expect(range.label).toBe("Week of 08 Jan 2024");
  });

  it("computes calendar month, quarter, and year windows in UTC", () => {
    expect(registryPeriodRange("monthly", asOf).start.toISOString()).toBe("2024-01-01T00:00:00.000Z");
    expect(registryPeriodRange("monthly", asOf).end.toISOString()).toBe("2024-02-01T00:00:00.000Z");
    expect(registryPeriodRange("quarterly", asOf).label).toBe("Q1 2024");
    expect(registryPeriodRange("quarterly", asOf).end.toISOString()).toBe("2024-04-01T00:00:00.000Z");
    const q4 = registryPeriodRange("quarterly", new Date("2024-11-05T00:00:00.000Z"));
    expect(q4.label).toBe("Q4 2024");
    expect(q4.start.toISOString()).toBe("2024-10-01T00:00:00.000Z");
    expect(registryPeriodRange("annual", asOf).start.toISOString()).toBe("2024-01-01T00:00:00.000Z");
    expect(registryPeriodRange("annual", asOf).end.toISOString()).toBe("2025-01-01T00:00:00.000Z");
  });

  it("covers all records up to the report day for the all-time period", () => {
    const range = registryPeriodRange("all", asOf);
    expect(range.start.toISOString()).toBe("1970-01-01T00:00:00.000Z");
    expect(range.end.toISOString()).toBe("2024-01-11T00:00:00.000Z");
    expect(range.label).toBe("All time");
  });
});

describe("buildRegistryAnalysis", () => {
  it("counts new contacts, previous period, and growth for a weekly view", () => {
    const analysis = buildRegistryAnalysis(contacts, { period: "weekly", asOf });
    expect(analysis.total).toBe(5);
    expect(analysis.newInPeriod).toBe(2);
    expect(analysis.previousNew).toBe(1);
    expect(analysis.growthPercent).toBe(100);
    expect(analysis.genderPeriod).toEqual({ MALE: 1, FEMALE: 1, OTHER: 0 });
    expect(analysis.timeline.map((bucket) => bucket.total)).toEqual([0, 1, 1, 0, 0, 0, 0]);
    expect(analysis.timeline.map((bucket) => bucket.label)).toEqual(["Mon 8", "Tue 9", "Wed 10", "Thu 11", "Fri 12", "Sat 13", "Sun 14"]);
  });

  it("computes monthly growth and weekly timeline buckets", () => {
    const analysis = buildRegistryAnalysis(contacts, { period: "monthly", asOf });
    expect(analysis.newInPeriod).toBe(3);
    expect(analysis.previousNew).toBe(2);
    expect(analysis.growthPercent).toBe(50);
    expect(analysis.periodLabel).toBe("January 2024");
    expect(analysis.timeline.map((bucket) => bucket.total)).toEqual([1, 2, 0, 0, 0]);
    expect(analysis.timeline.map((bucket) => bucket.label)).toEqual([
      "Week 1 (1-7)",
      "Week 2 (8-14)",
      "Week 3 (15-21)",
      "Week 4 (22-28)",
      "Week 5 (29-31)",
    ]);
  });

  it("groups gender, church, and residence totals for all time", () => {
    const analysis = buildRegistryAnalysis(contacts, { period: "all", asOf });
    expect(analysis.newInPeriod).toBe(5);
    expect(analysis.previousNew).toBeNull();
    expect(analysis.growthPercent).toBeNull();
    expect(analysis.genderTotals).toEqual({ MALE: 2, FEMALE: 2, OTHER: 1 });
    expect(analysis.churches).toEqual([
      { name: "Grace Church", total: 3, period: 3 },
      { name: "Hope Church", total: 2, period: 2 },
    ]);
    expect(analysis.residences).toEqual([
      { name: "Kampala", total: 3, period: 3 },
      { name: "Entebbe", total: 2, period: 2 },
    ]);
    expect(analysis.timeline.map((bucket) => [bucket.label, bucket.total])).toEqual([["2023", 2], ["2024", 3]]);
    expect(analysis.contacts.map((contact) => contact.name)).toEqual(["Ada", "Brenda", "Charles", "Diana", "Edward"]);
  });

  it("handles an empty contact book without dividing by zero", () => {
    const analysis = buildRegistryAnalysis([], { period: "quarterly", asOf });
    expect(analysis.total).toBe(0);
    expect(analysis.newInPeriod).toBe(0);
    expect(analysis.previousNew).toBe(0);
    expect(analysis.growthPercent).toBe(0);
    expect(analysis.timeline.map((bucket) => bucket.label)).toEqual(["Jan 2024", "Feb 2024", "Mar 2024"]);
    expect(analysis.churches).toEqual([]);
  });
});

describe("buildRegistryReport", () => {
  it("builds PDF blocks and Excel sheets with the selected period", () => {
    const report = buildRegistryReport(contacts, { period: "monthly", asOf });
    expect(report.title).toBe("Church registry contact book");
    expect(report.filenameBase).toBe("church-registry-monthly-2024-01-10");
    expect(report.blocks.some((block) => block.type === "heading" && block.text === "Analysis")).toBe(true);
    expect(report.blocks.some((block) => block.type === "heading" && block.text === "Gender analysis")).toBe(true);
    expect(report.sheets.map((sheet) => sheet.name)).toEqual([
      "Summary",
      "Period analysis",
      "Gender analysis",
      "By church",
      "By residence",
      "Contacts",
    ]);
    const summary = report.sheets[0].rows;
    expect(summary.find((row) => row.metric === "Reporting period")?.value).toBe("Monthly (January 2024)");
    expect(summary.find((row) => row.metric === "New this period")?.value).toBe(3);
    expect(summary.find((row) => row.metric === "Growth")?.value).toBe("+50%");
    expect(report.sheets[5].rows).toHaveLength(5);
  });
});
