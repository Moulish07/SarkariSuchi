-- SarkariSuchi Initial Relational Schema (PostgreSQL 15+)
-- Timestamps are stored in UTC (TIMESTAMPTZ). Calendar dates are stored as DATE
-- and rendered explicitly in Asia/Kolkata (IST) by the application layer.

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- 1. Authentication & Authorization
-- ---------------------------------------------------------------------------

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_state VARCHAR(80),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email));
CREATE INDEX idx_users_status ON users (status);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Separate table guarantees admin accounts cannot be created via public registration.
CREATE TABLE admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'editor'
    CHECK (role IN ('super_admin', 'admin', 'editor')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_admin_users_email_lower ON admin_users (LOWER(email));

CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON admin_users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash CHAR(64) NOT NULL UNIQUE,
  principal_type VARCHAR(10) NOT NULL
    CHECK (principal_type IN ('user', 'admin')),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  admin_user_id UUID REFERENCES admin_users(id) ON DELETE CASCADE,
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_session_principal CHECK (
    (principal_type = 'user' AND user_id IS NOT NULL AND admin_user_id IS NULL) OR
    (principal_type = 'admin' AND admin_user_id IS NOT NULL AND user_id IS NULL)
  )
);

CREATE INDEX idx_sessions_user_id ON sessions (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_sessions_admin_id ON sessions (admin_user_id) WHERE admin_user_id IS NOT NULL;
CREATE INDEX idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_password_reset_user_id ON password_reset_tokens (user_id);

-- ---------------------------------------------------------------------------
-- 2. Reference / Taxonomy Tables
-- ---------------------------------------------------------------------------

CREATE TABLE organizations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL UNIQUE,
  short_name VARCHAR(40) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  org_type VARCHAR(40) NOT NULL
    CHECK (org_type IN (
      'central', 'state', 'psu', 'banking', 'defence',
      'railway', 'teaching', 'police', 'commission', 'other'
    )),
  state VARCHAR(80),
  official_website VARCHAR(500),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_organizations_type ON organizations (org_type);
CREATE INDEX idx_organizations_state ON organizations (state);

CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE job_categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  description TEXT,
  display_order INT NOT NULL DEFAULT 0,
  is_popular BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_job_categories_popular ON job_categories (is_popular, display_order);

CREATE TABLE qualifications (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- 3. Ingestion Source Registry (Architecture for Future Official Feeds)
-- ---------------------------------------------------------------------------

CREATE TABLE ingestion_sources (
  id SERIAL PRIMARY KEY,
  organization_id INT REFERENCES organizations(id) ON DELETE SET NULL,
  name VARCHAR(150) NOT NULL,
  source_type VARCHAR(30) NOT NULL
    CHECK (source_type IN ('manual', 'official_rss', 'public_api', 'official_portal')),
  source_url VARCHAR(500) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  poll_interval_minutes INT CHECK (poll_interval_minutes IS NULL OR poll_interval_minutes >= 15),
  last_checked_at TIMESTAMPTZ,
  last_status VARCHAR(30),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_ingestion_sources_updated_at
  BEFORE UPDATE ON ingestion_sources
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE ingestion_runs (
  id BIGSERIAL PRIMARY KEY,
  source_id INT NOT NULL REFERENCES ingestion_sources(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  status VARCHAR(25) NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'completed', 'failed')),
  items_found INT NOT NULL DEFAULT 0,
  items_flagged_duplicate INT NOT NULL DEFAULT 0,
  items_queued_for_review INT NOT NULL DEFAULT 0,
  error_message TEXT
);

CREATE INDEX idx_ingestion_runs_source ON ingestion_runs (source_id, started_at DESC);

-- ---------------------------------------------------------------------------
-- 4. Jobs / Recruitment Notifications
-- ---------------------------------------------------------------------------

CREATE TABLE jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(220) NOT NULL UNIQUE,
  title VARCHAR(250) NOT NULL,
  notification_number VARCHAR(120),
  organization_id INT NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  category_id INT NOT NULL REFERENCES job_categories(id) ON DELETE RESTRICT,
  state VARCHAR(80) NOT NULL DEFAULT 'All India',
  employment_type VARCHAR(40) NOT NULL DEFAULT 'Permanent'
    CHECK (employment_type IN (
      'Permanent', 'Contractual', 'Apprenticeship',
      'Fellowship', 'Deputation', 'Temporary'
    )),
  total_vacancies INT CHECK (total_vacancies IS NULL OR total_vacancies >= 0),
  vacancy_label VARCHAR(80),
  qualification_summary TEXT NOT NULL,
  age_limit_summary TEXT,
  age_min INT CHECK (age_min IS NULL OR age_min >= 14),
  age_max INT CHECK (age_max IS NULL OR age_max <= 80),
  age_relaxation_details TEXT,
  application_fee_summary TEXT,
  selection_process TEXT,
  salary_pay_scale TEXT,
  application_procedure TEXT,
  required_documents TEXT,
  vacancy_distribution_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  advertisement_date DATE,
  application_start_date DATE,
  application_end_date DATE,
  exam_date_text VARCHAR(120),
  official_notification_url VARCHAR(600),
  official_application_url VARCHAR(600),
  source_url VARCHAR(600) NOT NULL,
  ingestion_source_id INT REFERENCES ingestion_sources(id) ON DELETE SET NULL,
  external_dedupe_key VARCHAR(255),
  verification_status VARCHAR(30) NOT NULL DEFAULT 'pending_review'
    CHECK (verification_status IN ('pending_review', 'verified', 'needs_update', 'rejected')),
  last_verified_at TIMESTAMPTZ,
  verified_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'open', 'upcoming', 'closed', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample_data BOOLEAN NOT NULL DEFAULT FALSE,
  publication_date TIMESTAMPTZ,
  created_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_job_date_range CHECK (
    application_end_date IS NULL OR application_start_date IS NULL
    OR application_end_date >= application_start_date
  ),
  -- Prevent unverified records from ever being published in production.
  CONSTRAINT chk_published_verified CHECK (
    NOT is_published OR verification_status = 'verified' OR is_sample_data = TRUE
  )
);

-- Duplicate notification detection indexes
CREATE UNIQUE INDEX uq_jobs_org_notification_no
  ON jobs (organization_id, LOWER(notification_number))
  WHERE notification_number IS NOT NULL AND status <> 'archived';

CREATE UNIQUE INDEX uq_jobs_external_dedupe_key
  ON jobs (external_dedupe_key)
  WHERE external_dedupe_key IS NOT NULL;

-- Query performance indexes
CREATE INDEX idx_jobs_published_date ON jobs (is_published, publication_date DESC);
CREATE INDEX idx_jobs_status_deadline ON jobs (is_published, status, application_end_date ASC);
CREATE INDEX idx_jobs_category ON jobs (category_id) WHERE is_published = TRUE;
CREATE INDEX idx_jobs_organization ON jobs (organization_id) WHERE is_published = TRUE;
CREATE INDEX idx_jobs_state ON jobs (state) WHERE is_published = TRUE;
CREATE INDEX idx_jobs_search_vector ON jobs USING GIN (
  to_tsvector('english', COALESCE(title, '') || ' ' || COALESCE(qualification_summary, '') || ' ' || COALESCE(state, ''))
);

CREATE TRIGGER trg_jobs_updated_at
  BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE job_qualifications (
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  qualification_id INT NOT NULL REFERENCES qualifications(id) ON DELETE RESTRICT,
  PRIMARY KEY (job_id, qualification_id)
);

CREATE INDEX idx_job_qualifications_qual ON job_qualifications (qualification_id);

CREATE TABLE job_important_dates (
  id BIGSERIAL PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  label VARCHAR(160) NOT NULL,
  date_value DATE,
  date_display VARCHAR(120) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE INDEX idx_job_important_dates_job ON job_important_dates (job_id, sort_order);

-- ---------------------------------------------------------------------------
-- 5. Admit Cards, Results, Answer Keys & Exam Calendar
-- ---------------------------------------------------------------------------

CREATE TABLE admit_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(220) NOT NULL UNIQUE,
  job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
  organization_id INT NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  category_id INT REFERENCES job_categories(id) ON DELETE SET NULL,
  exam_name VARCHAR(250) NOT NULL,
  release_date DATE,
  exam_date DATE,
  exam_date_text VARCHAR(120),
  download_url VARCHAR(600),
  source_url VARCHAR(600) NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'released'
    CHECK (status IN ('upcoming', 'released', 'archived')),
  verification_status VARCHAR(30) NOT NULL DEFAULT 'pending_review'
    CHECK (verification_status IN ('pending_review', 'verified', 'needs_update', 'rejected')),
  last_verified_at TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_admit_published_verified CHECK (
    NOT is_published OR verification_status = 'verified' OR is_sample_data = TRUE
  )
);

CREATE INDEX idx_admit_cards_published ON admit_cards (is_published, release_date DESC);

CREATE TRIGGER trg_admit_cards_updated_at
  BEFORE UPDATE ON admit_cards
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(220) NOT NULL UNIQUE,
  job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
  organization_id INT NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  category_id INT REFERENCES job_categories(id) ON DELETE SET NULL,
  exam_name VARCHAR(250) NOT NULL,
  result_date DATE,
  result_status VARCHAR(40) NOT NULL DEFAULT 'declared'
    CHECK (result_status IN ('declared', 'awaited', 'revised', 'final_merit')),
  result_url VARCHAR(600),
  source_url VARCHAR(600) NOT NULL,
  verification_status VARCHAR(30) NOT NULL DEFAULT 'pending_review'
    CHECK (verification_status IN ('pending_review', 'verified', 'needs_update', 'rejected')),
  last_verified_at TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_result_published_verified CHECK (
    NOT is_published OR verification_status = 'verified' OR is_sample_data = TRUE
  )
);

