import { describe, expect, it } from "vitest";
import { ACTION_TARGETS, allowedTransition } from "@/lib/workflow";

describe("program workflow", () => {
  it("allows the complete approval path", () => {
    expect(allowedTransition("DRAFT", "PENDING_APPROVAL")).toBe(true);
    expect(allowedTransition("PENDING_APPROVAL", "APPROVED")).toBe(true);
    expect(allowedTransition("APPROVED", "PUBLISHED")).toBe(true);
    expect(allowedTransition("PUBLISHED", "ARCHIVED")).toBe(true);
  });
  it("prevents publishing without approval and editing after submission", () => {
    expect(allowedTransition("DRAFT", "PUBLISHED")).toBe(false);
    expect(allowedTransition("PENDING_APPROVAL", "PUBLISHED")).toBe(false);
    expect(allowedTransition("APPROVED", "PENDING_APPROVAL")).toBe(false);
  });
  it("allows review rejection to return to draft", () => {
    expect(allowedTransition("PENDING_APPROVAL", ACTION_TARGETS.REJECT)).toBe(true);
    expect(allowedTransition("APPROVED", ACTION_TARGETS.RETURN)).toBe(true);
  });
});
