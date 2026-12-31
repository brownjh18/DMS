import type { ProgramStatus } from "@/generated/prisma/client";

export const PROGRAM_TRANSITIONS: Record<ProgramStatus, ProgramStatus[]> = {
  DRAFT: ["PENDING_APPROVAL", "ARCHIVED"],
  PENDING_APPROVAL: ["APPROVED", "DRAFT"],
  APPROVED: ["PUBLISHED", "DRAFT"],
  PUBLISHED: ["ARCHIVED"],
  ARCHIVED: [],
};

export type ProgramAction = "SUBMIT" | "APPROVE" | "REJECT" | "RETURN" | "PUBLISH" | "ARCHIVE";

export const ACTION_TARGETS: Record<ProgramAction, ProgramStatus> = {
  SUBMIT: "PENDING_APPROVAL",
  APPROVE: "APPROVED",
  REJECT: "DRAFT",
  RETURN: "DRAFT",
  PUBLISH: "PUBLISHED",
  ARCHIVE: "ARCHIVED",
};

export function allowedTransition(from: ProgramStatus, to: ProgramStatus) {
  return PROGRAM_TRANSITIONS[from].includes(to);
}

export function actionForTransition(from: ProgramStatus, to: ProgramStatus): ProgramAction {
  if (from === "PENDING_APPROVAL" && to === "DRAFT") {
    throw new Error("Use REJECT or RETURN to distinguish the decision.");
  }
  const entry = Object.entries(ACTION_TARGETS).find(([, target]) => target === to);
  if (!entry) throw new Error("Invalid target status");
  return entry[0] as ProgramAction;
}
