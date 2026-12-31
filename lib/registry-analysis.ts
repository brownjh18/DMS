import type { ExportSheet } from "@/lib/excel";
import type { PdfBlock, PdfColumn } from "@/lib/pdf";
import type { ReportDocument } from "@/lib/reports";

export const REGISTRY_PERIODS = ["weekly", "monthly", "quarterly", "annual", "all"] as const;
export type RegistryPeriod = (typeof REGISTRY_PERIODS)[number];

export const REGISTRY_PERIOD_LABELS: Record<RegistryPeriod, string> = {
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  annual: "Annual",
  all: "All time",
};

export type RegistryGender = "MALE" | "FEMALE" | "OTHER";
export type RegistryGenderLabels = Record<RegistryGender, string>;
export const REGISTRY_GENDER_LABELS: RegistryGenderLabels = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };
const GENDERS: RegistryGender[] = ["MALE", "FEMALE", "OTHER"];

export type RegistryContactLike = {
  id: string;
  name: string;
  contact: string;
  residence: string;
  church: string;
  gender: RegistryGender;
  notes?: string | null;
  createdAt: Date | string;
  updatedAt?: Date | string;
};

export type RegistryAnalysis = {
  period: RegistryPeriod;
  periodLabel: string;
  rangeLabel: string;
  currentStart: string;
  currentEnd: string;
  total: number;
  newInPeriod: number;
  previousNew: number | null;
  growthPercent: number | null;
  genderTotals: Record<RegistryGender, number>;
  genderPeriod: Record<RegistryGender, number>;
  timeline: { label: string; total: number; male: number; female: number; other: number }[];
  churches: { name: string; total: number; period: number }[];
  residences: { name: string; total: number; period: number }[];
  contacts: RegistryContactLike[];
};

