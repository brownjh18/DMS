import { describe, expect, it } from "vitest";
import { DEFAULT_TEMPORARY_PASSWORD, generateTemporaryPassword } from "@/lib/passwords";

describe("temporary passwords", () => {
  it("uses password as the default for newly created accounts", () => {
    expect(DEFAULT_TEMPORARY_PASSWORD).toBe("password");
  });

  it("keeps administrator-triggered resets random", () => {
    const first = generateTemporaryPassword();
    const second = generateTemporaryPassword();
    expect(first).toHaveLength(16);
    expect(first).not.toBe(second);
    expect(first).not.toBe(DEFAULT_TEMPORARY_PASSWORD);
  });
});
