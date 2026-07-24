/**
 * 卫星详情页面
 */
import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layout, Card, Descriptions, Button, Spin, Tag, Timeline, Empty, Space, Badge, Tooltip } from 'antd';
import {
  ArrowLeftOutlined,
  StarFilled,
  RobotOutlined,
  ThunderboltOutlined,
  WifiOutlined,
  CodeOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  FlagOutlined,
} from '@ant-design/icons';
import { useSatelliteStore } from '../stores/satelliteStore';

const { Content } = Layout;

const statusColors: Record<string, string> = {
  active: 'green',
  inactive: 'red',
  unknown: 'default',
};

const specialTagConfig: Record<string, { label: string; color: string; icon: React.ReactNode; description: string }> = {
  AI: { label: 'AI', color: 'blue', icon: <RobotOutlined />, description: '搭载人工智能处理能力' },
  ai: { label: 'AI', color: 'blue', icon: <RobotOutlined />, description: '搭载人工智能处理能力' },
  high_compute: { label: '高算力', color: 'purple', icon: <ThunderboltOutlined />, description: '具备高性能计算能力' },
  AI_SoC: { label: 'AI SoC', color: 'cyan', icon: <CodeOutlined />, description: '搭载嵌入式AI芯片' },
  ai_soc: { label: 'AI SoC', color: 'cyan', icon: <CodeOutlined />, description: '搭载嵌入式AI芯片' },
  AIRAN: { label: 'AIRAN', color: 'green', icon: <WifiOutlined />, description: 'AI赋能的无线接入网络' },
  airan: { label: 'AIRAN', color: 'green', icon: <WifiOutlined />, description: 'AI赋能的无线接入网络' },
};

const eventTypeColors: Record<string, string> = {
  launch: 'green',
  maneuver: 'blue',
  anomaly: 'red',
  news: 'default',
  tle_update: 'purple',
  status_change: 'orange',
  mission_update: 'cyan',
};

const reviewStatusConfig: Record<string, { color: string; icon: React.ReactNode }> = {
  pending: { color: 'gold', icon: <ClockCircleOutlined /> },
  verified: { color: 'green', icon: <CheckCircleOutlined /> },
  rejected: { color: 'red', icon: <CloseCircleOutlined /> },
  flagged: { color: 'orange', icon: <FlagOutlined /> },
};

