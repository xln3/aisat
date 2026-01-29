/**
 * 新闻动态与复核页面
 */
import { useEffect, useState } from 'react';
import {
  Layout,
  Card,
  List,
  Tag,
  Empty,
  Spin,
  Select,
  Space,
  Button,
  Modal,
  Input,
  message,
  Tooltip,
  Progress,
  Tabs,
  Badge,
} from 'antd';
import {
  CalendarOutlined,
  RocketOutlined,
  ToolOutlined,
  BellOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FlagOutlined,
  ExclamationCircleOutlined,
  LinkOutlined,
  SafetyCertificateOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import * as api from '../services/api';
import type { SatelliteEvent } from '../types/satellite';

const { Content } = Layout;
const { TextArea } = Input;

const eventTypeConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  launch: { label: '发射', color: 'green', icon: <RocketOutlined /> },
  maneuver: { label: '机动', color: 'blue', icon: <ToolOutlined /> },
  anomaly: { label: '异常', color: 'red', icon: <BellOutlined /> },
  news: { label: '新闻', color: 'default', icon: <CalendarOutlined /> },
  tle_update: { label: 'TLE更新', color: 'purple', icon: <CalendarOutlined /> },
  status_change: { label: '状态变更', color: 'orange', icon: <ExclamationCircleOutlined /> },
  mission_update: { label: '任务更新', color: 'cyan', icon: <ToolOutlined /> },
};

const reviewStatusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending: { label: '待复核', color: 'gold', icon: <ClockCircleOutlined /> },
  verified: { label: '已验证', color: 'green', icon: <CheckCircleOutlined /> },
  rejected: { label: '已驳回', color: 'red', icon: <CloseCircleOutlined /> },
  flagged: { label: '已标记', color: 'orange', icon: <FlagOutlined /> },
};

const reliabilityConfig: Record<string, { label: string; color: string }> = {
  official: { label: '官方', color: 'green' },
  high: { label: '高可信', color: 'blue' },
  academic: { label: '学术', color: 'purple' },
  community: { label: '社区', color: 'cyan' },
  aggregator: { label: '聚合', color: 'default' },
};

