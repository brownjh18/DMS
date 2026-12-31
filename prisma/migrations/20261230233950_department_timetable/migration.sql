-- CreateTable
CREATE TABLE "department_meetings" (
    "id" UUID NOT NULL,
    "departmentId" UUID NOT NULL,
    "day" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT,
    "label" TEXT,
    "location" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "department_meetings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "department_meetings_departmentId_idx" ON "department_meetings"("departmentId");

-- AddForeignKey
ALTER TABLE "department_meetings" ADD CONSTRAINT "department_meetings_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Carry existing single meeting day/time values into the new timetable.
INSERT INTO "department_meetings" ("id", "departmentId", "day", "startTime", "endTime", "label", "location", "createdAt", "updatedAt")
SELECT
    gen_random_uuid(),
    "id",
    CASE lower(trim(COALESCE("meetingDay", '')))
        WHEN 'mon' THEN 'Monday'
        WHEN 'monday' THEN 'Monday'
        WHEN 'tue' THEN 'Tuesday'
        WHEN 'tues' THEN 'Tuesday'
        WHEN 'tuesday' THEN 'Tuesday'
        WHEN 'wed' THEN 'Wednesday'
        WHEN 'wednesday' THEN 'Wednesday'
        WHEN 'thu' THEN 'Thursday'
        WHEN 'thur' THEN 'Thursday'
        WHEN 'thurs' THEN 'Thursday'
        WHEN 'thursday' THEN 'Thursday'
        WHEN 'fri' THEN 'Friday'
        WHEN 'friday' THEN 'Friday'
        WHEN 'sat' THEN 'Saturday'
        WHEN 'saturday' THEN 'Saturday'
        WHEN 'sun' THEN 'Sunday'
        WHEN 'sunday' THEN 'Sunday'
        ELSE COALESCE(NULLIF(trim("meetingDay"), ''), 'Sunday')
    END,
    CASE
        WHEN trim(COALESCE("meetingTime", '')) ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$'
            THEN lpad(split_part(trim("meetingTime"), ':', 1), 2, '0') || ':' || split_part(trim("meetingTime"), ':', 2)
        ELSE '09:00'
    END,
    NULL,
    NULL,
    NULL,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "departments"
WHERE COALESCE(trim("meetingDay"), '') <> '' OR COALESCE(trim("meetingTime"), '') <> '';

-- AlterTable
ALTER TABLE "departments" DROP COLUMN "meetingDay",
DROP COLUMN "meetingTime";
