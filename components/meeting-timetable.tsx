"use client";
import { Plus, Trash2 } from "lucide-react";
import { WEEKDAYS } from "@/lib/timetable";
import type { DepartmentMeetingView } from "@/lib/types";

export type MeetingDraft = {
  key: string;
  day: string;
  startTime: string;
  endTime: string;
  label: string;
  location: string;
};

let nextKey = 0;
function createKey() {
  nextKey += 1;
  return `meeting-${nextKey}`;
}

export function emptyMeeting(): MeetingDraft {
  return { key: createKey(), day: "Sunday", startTime: "09:00", endTime: "", label: "", location: "" };
}

export function toMeetingDrafts(meetings: readonly DepartmentMeetingView[]): MeetingDraft[] {
  return meetings.map((meeting) => ({
    key: meeting.id,
    day: meeting.day,
    startTime: meeting.startTime,
    endTime: meeting.endTime || "",
    label: meeting.label || "",
    location: meeting.location || "",
  }));
}

export function toMeetingPayload(meetings: readonly MeetingDraft[]) {
  return meetings.map((meeting) => ({
    day: meeting.day,
    startTime: meeting.startTime,
    endTime: meeting.endTime || null,
    label: meeting.label.trim() || null,
    location: meeting.location.trim() || null,
  }));
}

export function TimetableEditor({ meetings, onChange, disabled = false }: { meetings: MeetingDraft[]; onChange: (meetings: MeetingDraft[]) => void; disabled?: boolean }) {
  function addMeeting() {
    onChange([...meetings, emptyMeeting()]);
  }
  function updateMeeting(key: string, patch: Partial<Omit<MeetingDraft, "key">>) {
    onChange(meetings.map((meeting) => (meeting.key === key ? { ...meeting, ...patch } : meeting)));
  }
  function removeMeeting(key: string) {
    onChange(meetings.filter((meeting) => meeting.key !== key));
  }

  return (
    <div className="timetable-editor">
      <div className="timetable-editor-header">
        <div>
          <span className="field-label">Meeting timetable</span>
          <p className="field-help">Add each weekly time this department meets. Use “Add meeting time” for more than one day or session.</p>
        </div>
        {!disabled && <button type="button" className="button button-secondary button-small" onClick={addMeeting}><Plus size={14} />Add meeting time</button>}
      </div>
      {meetings.length === 0 ? (
        <p className="timetable-empty">{disabled ? "No meeting times added yet." : "No meeting times yet — add the first one to build the timetable."}</p>
      ) : (
        <div className="timetable-rows">
          {meetings.map((meeting) => (
            <div className="timetable-row" key={meeting.key}>
              <div className="field">
                <label htmlFor={`${meeting.key}-day`}>Day</label>
                <select id={`${meeting.key}-day`} value={meeting.day} disabled={disabled} onChange={(event) => updateMeeting(meeting.key, { day: event.target.value })}>
                  {!WEEKDAYS.includes(meeting.day as (typeof WEEKDAYS)[number]) && <option value={meeting.day}>{meeting.day}</option>}
                  {WEEKDAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor={`${meeting.key}-start`}>Start</label>
                <input id={`${meeting.key}-start`} type="time" required value={meeting.startTime} disabled={disabled} onChange={(event) => updateMeeting(meeting.key, { startTime: event.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`${meeting.key}-end`}>End <span>(optional)</span></label>
                <input id={`${meeting.key}-end`} type="time" value={meeting.endTime} disabled={disabled} onChange={(event) => updateMeeting(meeting.key, { endTime: event.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`${meeting.key}-label`}>Session</label>
                <input id={`${meeting.key}-label`} value={meeting.label} disabled={disabled} maxLength={80} placeholder="e.g. Rehearsal" onChange={(event) => updateMeeting(meeting.key, { label: event.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`${meeting.key}-location`}>Location</label>
                <input id={`${meeting.key}-location`} value={meeting.location} disabled={disabled} maxLength={160} placeholder="Optional" onChange={(event) => updateMeeting(meeting.key, { location: event.target.value })} />
              </div>
              {!disabled && (
                <button type="button" className="icon-button timetable-remove" onClick={() => removeMeeting(meeting.key)} aria-label={`Remove ${meeting.day} meeting at ${meeting.startTime}`}>
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
