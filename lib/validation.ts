import { z } from "zod";
import { WEEKDAYS } from "@/lib/timetable";

export const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
export const passwordSchema = z.string().min(10, "Use at least 10 characters").max(128, "Use no more than 128 characters");
export const uuidSchema = z.string().uuid();
export const permissionSchema = z.enum(["VIEW_DEPARTMENT", "MANAGE_DEPARTMENT", "ASSIGN_PERSONNEL", "EDIT_PROGRAM", "APPROVE_PROGRAM", "PUBLISH_PROGRAM"]);
const departmentRoleSchema = z.enum(["LEADER", "CO_LEADER", "MEMBER"]);
const accountRoleSchema = z.enum(["CHURCH_ADMIN", "DEPARTMENT_LEADER", "MEMBER"]);

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });

const permissionListSchema = z
  .array(permissionSchema)
  .max(10)
  .transform((values) => [...new Set(values)]);

const userDepartmentSchema = z.object({
  departmentId: uuidSchema,
  role: departmentRoleSchema.default("MEMBER"),
  permissions: permissionListSchema.optional(),
});

export const userDepartmentsSchema = z
  .array(userDepartmentSchema)
  .max(20, "A person can belong to at most 20 departments")
  .refine((rows) => new Set(rows.map((row) => row.departmentId)).size === rows.length, "Each department can only be selected once");

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  phone: z.string().trim().max(40).optional(),
  role: accountRoleSchema.default("MEMBER"),
  departments: userDepartmentsSchema.optional(),
});
export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  role: accountRoleSchema.optional(),
  isActive: z.boolean().optional(),
  departments: userDepartmentsSchema.optional(),
}).refine((value) => Object.keys(value).length > 0, "No changes supplied");

const meetingTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM time");

export const departmentMeetingSchema = z.object({
  day: z.enum(WEEKDAYS),
  startTime: meetingTimeSchema,
  endTime: meetingTimeSchema.nullable().optional(),
  label: z.string().trim().max(80).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
}).refine((value) => !value.endTime || value.endTime > value.startTime, {
  message: "End time must be after the start time",
  path: ["endTime"],
});

export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(2000).optional(),
  vision: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(160).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex colour").default("#4f46e5"),
  isActive: z.boolean().default(true),
  meetings: z.array(departmentMeetingSchema).max(20, "Add no more than 20 meeting times").optional(),
});

export const memberSchema = z.object({
  userId: uuidSchema,
  role: departmentRoleSchema.default("MEMBER"),
  title: z.string().trim().max(100).optional(),
  reportsToId: uuidSchema.nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  permissions: permissionListSchema.optional(),
});
export const updateMemberSchema = z.object({
  role: departmentRoleSchema.optional(),
  title: z.string().trim().max(100).nullable().optional(),
  reportsToId: uuidSchema.nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  permissions: permissionListSchema.optional(),
});

export const programSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(3000).optional(),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid service date"),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM time"),
  location: z.string().trim().max(160).optional(),
  departmentId: uuidSchema.nullable().optional(),
});
export const updateProgramSchema = programSchema.partial().extend({ version: z.number().int().positive() });

export const programItemSchema = z.object({
  id: uuidSchema.optional(),
  title: z.string().trim().min(1).max(160),
  type: z.enum(["SONG", "SPEAKER", "PRAYER", "SCRIPTURE", "VIDEO", "ANNOUNCEMENT", "CUSTOM"]),
  content: z.string().max(10000).nullable().optional(),
  notes: z.string().max(3000).nullable().optional(),
  assignee: z.string().trim().max(120).nullable().optional(),
  durationMinutes: z.number().int().min(0).max(1440),
  freeshowShowId: z.string().trim().max(120).nullable().optional(),
});
export const programItemsSchema = z.object({
  version: z.number().int().positive(),
  items: z.array(programItemSchema).max(200),
});
export const programTransitionSchema = z.object({
  action: z.enum(["SUBMIT", "APPROVE", "REJECT", "RETURN", "PUBLISH", "ARCHIVE"]),
  version: z.number().int().positive(),
  note: z.string().trim().max(2000).optional(),
});
export const bridgeDeviceSchema = z.object({ name: z.string().trim().min(2).max(100) });

export const registryGenderSchema = z.enum(["MALE", "FEMALE", "OTHER"]);
export const registryContactSchema = z.object({
  name: z.string().trim().min(2, "Enter the contact's full name").max(120),
  contact: z.string().trim().min(3, "Enter a phone number or email address").max(120),
  residence: z.string().trim().min(2, "Enter the place of residence").max(160),
  church: z.string().trim().min(2, "Enter the church").max(120),
  gender: registryGenderSchema,
  notes: z.string().trim().max(1000).nullable().optional(),
});
export const updateRegistryContactSchema = registryContactSchema.partial().refine((value) => Object.keys(value).length > 0, "No changes supplied");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  email: emailSchema,
  phone: z.string().trim().max(40).optional().transform((value) => value || undefined),
  password: passwordSchema,
  departmentId: uuidSchema.nullable().optional(),
  message: z.string().trim().max(500).optional().transform((value) => value || undefined),
});

export const registrationReviewSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  note: z.string().trim().max(1000).optional(),
  role: accountRoleSchema.optional(),
  departmentId: uuidSchema.nullable().optional(),
  departmentRole: departmentRoleSchema.optional(),
});

export const REPORT_FORMATS = ["pdf", "xlsx"] as const;
export const reportFormatSchema = z.enum(REPORT_FORMATS);
