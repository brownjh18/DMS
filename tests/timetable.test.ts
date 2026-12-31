import { describe, expect, it } from "vitest";
import { formatTimeRange, meetingCreateData, meetingTimeError, shortDay, sortMeetings, weekdayIndex } from "@/lib/timetable";
import { departmentMeetingSchema, departmentSchema } from "@/lib/validation";

describe("department meeting timetable", () => {
  it("sorts meetings by weekday then start time", () => {
    const sorted = sortMeetings([
      { day: "Sunday", startTime: "18:00" },
      { day: "Wednesday", startTime: "19:00" },
      { day: "Sunday", startTime: "09:00" },
      { day: "Monday", startTime: "07:00" },
    ]);
    expect(sorted.map((meeting) => `${meeting.day} ${meeting.startTime}`)).toEqual(["Monday 07:00", "Wednesday 19:00", "Sunday 09:00", "Sunday 18:00"]);
  });

  it("accepts multiple meeting times in one department payload", () => {
    const parsed = departmentSchema.parse({
      name: "Choir",
      description: "",
      vision: "",
      location: "Choir room",
      color: "#4f46e5",
      isActive: true,
      meetings: [
        { day: "Saturday", startTime: "16:00", endTime: "18:00", label: "Rehearsal", location: null },
        { day: "Sunday", startTime: "08:00", endTime: null, label: null, location: null },
      ],
    });
    expect(parsed.meetings).toHaveLength(2);
    expect(meetingCreateData(parsed.meetings![0])).toEqual({ day: "Saturday", startTime: "16:00", endTime: "18:00", label: "Rehearsal", location: null });
  });

  it("rejects an end time before the start time", () => {
    expect(() => departmentMeetingSchema.parse({ day: "Sunday", startTime: "10:00", endTime: "09:00" })).toThrow();
    expect(meetingTimeError([{ startTime: "10:00", endTime: "09:00" }])).toMatch(/after the start/);
    expect(meetingTimeError([{ startTime: "10:00", endTime: "11:00" }])).toBeNull();
  });

  it("rejects unknown weekdays and invalid times", () => {
    expect(() => departmentMeetingSchema.parse({ day: "Funday", startTime: "10:00" })).toThrow();
    expect(() => departmentMeetingSchema.parse({ day: "Sunday", startTime: "25:00" })).toThrow();
  });

  it("formats ranges and short day names", () => {
    expect(formatTimeRange("09:00", "11:00")).toBe("09:00–11:00");
    expect(formatTimeRange("09:00", null)).toBe("09:00");
    expect(shortDay("Wednesday")).toBe("Wed");
    expect(weekdayIndex("Sunday")).toBe(6);
    expect(weekdayIndex("Unknown")).toBe(7);
  });
});
