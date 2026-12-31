export type ProgramStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PUBLISHED" | "ARCHIVED";
export type ProgramItemType = "SONG" | "SPEAKER" | "PRAYER" | "SCRIPTURE" | "VIDEO" | "ANNOUNCEMENT" | "CUSTOM";

export type ProgramItemView = {
  id?: string;
  position: number;
  title: string;
  type: ProgramItemType;
  content: string | null;
  notes: string | null;
  assignee: string | null;
  durationMinutes: number;
  freeshowShowId: string | null;
};

export type ProgramEventView = {
  id: string;
  action: string;
  fromStatus: ProgramStatus | null;
  toStatus: ProgramStatus | null;
  note: string | null;
  createdAt: string;
  actor: { name: string };
};

export type ProgramView = {
  id: string;
  title: string;
  description: string | null;
  serviceDate: string;
  startTime: string;
  location: string | null;
  status: ProgramStatus;
  version: number;
  rejectionNote: string | null;
  department: { id: string; name: string; color: string } | null;
  createdBy: { id: string; name: string };
  items: ProgramItemView[];
  events: ProgramEventView[];
};

export type DepartmentOption = { id: string; name: string; color: string };

export type DepartmentChoice = { id: string; name: string; color: string; isActive: boolean };

export type DepartmentMemberRoleValue = "LEADER" | "CO_LEADER" | "MEMBER";

export type UserDepartmentView = {
  departmentId: string;
  name: string;
  color: string;
  isActive: boolean;
  role: DepartmentMemberRoleValue;
};

export type MemberView = {
  id: string;
  userId: string;
  role: "LEADER" | "CO_LEADER" | "MEMBER";
  title: string | null;
  reportsToId: string | null;
  sortOrder: number;
  user: { id: string; name: string; email: string };
  permissions: { permission: string }[];
};

export type DepartmentMeetingView = {
  id: string;
  day: string;
  startTime: string;
  endTime: string | null;
  label: string | null;
  location: string | null;
};

export type DepartmentView = {
  id: string;
  name: string;
  description: string | null;
  vision: string | null;
  location: string | null;
  color: string;
  isActive: boolean;
  meetings: DepartmentMeetingView[];
};

export const STATUS_LABELS: Record<ProgramStatus, string> = {
  DRAFT: "Draft", PENDING_APPROVAL: "Pending approval", APPROVED: "Approved", PUBLISHED: "Published", ARCHIVED: "Archived",
};

export const ITEM_TYPE_LABELS: Record<ProgramItemType, string> = {
  SONG: "Song", SPEAKER: "Speaker", PRAYER: "Prayer", SCRIPTURE: "Scripture", VIDEO: "Video", ANNOUNCEMENT: "Announcement", CUSTOM: "Custom",
};