export function isRegistryPeriod(value: string | null | undefined): value is RegistryPeriod {
  return Boolean(value && (REGISTRY_PERIODS as readonly string[]).includes(value));
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

function toDate(value: Date | string) {
  return typeof value === "string" ? new Date(value) : value;
}
function dayStart(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 86_400_000);
}
function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}
function formatDay(date: Date) {
  return `${String(date.getUTCDate()).padStart(2, "0")} ${SHORT_MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

type Range = { start: Date; end: Date; label: string };

/** Calendar range (UTC, end exclusive) containing `asOf` for the chosen period. */
export function registryPeriodRange(period: RegistryPeriod, asOf: Date): Range {
  const year = asOf.getUTCFullYear();
  const month = asOf.getUTCMonth();
  if (period === "weekly") {
    const day = dayStart(asOf);
    const offset = (day.getUTCDay() + 6) % 7;
    const start = addDays(day, -offset);
    return { start, end: addDays(start, 7), label: `Week of ${formatDay(start)}` };
  }
  if (period === "monthly") {
    return { start: new Date(Date.UTC(year, month, 1)), end: new Date(Date.UTC(year, month + 1, 1)), label: `${MONTH_NAMES[month]} ${year}` };
  }
  if (period === "quarterly") {
    const quarterStart = Math.floor(month / 3) * 3;
    return {
      start: new Date(Date.UTC(year, quarterStart, 1)),
      end: new Date(Date.UTC(year, quarterStart + 3, 1)),
      label: `Q${Math.floor(month / 3) + 1} ${year}`,
    };
  }
  if (period === "annual") {
    return { start: new Date(Date.UTC(year, 0, 1)), end: new Date(Date.UTC(year + 1, 0, 1)), label: String(year) };
  }
  return { start: new Date(Date.UTC(1970, 0, 1)), end: addDays(dayStart(asOf), 1), label: "All time" };
}

function previousRange(period: RegistryPeriod, range: Range): Range | null {
  if (period === "all") return null;
  const { start } = range;
  if (period === "weekly") return { start: addDays(start, -7), end: start, label: "" };
  if (period === "annual") return { start: new Date(Date.UTC(start.getUTCFullYear() - 1, 0, 1)), end: start, label: "" };
  if (period === "monthly") return { start: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1)), end: start, label: "" };
  return { start: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 3, 1)), end: start, label: "" };
}

function rangeLabel(range: Range) {
  return `${formatDay(range.start)} - ${formatDay(addDays(range.end, -1))} (UTC)`;
}

function buildBuckets(period: RegistryPeriod, range: Range, asOf: Date, contacts: readonly RegistryContactLike[]): { label: string; start: Date; end: Date }[] {
  const buckets: { label: string; start: Date; end: Date }[] = [];
  const { start } = range;
  if (period === "weekly") {
    for (let index = 0; index < 7; index += 1) {
      const day = addDays(start, index);
      buckets.push({ label: `${DAY_NAMES[day.getUTCDay()].slice(0, 3)} ${day.getUTCDate()}`, start: day, end: addDays(day, 1) });
    }
    return buckets;
  }
  if (period === "monthly") {
    const year = start.getUTCFullYear();
    const month = start.getUTCMonth();
    const totalDays = daysInMonth(year, month);
    for (let first = 1, week = 1; first <= totalDays; first += 7, week += 1) {
      const last = Math.min(first + 6, totalDays);
      buckets.push({
        label: `Week ${week} (${first}-${last})`,
        start: new Date(Date.UTC(year, month, first)),
        end: new Date(Date.UTC(year, month, last + 1)),
      });
    }
    return buckets;
  }
  if (period === "quarterly" || period === "annual") {
    const count = period === "quarterly" ? 3 : 12;
    for (let index = 0; index < count; index += 1) {
      const month = start.getUTCMonth() + index;
      const bucketStart = new Date(Date.UTC(start.getUTCFullYear(), month, 1));
      buckets.push({
        label: period === "quarterly" ? `${SHORT_MONTHS[bucketStart.getUTCMonth()]} ${bucketStart.getUTCFullYear()}` : SHORT_MONTHS[bucketStart.getUTCMonth()],
        start: bucketStart,
        end: new Date(Date.UTC(bucketStart.getUTCFullYear(), bucketStart.getUTCMonth() + 1, 1)),
      });
    }
    return buckets;
  }
  const asOfYear = asOf.getUTCFullYear();
  const years = contacts.map((contact) => toDate(contact.createdAt).getUTCFullYear()).filter((year) => Number.isFinite(year));
  const earliest = Math.min(asOfYear, ...(years.length ? years : [asOfYear]));
  const firstYear = Math.max(earliest, asOfYear - 9);
  for (let year = firstYear; year <= asOfYear; year += 1) {
    buckets.push({ label: String(year), start: new Date(Date.UTC(year, 0, 1)), end: new Date(Date.UTC(year + 1, 0, 1)) });
  }
  return buckets;
}

function percentChange(previous: number | null, current: number): number | null {
  if (previous === null) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function increment(map: Record<RegistryGender, number>, gender: RegistryGender) {
  map[gender] += 1;
}

export function buildRegistryAnalysis(contacts: readonly RegistryContactLike[], options: { period: RegistryPeriod; asOf: Date }): RegistryAnalysis {
  const { period, asOf } = options;
  const range = registryPeriodRange(period, asOf);
  const previous = previousRange(period, range);
  const inRange = (time: number, target: Range | null) => Boolean(target && time >= target.start.getTime() && time < target.end.getTime());

  const genderTotals: Record<RegistryGender, number> = { MALE: 0, FEMALE: 0, OTHER: 0 };
  const genderPeriod: Record<RegistryGender, number> = { MALE: 0, FEMALE: 0, OTHER: 0 };
  const churchMap = new Map<string, { name: string; total: number; period: number }>();
  const residenceMap = new Map<string, { name: string; total: number; period: number }>();
  const buckets = buildBuckets(period, range, asOf, contacts);
  const timeline = buckets.map((bucket) => ({ label: bucket.label, total: 0, male: 0, female: 0, other: 0 }));

  let newInPeriod = 0;
  let previousNew = previous ? 0 : null;

  for (const contact of contacts) {
    const time = toDate(contact.createdAt).getTime();
    if (!Number.isFinite(time)) continue;
    const isCurrent = inRange(time, range);
    const isPrevious = inRange(time, previous);
    if (isCurrent) newInPeriod += 1;
    if (isPrevious) previousNew = (previousNew ?? 0) + 1;

    increment(genderTotals, contact.gender);
    if (isCurrent) increment(genderPeriod, contact.gender);

    const church = churchMap.get(contact.church) ?? { name: contact.church, total: 0, period: 0 };
    church.total += 1;
    if (isCurrent) church.period += 1;
    churchMap.set(contact.church, church);

    const residence = residenceMap.get(contact.residence) ?? { name: contact.residence, total: 0, period: 0 };
    residence.total += 1;
    if (isCurrent) residence.period += 1;
    residenceMap.set(contact.residence, residence);

    const bucketIndex = buckets.findIndex((bucket) => time >= bucket.start.getTime() && time < bucket.end.getTime());
    if (bucketIndex >= 0) {
      const entry = timeline[bucketIndex];
      entry.total += 1;
      if (contact.gender === "MALE") entry.male += 1;
      else if (contact.gender === "FEMALE") entry.female += 1;
      else entry.other += 1;
    }
  }

  const sortGroups = (map: Map<string, { name: string; total: number; period: number }>) =>
    [...map.values()].sort((a, b) => b.total - a.total || b.period - a.period || a.name.localeCompare(b.name));

  return {
    period,
    periodLabel: range.label,
    rangeLabel: rangeLabel(range),
    currentStart: range.start.toISOString(),
    currentEnd: range.end.toISOString(),
    total: contacts.length,
    newInPeriod,
    previousNew,
    growthPercent: percentChange(previousNew, newInPeriod),
    genderTotals,
    genderPeriod,
    timeline,
    churches: sortGroups(churchMap),
    residences: sortGroups(residenceMap),
    contacts: [...contacts].sort((a, b) => a.name.localeCompare(b.name) || a.createdAt.toString().localeCompare(b.createdAt.toString())),
  };
}

function column(header: string, width: number, align?: "left" | "right"): PdfColumn {
  return { header, width, align };
}

function dateOnly(value: Date | string | null | undefined) {
  if (!value) return "-";
  const date = toDate(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toISOString().slice(0, 10);
}

function shortGender(gender: RegistryGender) {
  return REGISTRY_GENDER_LABELS[gender];
}

function growthLabel(analysis: RegistryAnalysis) {
  if (analysis.previousNew === null) return "n/a";
  if (analysis.growthPercent === null) return analysis.newInPeriod > 0 ? "New activity" : "n/a";
  return `${analysis.growthPercent >= 0 ? "+" : ""}${analysis.growthPercent}%`;
}

export function buildRegistryReport(contacts: readonly RegistryContactLike[], options: { period: RegistryPeriod; asOf: Date }): ReportDocument {
  const analysis = buildRegistryAnalysis(contacts, options);
  const change = analysis.previousNew === null ? "n/a" : `${analysis.newInPeriod - analysis.previousNew >= 0 ? "+" : ""}${analysis.newInPeriod - analysis.previousNew}`;
  const topChurch = analysis.churches[0];
  const topResidence = analysis.residences[0];
  const peak = [...analysis.timeline].sort((a, b) => b.total - a.total).find((bucket) => bucket.total > 0);
  const male = analysis.genderTotals.MALE;
  const female = analysis.genderTotals.FEMALE;
  const other = analysis.genderTotals.OTHER;

  const analysisText = [
    `${REGISTRY_PERIOD_LABELS[analysis.period]} window: ${analysis.periodLabel} (${analysis.rangeLabel}). ${analysis.newInPeriod} new contact${analysis.newInPeriod === 1 ? " was" : "s were"} registered during this period${analysis.previousNew === null ? "." : `, compared with ${analysis.previousNew} in the previous period (change ${change}, growth ${growthLabel(analysis)}).`}`,
    `The contact book holds ${analysis.total} contact${analysis.total === 1 ? "" : "s"} in total. Gender split across all records: ${male} male (${analysis.total ? Math.round((male / analysis.total) * 1000) / 10 : 0}%), ${female} female (${analysis.total ? Math.round((female / analysis.total) * 1000) / 10 : 0}%), and ${other} other (${analysis.total ? Math.round((other / analysis.total) * 1000) / 10 : 0}%).`,
    topChurch ? `The largest church group is ${topChurch.name} with ${topChurch.total} contact${topChurch.total === 1 ? "" : "s"} (${topChurch.period} new this period).` : "No church groups have been recorded yet.",
    topResidence ? `The most common place of residence is ${topResidence.name} with ${topResidence.total} contact${topResidence.total === 1 ? "" : "s"} (${topResidence.period} new this period).` : "",
    peak ? `The busiest interval in this period was ${peak.label} with ${peak.total} new contact${peak.total === 1 ? "" : "s"}.` : "No contacts were registered inside the selected period.",
  ].filter(Boolean).join("\n\n");

  const blocks: PdfBlock[] = [
    { type: "keyValues", items: [
      { label: "Reporting period", value: `${REGISTRY_PERIOD_LABELS[analysis.period]} - ${analysis.periodLabel}` },
      { label: "Total contacts", value: String(analysis.total) },
      { label: "New this period", value: String(analysis.newInPeriod) },
      { label: "Previous period", value: analysis.previousNew === null ? "n/a" : String(analysis.previousNew) },
      { label: "Change", value: `${change} (${growthLabel(analysis)})` },
      { label: "Date range", value: analysis.rangeLabel },
    ] },
    { type: "heading", text: "Analysis" },
    { type: "paragraph", text: analysisText },
    { type: "heading", text: `Activity by interval - ${REGISTRY_PERIOD_LABELS[analysis.period].toLowerCase()} view` },
    { type: "table", columns: [column("Interval", 220), column("New contacts", 75, "right"), column("Male", 55, "right"), column("Female", 55, "right"), column("Other", 55, "right")],
      rows: analysis.timeline.map((bucket) => [bucket.label, String(bucket.total), String(bucket.male), String(bucket.female), String(bucket.other)]) },
    { type: "heading", text: "Gender analysis" },
    { type: "table", columns: [column("Gender", 220), column("All contacts", 75, "right"), column("New this period", 75, "right")],
      rows: GENDERS.map((gender) => [shortGender(gender), String(analysis.genderTotals[gender]), String(analysis.genderPeriod[gender])]) },
    { type: "heading", text: "Contacts by church" },
    { type: "table", columns: [column("Church", 300), column("Total", 70, "right"), column("New this period", 80, "right")],
      rows: analysis.churches.map((church) => [church.name, String(church.total), String(church.period)]) },
    { type: "heading", text: "Contacts by place of residence" },
    { type: "table", columns: [column("Place of residence", 300), column("Total", 70, "right"), column("New this period", 80, "right")],
      rows: analysis.residences.map((residence) => [residence.name, String(residence.total), String(residence.period)]) },
    { type: "heading", text: "Registered contacts" },
    { type: "table", columns: [
      column("Name", 100), column("Contact", 82), column("Place of residence", 98), column("Church", 82), column("Gender", 38), column("Registered", 52),
    ], rows: analysis.contacts.map((contact) => [
      contact.name, contact.contact, contact.residence, contact.church, shortGender(contact.gender), dateOnly(contact.createdAt),
    ]) },
  ];

  const summaryRows = [
    { metric: "Report", value: "Church registry contact book" },
    { metric: "Reporting period", value: `${REGISTRY_PERIOD_LABELS[analysis.period]} (${analysis.periodLabel})` },
    { metric: "Date range (UTC)", value: analysis.rangeLabel },
    { metric: "Total contacts", value: analysis.total },
    { metric: "New this period", value: analysis.newInPeriod },
    { metric: "Previous period", value: analysis.previousNew === null ? "n/a" : analysis.previousNew },
    { metric: "Change", value: change },
    { metric: "Growth", value: growthLabel(analysis) },
    { metric: "Male (all / new)", value: `${analysis.genderTotals.MALE} / ${analysis.genderPeriod.MALE}` },
    { metric: "Female (all / new)", value: `${analysis.genderTotals.FEMALE} / ${analysis.genderPeriod.FEMALE}` },
    { metric: "Other (all / new)", value: `${analysis.genderTotals.OTHER} / ${analysis.genderPeriod.OTHER}` },
  ];

  const sheets: ExportSheet[] = [
    { name: "Summary", columns: [{ key: "metric", header: "Metric" }, { key: "value", header: "Value" }], rows: summaryRows },
    { name: "Period analysis", columns: [
      { key: "interval", header: "Interval" }, { key: "total", header: "New contacts" }, { key: "male", header: "Male" },
      { key: "female", header: "Female" }, { key: "other", header: "Other" },
    ], rows: analysis.timeline.map((bucket) => ({ interval: bucket.label, total: bucket.total, male: bucket.male, female: bucket.female, other: bucket.other })) },
    { name: "Gender analysis", columns: [{ key: "gender", header: "Gender" }, { key: "total", header: "All contacts" }, { key: "period", header: "New this period" }],
      rows: GENDERS.map((gender) => ({ gender: shortGender(gender), total: analysis.genderTotals[gender], period: analysis.genderPeriod[gender] })) },
    { name: "By church", columns: [{ key: "church", header: "Church" }, { key: "total", header: "Total" }, { key: "period", header: "New this period" }],
      rows: analysis.churches.map((church) => ({ church: church.name, total: church.total, period: church.period })) },
    { name: "By residence", columns: [{ key: "residence", header: "Place of residence" }, { key: "total", header: "Total" }, { key: "period", header: "New this period" }],
      rows: analysis.residences.map((residence) => ({ residence: residence.name, total: residence.total, period: residence.period })) },
    { name: "Contacts", columns: [
      { key: "name", header: "Name" }, { key: "contact", header: "Contact" }, { key: "residence", header: "Place of residence" },
      { key: "church", header: "Church" }, { key: "gender", header: "Gender" }, { key: "notes", header: "Notes", width: 32 },
      { key: "registered", header: "Registered" }, { key: "updated", header: "Updated" },
    ], rows: analysis.contacts.map((contact) => ({
      name: contact.name, contact: contact.contact, residence: contact.residence, church: contact.church,
      gender: shortGender(contact.gender), notes: contact.notes || "", registered: dateOnly(contact.createdAt), updated: dateOnly(contact.updatedAt ?? contact.createdAt),
    })) },
  ];

  return {
    title: "Church registry contact book",
    subtitle: `${REGISTRY_PERIOD_LABELS[analysis.period]} analysis - ${analysis.periodLabel}`,
    filenameBase: `church-registry-${analysis.period}-${options.asOf.toISOString().slice(0, 10)}`,
    blocks,
    sheets,
  };
}
