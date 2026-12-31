export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export function weekdayIndex(day: string) {
  const index = WEEKDAYS.indexOf(day as Weekday);
  return index === -1 ? WEEKDAYS.length : index;
}

export function sortMeetings<T extends { day: string; startTime: string }>(meetings: readonly T[]): T[] {
  return [...meetings].sort((a, b) => weekdayIndex(a.day) - weekdayIndex(b.day) || a.startTime.localeCompare(b.startTime));
}

export function formatTimeRange(startTime: string, endTime?: string | null) {
  return endTime ? `${startTime}–${endTime}` : startTime;
}

export function shortDay(day: string) {
  return day.slice(0, 3);
}

export function meetingTimeError(meetings: readonly { startTime: string; endTime?: string | null }[]): string | null {
  for (const meeting of meetings) {
    if (meeting.endTime && meeting.endTime <= meeting.startTime) return "End time must be after the start time for every meeting.";
  }
  return null;
}

export type MeetingInput = { day: string; startTime: string; endTime?: string | null; label?: string | null; location?: string | null };

export function meetingCreateData(meeting: MeetingInput) {
  return {
    day: meeting.day,
    startTime: meeting.startTime,
    endTime: meeting.endTime || null,
    label: meeting.label || null,
    location: meeting.location || null,
  };
}