export default function SatelliteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { selectedSatellite, selectedEvents, selectSatellite, loading } = useSatelliteStore();

  useEffect(() => {
    if (id) {
      selectSatellite(id);
    }
    return () => {
      selectSatellite(null);
    };
  }, [id]);

  if (loading || !selectedSatellite) {
    return (
      <Layout className="main-layout" style={{ padding: 24 }}>
        <Content style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <Spin size="large" />
        </Content>
      </Layout>
    );
  }

  const sat = selectedSatellite;

  return (
    <Layout className="main-layout" style={{ padding: 24 }}>
      <Content>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/data')}
          style={{ marginBottom: 16 }}
        >
          返回列表
        </Button>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          <Card
            title={
              <Space>
                <span style={{ color: '#00d4ff' }}>{sat.name}</span>
                {sat.is_special && (
                  <Badge count={<StarFilled style={{ color: '#faad14' }} />}>
                    <Tag color="gold">星载 AI/专用计算</Tag>
                  </Badge>
                )}
              </Space>
            }
            style={{ background: '#141b2d', borderColor: '#2d3a52' }}
            styles={{ header: { borderBottomColor: '#2d3a52' } }}
          >
            <Descriptions column={1} size="small">
              <Descriptions.Item label="NORAD ID">{sat.norad_id}</Descriptions.Item>
              <Descriptions.Item label="国际代号">{sat.intl_designator || '-'}</Descriptions.Item>
              <Descriptions.Item label="星座">{sat.constellation || '-'}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={statusColors[sat.status] || 'default'}>
                  {sat.status === 'active' ? '活跃' : sat.status === 'inactive' ? '非活跃' : '未知'}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="运营商">{sat.operator || '-'}</Descriptions.Item>
              <Descriptions.Item label="发射日期">
                {sat.launch_date ? new Date(sat.launch_date).toLocaleDateString() : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="衰落日期">
                {sat.decay_date ? new Date(sat.decay_date).toLocaleDateString() : '-'}
              </Descriptions.Item>
            </Descriptions>
          </Card>

          {/* 特种卫星信息卡片 */}
          {sat.is_special && sat.special_tags && sat.special_tags.length > 0 && (
            <Card
              title={
                <Space>
                  <StarFilled style={{ color: '#faad14' }} />
                  <span>特种能力</span>
                </Space>
              }
              style={{ background: '#141b2d', borderColor: '#2d3a52' }}
              styles={{ header: { borderBottomColor: '#2d3a52', color: '#faad14' } }}
            >
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {sat.special_tags.map((tag) => {
                  const config = specialTagConfig[tag] || { label: tag, color: 'default', icon: null, description: '' };
                  return (
                    <div key={tag} style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '8px 12px',
                      background: '#1f2940',
                      borderRadius: 8,
                    }}>
                      <Tag color={config.color} icon={config.icon} style={{ margin: 0 }}>
                        {config.label}
                      </Tag>
                      <span style={{ color: '#b0b8c8', fontSize: 13 }}>
                        {config.description}
                      </span>
                    </div>
                  );
                })}
              </Space>
            </Card>
          )}

          {/* 如果不是特种卫星，显示轨道参数卡片 */}
          {(!sat.is_special || !sat.special_tags || sat.special_tags.length === 0) && (
            <Card
              title="轨道参数"
              style={{ background: '#141b2d', borderColor: '#2d3a52' }}
              styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
            >
              <Descriptions column={1} size="small">
                <Descriptions.Item label="轨道类型">{sat.orbit_type || '-'}</Descriptions.Item>
                <Descriptions.Item label="远地点">{sat.apogee_km ? `${sat.apogee_km.toFixed(1)} km` : '-'}</Descriptions.Item>
                <Descriptions.Item label="近地点">{sat.perigee_km ? `${sat.perigee_km.toFixed(1)} km` : '-'}</Descriptions.Item>
                <Descriptions.Item label="倾角">{sat.inclination_deg ? `${sat.inclination_deg.toFixed(2)}°` : '-'}</Descriptions.Item>
                <Descriptions.Item label="周期">{sat.period_min ? `${sat.period_min.toFixed(2)} 分钟` : '-'}</Descriptions.Item>
              </Descriptions>
            </Card>
          )}

          {/* 特种卫星也显示轨道参数 */}
          {sat.is_special && sat.special_tags && sat.special_tags.length > 0 && (
            <Card
              title="轨道参数"
              style={{ background: '#141b2d', borderColor: '#2d3a52', gridColumn: '1 / -1' }}
              styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
            >
              <Descriptions column={2} size="small">
                <Descriptions.Item label="轨道类型">{sat.orbit_type || '-'}</Descriptions.Item>
                <Descriptions.Item label="周期">{sat.period_min ? `${sat.period_min.toFixed(2)} 分钟` : '-'}</Descriptions.Item>
                <Descriptions.Item label="远地点">{sat.apogee_km ? `${sat.apogee_km.toFixed(1)} km` : '-'}</Descriptions.Item>
                <Descriptions.Item label="近地点">{sat.perigee_km ? `${sat.perigee_km.toFixed(1)} km` : '-'}</Descriptions.Item>
                <Descriptions.Item label="倾角">{sat.inclination_deg ? `${sat.inclination_deg.toFixed(2)}°` : '-'}</Descriptions.Item>
              </Descriptions>
            </Card>
          )}

          <Card
            title="TLE 数据"
            style={{ background: '#141b2d', borderColor: '#2d3a52', gridColumn: '1 / -1' }}
            styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
          >
            {sat.tle_line1 && sat.tle_line2 ? (
              <pre style={{
                background: '#0a0e1a',
                padding: 16,
                borderRadius: 4,
                fontFamily: 'monospace',
                fontSize: 12,
                color: '#8892b0',
                overflow: 'auto',
              }}>
                {sat.tle_line1}
                {'\n'}
                {sat.tle_line2}
              </pre>
            ) : (
              <Empty description="无 TLE 数据" />
            )}
            {sat.tle_epoch && (
              <div style={{ marginTop: 8, color: '#8892b0', fontSize: 12 }}>
                TLE 更新时间: {new Date(sat.tle_epoch).toLocaleString()}
              </div>
            )}
          </Card>

          <Card
            title="事件时间线"
            style={{ background: '#141b2d', borderColor: '#2d3a52', gridColumn: '1 / -1' }}
            styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
          >
            {selectedEvents.length > 0 ? (
              <Timeline
                items={selectedEvents.map((event) => {
                  const reviewConfig = reviewStatusConfig[event.review_status] || reviewStatusConfig.pending;
                  return {
                    color: eventTypeColors[event.event_type] || 'gray',
                    children: (
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                          {event.title}
                          <Tooltip title={`复核状态: ${event.review_status}`}>
                            <Tag color={reviewConfig.color} icon={reviewConfig.icon} style={{ marginLeft: 8 }}>
                              {event.review_status === 'pending' ? '待复核' :
                               event.review_status === 'verified' ? '已验证' :
                               event.review_status === 'rejected' ? '已驳回' : '已标记'}
                            </Tag>
                          </Tooltip>
                        </div>
                        <div style={{ fontSize: 12, color: '#8892b0' }}>
                          {event.event_date ? new Date(event.event_date).toLocaleString() : '-'}
                          {event.source_name && ` | 来源: ${event.source_name}`}
                        </div>
                        {(event.summary || event.description) && (
                          <div style={{ fontSize: 12, marginTop: 4, color: '#b0b8c8' }}>
                            {event.summary || event.description}
                          </div>
                        )}
                      </div>
                    ),
                  };
                })}
              />
            ) : (
              <Empty description="暂无事件记录" />
            )}
          </Card>
        </div>
      </Content>
    </Layout>
  );
}
