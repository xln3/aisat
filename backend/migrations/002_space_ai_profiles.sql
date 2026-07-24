-- 星载 AI / 专用计算卫星目录。
-- “special”在本项目中的严格含义是：已经入轨，且公开证据明确支持
-- AI/ML任务、AI加速硬件或面向星上智能处理的专用计算载荷。

CREATE TABLE IF NOT EXISTS satellite_ai_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    satellite_id UUID REFERENCES satellites(id) ON DELETE SET NULL,

    -- 报告目录实体可以是单星、星座分组或独立托管轨道平台。
    catalog_name VARCHAR(255) NOT NULL,
    catalog_year INTEGER,
    object_count INTEGER NOT NULL DEFAULT 1,
    operator VARCHAR(255),
    object_scope VARCHAR(30) NOT NULL DEFAULT 'satellite',

    hardware TEXT,
    compute_claim JSONB DEFAULT '{}',
    ai_mission TEXT,
    mission_status VARCHAR(50),
    evidence_grade VARCHAR(10),

    -- 与实际轨道目录的关联必须可审计，禁止仅凭模糊名称自动认定。
    match_status VARCHAR(30) NOT NULL DEFAULT 'unmatched',
    match_method VARCHAR(50),
    match_confidence FLOAT,

    source_document VARCHAR(500) NOT NULL,
    source_cutoff_date DATE,
    source_refs JSONB DEFAULT '[]',
    last_verified_at TIMESTAMPTZ,
    notes TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (catalog_name, source_document)
);

CREATE INDEX IF NOT EXISTS idx_ai_profiles_satellite
    ON satellite_ai_profiles(satellite_id);
CREATE INDEX IF NOT EXISTS idx_ai_profiles_match_status
    ON satellite_ai_profiles(match_status);
CREATE INDEX IF NOT EXISTS idx_ai_profiles_evidence
    ON satellite_ai_profiles(evidence_grade);

CREATE TABLE IF NOT EXISTS satellite_catalog_refreshes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_id VARCHAR(50) REFERENCES sources(id),
    started_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    source_epoch_min TIMESTAMPTZ,
    source_epoch_max TIMESTAMPTZ,
    records_received INTEGER DEFAULT 0,
    records_added INTEGER DEFAULT 0,
    records_updated INTEGER DEFAULT 0,
    records_skipped INTEGER DEFAULT 0,
    status VARCHAR(20) NOT NULL,
    error_message TEXT,
    source_url TEXT,
    importer_version VARCHAR(50),
    details JSONB DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_catalog_refreshes_started
    ON satellite_catalog_refreshes(started_at DESC);
