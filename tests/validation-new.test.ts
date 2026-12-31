import { describe, expect, it } from "vitest";
import {
  createUserSchema,
  memberSchema,
  registerSchema,
  registrationReviewSchema,
  registryContactSchema,
  reportFormatSchema,
  updateRegistryContactSchema,
} from "@/lib/validation";

const departmentId = "11111111-1111-4111-8111-111111111111";

describe("registration and review validation", () => {
  it("normalises registration input", () => {
    const parsed = registerSchema.parse({
      name: "  Grace Namutebi ",
      email: " Grace@Example.COM ",
      phone: "",
      password: "a-strong-password",
      departmentId,
      message: "  I sing in the choir ",
    });
    expect(parsed).toEqual({
      name: "Grace Namutebi",
      email: "grace@example.com",
      phone: undefined,
      password: "a-strong-password",
      departmentId,
      message: "I sing in the choir",
    });
  });

  it("rejects short registration passwords and invalid emails", () => {
    expect(registerSchema.safeParse({ name: "Grace", email: "grace@example.com", password: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "Grace", email: "not-an-email", password: "a-strong-password" }).success).toBe(false);
  });

  it("accepts approval with administrator overrides and rejection notes", () => {
    expect(registrationReviewSchema.parse({ action: "APPROVE" })).toEqual({ action: "APPROVE" });
    expect(registrationReviewSchema.parse({
      action: "APPROVE",
      role: "DEPARTMENT_LEADER",
      departmentId,
      departmentRole: "CO_LEADER",
      note: "Known to the pastoral team",
    })).toMatchObject({ role: "DEPARTMENT_LEADER", departmentRole: "CO_LEADER" });
    expect(registrationReviewSchema.parse({ action: "REJECT", note: "Unable to verify" }).note).toBe("Unable to verify");
    expect(registrationReviewSchema.safeParse({ action: "DELETE" }).success).toBe(false);
  });
});

describe("registry contact validation", () => {
  it("accepts a complete registry contact", () => {
    const parsed = registryContactSchema.parse({
      name: "Ada",
      contact: "+256700000001",
      residence: "Kampala",
      church: "Grace Church",
      gender: "FEMALE",
      notes: "",
    });
    expect(parsed.gender).toBe("FEMALE");
    expect(parsed.notes).toBe("");
  });

  it("rejects missing required fields and unknown gender values", () => {
    expect(registryContactSchema.safeParse({ name: "Ada" }).success).toBe(false);
    const valid = { name: "Ada", contact: "+256700000001", residence: "Kampala", church: "Grace Church" };
    expect(registryContactSchema.safeParse({ ...valid, gender: "UNKNOWN" }).success).toBe(false);
    expect(registryContactSchema.safeParse({ ...valid, gender: "MALE" }).success).toBe(true);
  });

  it("allows partial updates but rejects empty bodies", () => {
    expect(updateRegistryContactSchema.parse({ church: "Hope Church" })).toEqual({ church: "Hope Church" });
    expect(updateRegistryContactSchema.safeParse({}).success).toBe(false);
  });
});

describe("custom permission validation", () => {
  it("accepts and de-duplicates explicit permissions in account departments", () => {
    const parsed = createUserSchema.parse({
      name: "Ada",
      email: "ada@example.com",
      departments: [{
        departmentId,
        role: "MEMBER",
        permissions: ["EDIT_PROGRAM", "EDIT_PROGRAM", "APPROVE_PROGRAM"],
      }],
    });
    expect(parsed.departments?.[0].permissions).toEqual(["EDIT_PROGRAM", "APPROVE_PROGRAM"]);
  });

  it("keeps member permissions optional and de-duplicated", () => {
    expect(memberSchema.parse({ userId: departmentId }).permissions).toBeUndefined();
    expect(memberSchema.parse({
      userId: departmentId,
      role: "LEADER",
      permissions: ["EDIT_PROGRAM", "EDIT_PROGRAM"],
    }).permissions).toEqual(["EDIT_PROGRAM"]);
    expect(memberSchema.safeParse({ userId: departmentId, permissions: ["FLY"] }).success).toBe(false);
  });

  it("only allows pdf or xlsx report formats", () => {
    expect(reportFormatSchema.parse("pdf")).toBe("pdf");
    expect(reportFormatSchema.parse("xlsx")).toBe("xlsx");
    expect(reportFormatSchema.safeParse("csv").success).toBe(false);
  });
});
