import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { programInclude } from "@/lib/programs";
import type { ProgramView } from "@/lib/types";

export type ProgramWithDetails = Prisma.ProgramGetPayload<{ include: typeof programInclude }>;

export function toProgramView(program: ProgramWithDetails): ProgramView {
  return {
    id: program.id,
    title: program.title,
    description: program.description,
    serviceDate: program.serviceDate.toISOString().slice(0, 10),
    startTime: program.startTime,
    location: program.location,
    status: program.status,
    version: program.version,
    rejectionNote: program.rejectionNote,
    department: program.department,
    createdBy: { id: program.createdBy.id, name: program.createdBy.name },
    items: program.items.map((item) => ({
      id: item.id, position: item.position, title: item.title, type: item.type, content: item.content,
      notes: item.notes, assignee: item.assignee, durationMinutes: item.durationMinutes, freeshowShowId: item.freeshowShowId,
    })),
    events: program.events.map((event) => ({
      id: event.id, action: event.action, fromStatus: event.fromStatus, toStatus: event.toStatus,
      note: event.note, createdAt: event.createdAt.toISOString(), actor: { name: event.actor.name },
    })),
  };
}