export default function NewsPage() {
  const [events, setEvents] = useState<SatelliteEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventType, setEventType] = useState<string | undefined>(undefined);
  const [reviewStatus, setReviewStatus] = useState<string | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<string>('all');

  // 复核相关状态
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<SatelliteEvent | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewAction, setReviewAction] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // 统计
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    loadEvents();
    loadPendingCount();
  }, [eventType, reviewStatus, activeTab]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      let status = reviewStatus;
      if (activeTab === 'pending') {
        status = 'pending';
      } else if (activeTab === 'reviewed') {
        status = undefined; // 会在下面过滤
      }

      const response = await api.listEvents({
        page_size: 100,
        event_type: eventType,
        review_status: status,
      });

      let items = response.items;

      // 如果是已复核标签，过滤出非pending的
      if (activeTab === 'reviewed') {
        items = items.filter((e) => e.review_status !== 'pending');
      }

      setEvents(items);
    } catch (e) {
      console.error('Failed to load events:', e);
      message.error('加载事件失败');
    } finally {
      setLoading(false);
    }
  };

  const loadPendingCount = async () => {
    try {
      const pending = await api.getPendingEvents(1);
      // 这里简单估算，实际应该从API获取总数
      const response = await api.listEvents({ review_status: 'pending', page_size: 1 });
      setPendingCount(response.total);
    } catch (e) {
      // 忽略错误
    }
  };

  const openReviewModal = (event: SatelliteEvent, action: string) => {
    setSelectedEvent(event);
    setReviewAction(action);
    setReviewNotes('');
    setReviewModalVisible(true);
  };

  const handleReview = async () => {
    if (!selectedEvent) return;

    setSubmitting(true);
    try {
      await api.reviewEvent(selectedEvent.id, {
        action: reviewAction,
        notes: reviewNotes,
        reviewer: 'admin', // 实际应该从登录用户获取
      });

      message.success(
        reviewAction === 'verify'
          ? '已验证'
          : reviewAction === 'reject'
            ? '已驳回'
            : reviewAction === 'flag'
              ? '已标记'
              : '已取消标记'
      );

      setReviewModalVisible(false);
      loadEvents();
      loadPendingCount();
    } catch (e) {
      message.error('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const renderConfidenceScore = (score: number) => {
    const percent = Math.round(score * 100);
    let status: 'success' | 'normal' | 'exception' = 'normal';
    if (percent >= 80) status = 'success';
    else if (percent < 50) status = 'exception';

    return (
      <Tooltip title={`置信度: ${percent}%`}>
        <Progress
          type="circle"
          percent={percent}
          size={32}
          status={status}
          format={() => `${percent}`}
          strokeWidth={8}
        />
      </Tooltip>
    );
  };

  const renderReviewActions = (event: SatelliteEvent) => {
    if (event.review_status === 'pending') {
      return (
        <Space size="small">
          <Button
            type="primary"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => openReviewModal(event, 'verify')}
          >
            验证
          </Button>
          <Button
            danger
            size="small"
            icon={<CloseCircleOutlined />}
            onClick={() => openReviewModal(event, 'reject')}
          >
            驳回
          </Button>
          <Button
            size="small"
            icon={<FlagOutlined />}
            onClick={() => openReviewModal(event, 'flag')}
          >
            标记
          </Button>
        </Space>
      );
    } else if (event.review_status === 'flagged') {
      return (
        <Button
          size="small"
          icon={<FlagOutlined />}
          onClick={() => openReviewModal(event, 'unflag')}
        >
          取消标记
        </Button>
      );
    }
    return null;
  };

  const renderEventItem = (event: SatelliteEvent) => {
    const typeConfig = eventTypeConfig[event.event_type] || eventTypeConfig.news;
    const statusConfig = reviewStatusConfig[event.review_status] || reviewStatusConfig.pending;
    const relConfig = event.source_reliability
      ? reliabilityConfig[event.source_reliability]
      : null;

    return (
      <List.Item
        key={event.id}
        style={{
          borderBottom: '1px solid #2d3a52',
          padding: '16px 0',
        }}
        actions={[renderReviewActions(event)]}
      >
        <List.Item.Meta
          avatar={
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                background: '#1f2940',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 18,
                color: '#00d4ff',
              }}
            >
              {typeConfig.icon}
            </div>
          }
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ color: '#e6f0ff' }}>{event.title}</span>
              <Tag color={typeConfig.color}>{typeConfig.label}</Tag>
              <Tag color={statusConfig.color} icon={statusConfig.icon}>
                {statusConfig.label}
              </Tag>
              {relConfig && <Tag color={relConfig.color}>{relConfig.label}</Tag>}
            </div>
          }
          description={
            <div style={{ color: '#8892b0', fontSize: 12 }}>
              <Space wrap>
                <span>
                  <CalendarOutlined style={{ marginRight: 4 }} />
                  {event.event_date ? new Date(event.event_date).toLocaleString() : '-'}
                </span>
                {event.satellite_name && <span>🛰️ {event.satellite_name}</span>}
                {event.source_name && (
                  <span>
                    <SafetyCertificateOutlined style={{ marginRight: 4 }} />
                    {event.source_display_name || event.source_name}
                  </span>
                )}
                {event.source_url && (
                  <a
                    href={event.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#00d4ff' }}
                  >
                    <LinkOutlined /> 来源链接
                  </a>
                )}
              </Space>
            </div>
          }
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 16,
            marginTop: 8,
            paddingLeft: 56,
          }}
        >
          <div style={{ flex: 1 }}>
            {(event.summary || event.content) && (
              <div style={{ color: '#b0b8c8', marginBottom: 8 }}>
                {event.summary || event.content?.slice(0, 200)}
                {event.content && event.content.length > 200 && '...'}
              </div>
            )}
            {event.reviewed_by && (
              <div style={{ color: '#6b7a96', fontSize: 12 }}>
                复核: {event.reviewed_by} @ {new Date(event.reviewed_at!).toLocaleString()}
                {event.review_notes && ` - ${event.review_notes}`}
              </div>
            )}
          </div>
          <div>{renderConfidenceScore(event.confidence_score)}</div>
        </div>
      </List.Item>
    );
  };

  return (
    <Layout className="main-layout" style={{ padding: 24 }}>
      <Content style={{ maxWidth: 1000, margin: '0 auto' }}>
        <Card
          title="卫星动态与信息复核"
          style={{ background: '#141b2d', borderColor: '#2d3a52' }}
          styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
        >
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: 'all',
                label: '全部事件',
              },
              {
                key: 'pending',
                label: (
                  <Badge count={pendingCount} size="small" offset={[8, 0]}>
                    <span>待复核</span>
                  </Badge>
                ),
              },
              {
                key: 'reviewed',
                label: '已复核',
              },
            ]}
            tabBarExtraContent={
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
                {activeTab === 'all' && (
                  <Select
                    placeholder="复核状态"
                    allowClear
                    style={{ width: 120 }}
                    onChange={setReviewStatus}
                    options={Object.entries(reviewStatusConfig).map(([value, { label }]) => ({
                      label,
                      value,
                    }))}
                  />
                )}
              </Space>
            }
          />

          {loading ? (
            <div style={{ textAlign: 'center', padding: 48 }}>
              <Spin size="large" />
            </div>
          ) : events.length === 0 ? (
            <Empty description="暂无动态" />
          ) : (
            <List itemLayout="vertical" dataSource={events} renderItem={renderEventItem} />
          )}
        </Card>

        {/* 复核确认对话框 */}
        <Modal
          title={
            reviewAction === 'verify'
              ? '确认验证'
              : reviewAction === 'reject'
                ? '确认驳回'
                : reviewAction === 'flag'
                  ? '标记事件'
                  : '取消标记'
          }
          open={reviewModalVisible}
          onOk={handleReview}
          onCancel={() => setReviewModalVisible(false)}
          confirmLoading={submitting}
          okText="确认"
          cancelText="取消"
        >
          {selectedEvent && (
            <div>
              <p>
                <strong>标题：</strong>
                {selectedEvent.title}
              </p>
              <p>
                <strong>来源：</strong>
                {selectedEvent.source_display_name || selectedEvent.source_name || '未知'}
              </p>
              <p>
                <strong>置信度：</strong>
                {Math.round(selectedEvent.confidence_score * 100)}%
              </p>
              <TextArea
                placeholder="复核备注（可选）"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={3}
                style={{ marginTop: 16 }}
              />
            </div>
          )}
        </Modal>
      </Content>
    </Layout>
  );
}
