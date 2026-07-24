-- 星载 AI / 专用计算卫星追踪系统 - 初始数据库结构
-- TimescaleDB 是时序性能加速层；不可用时退化为标准 PostgreSQL 表。

-- 启用必要扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
DO $$
BEGIN
    CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE;
EXCEPTION
    WHEN feature_not_supported OR undefined_file THEN
        RAISE NOTICE 'TimescaleDB unavailable; using standard PostgreSQL';
END
$$;

-- =============================================================================
-- 信源表
-- =============================================================================
CREATE TABLE sources (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,           -- api, website, academic, ai_search
    url TEXT,
    reliability VARCHAR(20) NOT NULL,    -- official, high, academic, community, aggregator
    description TEXT,
    update_frequency VARCHAR(50),
    requires_auth BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 预填充信源数据
INSERT INTO sources (id, name, type, url, reliability, description, update_frequency, requires_auth) VALUES
('celestrak', 'CelesTrak', 'api', 'https://celestrak.org', 'high', '美国空间监视网络 (SSN) 官方 TLE 数据来源', '2小时', FALSE),
('spacetrack', 'Space-Track.org', 'api', 'https://www.space-track.org', 'official', '美国空间司令部官方数据源，需注册', '1小时', TRUE),
('n2yo', 'N2YO', 'api', 'https://www.n2yo.com', 'high', '实时卫星跟踪服务，提供位置和过境预测', '实时', TRUE),
('satnogs', 'SatNOGS DB', 'api', 'https://db.satnogs.org', 'community', '开源社区维护的卫星数据库，包含详细技术参数', '持续', FALSE),
('spaceflight_news_api', 'Spaceflight News API', 'api', 'https://api.spaceflightnewsapi.net', 'aggregator', '聚合多个权威航天新闻网站', '实时', FALSE),
('spacenews', 'SpaceNews', 'website', 'https://spacenews.com', 'high', '专业航天产业新闻媒体', '每日', FALSE),
('nasaspaceflight', 'NASASpaceflight', 'website', 'https://www.nasaspaceflight.com', 'high', '航天爱好者社区，报道详细', '每日', FALSE),
('arxiv', 'arXiv', 'academic', 'https://arxiv.org', 'academic', '学术预印本，包含卫星技术论文', '每日', FALSE),
('gemini_search', 'Gemini + Google Search', 'ai_search', NULL, 'aggregator', '使用 AI 搜索聚合多个网络来源，每条结果附带原始链接', '按需', FALSE);

-- =============================================================================
-- 卫星主数据表
-- =============================================================================
CREATE TABLE satellites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    norad_id INTEGER UNIQUE NOT NULL,          -- NORAD 编号
    name VARCHAR(255) NOT NULL,
    intl_designator VARCHAR(20),               -- 国际代号 (如 2020-001A)

    -- 分类
    satellite_type VARCHAR(50),                -- 类型: communication, earth_observation, etc.
    is_special BOOLEAN DEFAULT FALSE,          -- 是否特种卫星
    special_tags TEXT[],                       -- 特种标签: ['AI', 'high_compute', 'AI_SoC', 'AIRAN']

    -- 物理参数
    mass_kg FLOAT,
    size_m VARCHAR(50),                        -- 如 "1.5x1.5x2.0"

    -- 运营信息
    operator VARCHAR(255),
    country_code VARCHAR(10),
    launch_date DATE,
    decay_date DATE,                           -- 坠落日期（如已坠落）

    -- 状态
    status VARCHAR(20) DEFAULT 'active',       -- active, inactive, decayed, unknown
    constellation VARCHAR(100),                -- 所属星座

    -- TLE 数据
    tle_line1 TEXT,
    tle_line2 TEXT,
    tle_epoch TIMESTAMPTZ,

    -- 元数据
    satnogs_id VARCHAR(50),                    -- SatNOGS 数据库 ID
    extra_data JSONB DEFAULT '{}',             -- 其他元数据

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 索引
CREATE INDEX idx_satellites_norad ON satellites(norad_id);
CREATE INDEX idx_satellites_name ON satellites(name);
CREATE INDEX idx_satellites_special ON satellites(is_special) WHERE is_special = TRUE;
CREATE INDEX idx_satellites_type ON satellites(satellite_type);
CREATE INDEX idx_satellites_constellation ON satellites(constellation);
CREATE INDEX idx_satellites_status ON satellites(status);
CREATE INDEX idx_satellites_country ON satellites(country_code);
CREATE INDEX idx_satellites_special_tags ON satellites USING GIN(special_tags);

-- =============================================================================
-- 卫星状态时序表 (TimescaleDB hypertable)
-- =============================================================================
CREATE TABLE satellite_status (
    time TIMESTAMPTZ NOT NULL,
    satellite_id UUID NOT NULL REFERENCES satellites(id) ON DELETE CASCADE,

    -- 位置 (地理坐标)
    latitude FLOAT,
    longitude FLOAT,
    altitude_km FLOAT,

    -- 速度和姿态
    velocity_km_s FLOAT,
    inclination_deg FLOAT,

    -- 轨道参数
    apogee_km FLOAT,
    perigee_km FLOAT,
    period_minutes FLOAT,
    eccentricity FLOAT,

    -- 可见性
    is_sunlit BOOLEAN,

    PRIMARY KEY (time, satellite_id)
);

-- TimescaleDB 存在时转换为 hypertable；标准 PostgreSQL 保留普通时序表。
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'timescaledb') THEN
        PERFORM create_hypertable(
            'satellite_status', 'time',
            chunk_time_interval => INTERVAL '1 day',
            if_not_exists => TRUE);
    END IF;
