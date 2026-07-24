-- Evidence-gated onboard-AI identity workflow.  This migration deliberately
-- leaves all existing 42 report groups unmatched.
ALTER TABLE satellite_ai_profiles
    ADD COLUMN IF NOT EXISTS cospar_id VARCHAR(20),
    ADD COLUMN IF NOT EXISTS aliases JSONB DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS match_evidence JSONB DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS reviewer VARCHAR(255),
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS review_rationale TEXT,
    ADD COLUMN IF NOT EXISTS external_blockers JSONB DEFAULT '[]';

ALTER TABLE satellite_catalog_refreshes
    ADD COLUMN IF NOT EXISTS records_invalid INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS snapshot_fingerprint VARCHAR(64),
    ADD COLUMN IF NOT EXISTS previous_snapshot_fingerprint VARCHAR(64),
    ADD COLUMN IF NOT EXISTS refresh_mode VARCHAR(20) DEFAULT 'full';

ALTER TABLE satellite_ai_profiles DROP CONSTRAINT IF EXISTS
    satellite_ai_profiles_match_status_check;

-- Existing "matched" rows, if any, cannot be grandfathered into verified.
UPDATE satellite_ai_profiles
SET match_status='candidate',
    review_rationale=COALESCE(
        review_rationale,
        'legacy matched state downgraded pending evidence-gated review')
WHERE match_status='matched';

ALTER TABLE satellite_ai_profiles ADD CONSTRAINT
    satellite_ai_profiles_match_status_check CHECK (
        match_status IN (
            'unmatched', 'candidate', 'corroborated', 'verified',
            'rejected', 'ambiguous'
        )
    );
