/**
 * 新闻动态页面
 */
import { useEffect, useState } from 'react';
import { Layout, Card, List, Tag, Empty, Spin, Select, Space } from 'antd';
import { CalendarOutlined, RocketOutlined, ToolOutlined, BellOutlined } from '@ant-design/icons';
import * as api from '../services/api';
import type { SatelliteEvent } from '../types/satellite';

const { Content } = Layout;

const eventTypeConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  launch: { label: '发射', color: 'green', icon: <RocketOutlined /> },
  maneuver: { label: '机动', color: 'blue', icon: <ToolOutlined /> },
  anomaly: { label: '异常', color: 'red', icon: <BellOutlined /> },
  news: { label: '新闻', color: 'default', icon: <CalendarOutlined /> },
  tle_update: { label: 'TLE更新', color: 'purple', icon: <CalendarOutlined /> },
};

export default function NewsPage() {
  const [events, setEvents] = useState<SatelliteEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventType, setEventType] = useState<string | undefined>(undefined);

  useEffect(() => {
    loadEvents();
  }, [eventType]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const response = await api.listEvents({
        page_size: 100,
        event_type: eventType,
      });
      setEvents(response.items);
    } catch (e) {
      console.error('Failed to load events:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout className="main-layout" style={{ padding: 24 }}>
      <Content style={{ maxWidth: 900, margin: '0 auto' }}>
        <Card
          title="卫星动态"
          style={{ background: '#141b2d', borderColor: '#2d3a52' }}
          styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
          extra={
            <Space>
              <span style={{ color: '#8892b0', fontSize: 13 }}>筛选：</span>
              <Select
                placeholder="事件类型"
                allowClear
                style={{ width: 120 }}
                onChange={setEventType}
                options={Object.entries(eventTypeConfig).map(([value, { label }]) => ({
                  label,
                  value,
                }))}
              />
            </Space>
          }
        >
          {loading ? (
            <div style={{ textAlign: 'center', padding: 48 }}>
              <Spin size="large" />
            </div>
          ) : events.length === 0 ? (
            <Empty description="暂无动态" />
          ) : (
            <List
              itemLayout="vertical"
              dataSource={events}
              renderItem={(event) => {
                const config = eventTypeConfig[event.event_type] || eventTypeConfig.news;
                return (
                  <List.Item
                    key={event.id}
                    style={{
                      borderBottom: '1px solid #2d3a52',
                      padding: '16px 0',
                    }}
                  >
                    <List.Item.Meta
                      avatar={
                        <div style={{
                          width: 40,
                          height: 40,
                          borderRadius: 8,
                          background: '#1f2940',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 18,
                          color: '#00d4ff',
                        }}>
                          {config.icon}
                        </div>
                      }
                      title={
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ color: '#e6f0ff' }}>{event.title}</span>
                          <Tag color={config.color}>{config.label}</Tag>
                        </div>
                      }
                      description={
                        <div style={{ color: '#8892b0', fontSize: 12 }}>
                          <CalendarOutlined style={{ marginRight: 4 }} />
                          {event.event_date ? new Date(event.event_date).toLocaleString() : '-'}
                          {event.satellite_name && (
                            <span style={{ marginLeft: 16 }}>
                              🛰️ {event.satellite_name}
                            </span>
                          )}
                        </div>
                      }
                    />
                    {event.description && (
                      <div style={{ color: '#b0b8c8', marginTop: 8, paddingLeft: 56 }}>
                        {event.description}
                      </div>
                    )}
                  </List.Item>
                );
              }}
            />
          )}
        </Card>
      </Content>
    </Layout>
  );
}