END
$$;

-- 创建空间分区以优化按卫星查询
CREATE INDEX idx_status_satellite ON satellite_status(satellite_id, time DESC);

-- TimescaleDB 专属压缩/保留策略。
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'timescaledb') THEN
        EXECUTE 'ALTER TABLE satellite_status SET (
            timescaledb.compress,
            timescaledb.compress_segmentby = ''satellite_id'',
            timescaledb.compress_orderby = ''time DESC''
        )';
        PERFORM add_compression_policy(
            'satellite_status', INTERVAL '7 days', if_not_exists => TRUE);
        PERFORM add_retention_policy(
            'satellite_status', INTERVAL '2 years', if_not_exists => TRUE);
    END IF;
END
$$;

-- =============================================================================
-- 卫星动态信息表 ("朋友圈")
-- =============================================================================
CREATE TABLE satellite_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    satellite_id UUID REFERENCES satellites(id) ON DELETE SET NULL,

    -- 事件信息
    event_type VARCHAR(50) NOT NULL,           -- news, status_change, mission_update, launch, anomaly
    title VARCHAR(500),
    content TEXT,
    summary TEXT,                              -- 简短摘要

    -- 来源追踪
    source_id VARCHAR(50) REFERENCES sources(id),
    source_url TEXT,                           -- 原始链接
    source_name VARCHAR(100),

    -- LLM 提取的结构化信息
    extracted_data JSONB,
    confidence_score FLOAT DEFAULT 0.5,

    -- 人工复核
    review_status VARCHAR(20) DEFAULT 'pending',  -- pending, verified, rejected, flagged
    reviewed_by VARCHAR(100),
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,

    -- 时间
    event_date TIMESTAMPTZ,                    -- 事件发生时间
    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- 去重
    content_hash VARCHAR(64) UNIQUE
);

-- 索引
CREATE INDEX idx_events_satellite ON satellite_events(satellite_id);
CREATE INDEX idx_events_date ON satellite_events(event_date DESC);
CREATE INDEX idx_events_type ON satellite_events(event_type);
CREATE INDEX idx_events_source ON satellite_events(source_id);
CREATE INDEX idx_events_review_status ON satellite_events(review_status);
CREATE INDEX idx_events_created ON satellite_events(created_at DESC);

-- =============================================================================
-- 复核历史表
-- =============================================================================
CREATE TABLE event_reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES satellite_events(id) ON DELETE CASCADE,
    reviewer VARCHAR(100) NOT NULL,
    action VARCHAR(20) NOT NULL,              -- verify, reject, flag, unflag
    previous_status VARCHAR(20),
    new_status VARCHAR(20),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reviews_event ON event_reviews(event_id);
