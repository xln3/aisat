/**
 * 信源管理页面
 */
import { useEffect, useState } from 'react';
import { Layout, Card, Tabs, Tag, Statistic, Row, Col, List, Button, Spin } from 'antd';
import { ArrowLeftOutlined, LinkOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import type { Source, Stats } from '../types/satellite';
import * as api from '../services/api';
import './SourcesPage.css';

const { Content } = Layout;

const reliabilityConfig: Record<string, { color: string; label: string; description: string }> = {
  official: { color: 'green', label: '官方', description: '政府/官方机构数据' },
  high: { color: 'blue', label: '权威', description: '权威行业媒体/组织' },
  academic: { color: 'purple', label: '学术', description: '学术论文/研究机构' },
  community: { color: 'orange', label: '社区', description: '社区维护，可信但需验证' },
  aggregator: { color: 'cyan', label: '聚合', description: '聚合来源，可信度取决于原始来源' },
};

const SourceCard: React.FC<{ source: Source }> = ({ source }) => {
  const reliability = reliabilityConfig[source.reliability] || reliabilityConfig.community;

  return (
    <Card className="source-card" hoverable>
      <div className="source-header">
        <span className="source-name">{source.name}</span>
        <Tag color={reliability.color}>{reliability.label}</Tag>
      </div>
      <p className="source-description">{source.description}</p>
      <div className="source-meta">
        <span className="source-frequency">更新频率: {source.update_frequency || '-'}</span>
        {source.url && (
          <a href={source.url} target="_blank" rel="noopener noreferrer" className="source-link">
            <LinkOutlined /> 访问来源
          </a>
        )}
      </div>
      {source.requires_auth && (
        <Tag color="warning" style={{ marginTop: 8 }}>
          需要认证
        </Tag>
      )}
    </Card>
  );
};

const ReliabilityLegend: React.FC = () => (
  <div className="reliability-legend">
    {Object.entries(reliabilityConfig).map(([key, config]) => (
      <div key={key} className="legend-item">
        <Tag color={config.color}>{config.label}</Tag>
        <span>{config.description}</span>
      </div>
    ))}
  </div>
);

export const SourcesPage: React.FC = () => {
  const [sources, setSources] = useState<Source[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [sourcesData, statsData] = await Promise.all([
          api.listSources(),
          api.getStats(),
        ]);
        setSources(sourcesData);
        setStats(statsData);
      } catch (e) {
        console.error('Failed to load data:', e);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const groupedSources = {
    orbital: sources.filter((s) => s.type === 'api' && ['celestrak', 'spacetrack', 'n2yo'].includes(s.id)),
    metadata: sources.filter((s) => s.id === 'satnogs'),
    news: sources.filter((s) => s.type === 'website' || ['spaceflight_news_api', 'arxiv'].includes(s.id)),
    search: sources.filter((s) => s.type === 'ai_search'),
  };

  const tabItems = [
    {
      key: 'orbital',
      label: '轨道数据',
      children: (
        <List
          grid={{ gutter: 16, column: 2 }}
          dataSource={groupedSources.orbital}
          renderItem={(source) => (
            <List.Item>
              <SourceCard source={source} />
            </List.Item>
          )}
        />
      ),
    },
    {
      key: 'metadata',
      label: '卫星元数据',
      children: (
        <List
          grid={{ gutter: 16, column: 2 }}
          dataSource={groupedSources.metadata}
          renderItem={(source) => (
            <List.Item>
              <SourceCard source={source} />
            </List.Item>
          )}
        />
      ),
    },
    {
      key: 'news',
      label: '新闻来源',
      children: (
        <List
          grid={{ gutter: 16, column: 2 }}
          dataSource={groupedSources.news}
          renderItem={(source) => (
            <List.Item>
              <SourceCard source={source} />
            </List.Item>
          )}
        />
      ),
    },
    {
      key: 'search',
      label: 'AI 搜索',
      children: (
        <List
          grid={{ gutter: 16, column: 2 }}
          dataSource={groupedSources.search}
          renderItem={(source) => (
            <List.Item>
              <SourceCard source={source} />
            </List.Item>
          )}
        />
      ),
    },
  ];

  if (loading) {
    return (
      <Layout className="sources-layout">
        <Content className="sources-content loading">
          <Spin size="large" />
        </Content>
      </Layout>
    );
  }

  return (
    <Layout className="sources-layout">
      <Content className="sources-content">
        <div className="sources-header">
          <Link to="/">
            <Button type="text" icon={<ArrowLeftOutlined />}>
              返回主页
            </Button>
          </Link>
          <h1>数据来源</h1>
          <p className="subtitle">本系统的数据来自以下可信来源，每条信息均可追溯至原始出处。</p>
        </div>

        {/* 统计信息 */}
        {stats && (
          <Card className="stats-card">
            <Row gutter={24}>
              <Col span={6}>
                <Statistic title="总卫星数" value={stats.total_satellites} />
              </Col>
              <Col span={6}>
                <Statistic
                  title="星载 AI 卫星"
                  value={stats.special_satellites}
                  valueStyle={{ color: '#cf1322' }}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="待复核信息"
                  value={stats.pending_reviews}
                  valueStyle={{ color: '#faad14' }}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="已验证信息"
                  value={stats.verified_events}
                  prefix={<CheckCircleOutlined />}
                  valueStyle={{ color: '#52c41a' }}
                />
              </Col>
            </Row>
          </Card>
        )}

        {/* 来源分类 */}
        <Tabs items={tabItems} defaultActiveKey="orbital" />

        {/* 可信度说明 */}
        <Card title="可信度等级说明" className="legend-card">
          <ReliabilityLegend />
        </Card>
      </Content>
    </Layout>
  );
};

export default SourcesPage;