CREATE INDEX idx_results_published ON results (is_published, result_date DESC);

CREATE TRIGGER trg_results_updated_at
  BEFORE UPDATE ON results
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE answer_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(220) NOT NULL UNIQUE,
  job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
  organization_id INT NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  category_id INT REFERENCES job_categories(id) ON DELETE SET NULL,
  exam_name VARCHAR(250) NOT NULL,
  publication_date DATE,
  objection_deadline DATE,
  answer_key_url VARCHAR(600),
  source_url VARCHAR(600) NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'provisional'
    CHECK (status IN ('provisional', 'final', 'archived')),
  verification_status VARCHAR(30) NOT NULL DEFAULT 'pending_review'
    CHECK (verification_status IN ('pending_review', 'verified', 'needs_update', 'rejected')),
  last_verified_at TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_answer_key_published_verified CHECK (
    NOT is_published OR verification_status = 'verified' OR is_sample_data = TRUE
  )
);

CREATE INDEX idx_answer_keys_published ON answer_keys (is_published, publication_date DESC);

CREATE TRIGGER trg_answer_keys_updated_at
  BEFORE UPDATE ON answer_keys
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE exam_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
  organization_id INT REFERENCES organizations(id) ON DELETE SET NULL,
  category_id INT REFERENCES job_categories(id) ON DELETE SET NULL,
  title VARCHAR(250) NOT NULL,
  event_type VARCHAR(30) NOT NULL
    CHECK (event_type IN (
      'exam_date', 'application_start', 'application_deadline',
      'admit_card', 'result_date', 'answer_key', 'other'
    )),
  event_date DATE NOT NULL,
  end_date DATE,
  application_status VARCHAR(40),
  description TEXT,
  official_url VARCHAR(600),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_exam_event_dates CHECK (end_date IS NULL OR end_date >= event_date)
);

CREATE INDEX idx_exam_events_date ON exam_events (is_published, event_date ASC);
CREATE INDEX idx_exam_events_type ON exam_events (event_type);

CREATE TRIGGER trg_exam_events_updated_at
  BEFORE UPDATE ON exam_events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. User Engagement & Announcements
-- ---------------------------------------------------------------------------

CREATE TABLE saved_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_days_before INT NOT NULL DEFAULT 3
    CHECK (reminder_days_before BETWEEN 1 AND 30),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, job_id)
);

CREATE INDEX idx_saved_jobs_user ON saved_jobs (user_id, created_at DESC);

CREATE TABLE announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(220) NOT NULL UNIQUE,
  title VARCHAR(250) NOT NULL,
  summary TEXT NOT NULL,
  body TEXT,
  priority VARCHAR(20) NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('normal', 'important', 'urgent')),
  organization_id INT REFERENCES organizations(id) ON DELETE SET NULL,
  official_url VARCHAR(600),
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_announcements_published ON announcements (is_published, priority, published_at DESC);

CREATE TRIGGER trg_announcements_updated_at
  BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
