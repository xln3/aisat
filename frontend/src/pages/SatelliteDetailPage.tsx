/**
 * 卫星详情页面
 */
import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layout, Card, Descriptions, Button, Spin, Tag, Timeline, Empty } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useSatelliteStore } from '../stores/satelliteStore';

const { Content } = Layout;

const statusColors: Record<string, string> = {
  active: 'green',
  inactive: 'red',
  unknown: 'default',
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
            title={<span style={{ color: '#00d4ff' }}>{sat.name}</span>}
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
                items={selectedEvents.map((event) => ({
                  color: event.event_type === 'launch' ? 'green' :
                         event.event_type === 'maneuver' ? 'blue' : 'gray',
                  children: (
                    <div>
                      <div style={{ fontWeight: 500 }}>{event.title}</div>
                      <div style={{ fontSize: 12, color: '#8892b0' }}>
                        {event.event_date ? new Date(event.event_date).toLocaleString() : '-'}
                      </div>
                      {event.description && (
                        <div style={{ fontSize: 12, marginTop: 4 }}>{event.description}</div>
                      )}
                    </div>
                  ),
                }))}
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
