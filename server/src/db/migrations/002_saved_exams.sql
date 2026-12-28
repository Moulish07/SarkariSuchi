-- Phase 3 additive migration: allow aspirants to bookmark examination calendar events.
CREATE TABLE saved_exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_event_id UUID NOT NULL REFERENCES exam_events(id) ON DELETE CASCADE,
  reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_days_before INT NOT NULL DEFAULT 3
    CHECK (reminder_days_before BETWEEN 1 AND 30),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, exam_event_id)
);

CREATE INDEX idx_saved_exams_user ON saved_exams (user_id, created_at DESC);
