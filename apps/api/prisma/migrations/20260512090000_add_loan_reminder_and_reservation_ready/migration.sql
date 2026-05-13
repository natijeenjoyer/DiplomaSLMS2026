-- Task 5 schema additions.
--
-- 1. ReminderStage enum + two columns on loans for deduplicating daily reminders.
--    reminderStage: which stage was last sent (DUE_SOON | DUE_TODAY | OVERDUE)
--    reminderSentAt: when it was sent — audit field, useful for future UX.
--
-- 2. readyAt on reservations: set when a reservation transitions to READY.
--    Expiry check uses readyAt, not updatedAt, so unrelated row updates cannot
--    accidentally reset the TTL clock.

CREATE TYPE "ReminderStage" AS ENUM ('DUE_SOON', 'DUE_TODAY', 'OVERDUE');

ALTER TABLE loans
  ADD COLUMN IF NOT EXISTS "reminderSentAt" timestamp(3),
  ADD COLUMN IF NOT EXISTS "reminderStage"  "ReminderStage";

ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS "readyAt" timestamp(3);