CREATE INDEX idx_reviews_reviewer ON event_reviews(reviewer);
CREATE INDEX idx_reviews_created ON event_reviews(created_at DESC);

-- =============================================================================
-- 采集任务表
-- =============================================================================
CREATE TABLE collection_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_id VARCHAR(50) REFERENCES sources(id),
    job_type VARCHAR(50) NOT NULL,            -- tle_update, news_scrape, ai_search, browser_scrape

    -- 状态
    status VARCHAR(20) DEFAULT 'pending',     -- pending, running, completed, failed
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    -- 统计
    items_processed INTEGER DEFAULT 0,
    items_added INTEGER DEFAULT 0,
    items_updated INTEGER DEFAULT 0,
    items_skipped INTEGER DEFAULT 0,

    -- 错误信息
    error_message TEXT,
    error_details JSONB,

    -- 配置
    config JSONB,                             -- 任务配置参数

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_jobs_status ON collection_jobs(status);
CREATE INDEX idx_jobs_source ON collection_jobs(source_id);
CREATE INDEX idx_jobs_type ON collection_jobs(job_type);
CREATE INDEX idx_jobs_created ON collection_jobs(created_at DESC);

-- =============================================================================
-- 星座表 (可选，用于更好的分类)
-- =============================================================================
CREATE TABLE constellations (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    operator VARCHAR(255),
    country_code VARCHAR(10),
    satellite_count INTEGER DEFAULT 0,
    description TEXT,
    orbit_type VARCHAR(50),                   -- LEO, MEO, GEO
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 预填充常见星座
INSERT INTO constellations (id, name, operator, country_code, orbit_type, description) VALUES
('starlink', 'Starlink', 'SpaceX', 'US', 'LEO', 'SpaceX 互联网星座'),
('oneweb', 'OneWeb', 'OneWeb', 'GB', 'LEO', 'OneWeb 互联网星座'),
('gps', 'GPS', 'US Space Force', 'US', 'MEO', '美国全球定位系统'),
('glonass', 'GLONASS', 'Roscosmos', 'RU', 'MEO', '俄罗斯导航系统'),
('galileo', 'Galileo', 'ESA', 'EU', 'MEO', '欧洲导航系统'),
('beidou', 'BeiDou', 'CNSA', 'CN', 'MEO', '中国北斗导航系统'),
('iridium', 'Iridium NEXT', 'Iridium Communications', 'US', 'LEO', 'Iridium 卫星通信'),
('planet', 'Planet Labs', 'Planet Labs', 'US', 'LEO', '地球观测星座'),
('spire', 'Spire Global', 'Spire Global', 'US', 'LEO', '气象和海事数据'),
('kuiper', 'Project Kuiper', 'Amazon', 'US', 'LEO', 'Amazon 互联网星座');

-- =============================================================================
-- 更新触发器
-- =============================================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER satellites_updated_at
    BEFORE UPDATE ON satellites
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER sources_updated_at
    BEFORE UPDATE ON sources
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER constellations_updated_at
    BEFORE UPDATE ON constellations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- =============================================================================
-- 视图: 特种卫星列表
-- =============================================================================
CREATE VIEW special_satellites AS
SELECT
    s.*,
    c.name AS constellation_name,
    c.operator AS constellation_operator
FROM satellites s
LEFT JOIN constellations c ON s.constellation = c.id
WHERE s.is_special = TRUE
ORDER BY s.updated_at DESC;

-- =============================================================================
-- 视图: 最近事件
-- =============================================================================
CREATE VIEW recent_events AS
SELECT
    e.*,
    s.name AS satellite_name,
    s.norad_id,
    src.name AS source_display_name,
    src.reliability
FROM satellite_events e
LEFT JOIN satellites s ON e.satellite_id = s.id
LEFT JOIN sources src ON e.source_id = src.id
ORDER BY e.created_at DESC
LIMIT 100;
