/**
 * 卫星动态时间线组件（朋友圈）
 */
import { Timeline as AntTimeline, Tag, Empty, Tooltip } from 'antd';
import {
  InfoCircleOutlined,
  RocketOutlined,
  AlertOutlined,
  NotificationOutlined,
  SyncOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-cn';
import type { SatelliteEvent } from '../../types/satellite';
import './SatellitePanel.css';

dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

interface TimelineProps {
  events: SatelliteEvent[];
}

export const Timeline: React.FC<TimelineProps> = ({ events }) => {
  const getEventIcon = (type: string) => {
    switch (type) {
      case 'launch':
        return <RocketOutlined />;
      case 'anomaly':
        return <AlertOutlined />;
      case 'status_change':
        return <SyncOutlined />;
      case 'mission_update':
        return <NotificationOutlined />;
      default:
        return <InfoCircleOutlined />;
    }
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case 'launch':
        return 'green';
      case 'anomaly':
        return 'red';
      case 'status_change':
        return 'orange';
      case 'mission_update':
        return 'blue';
      default:
        return 'gray';
    }
  };

  const getEventTypeText = (type: string) => {
    switch (type) {
      case 'news':
        return '新闻';
      case 'launch':
        return '发射';
      case 'anomaly':
        return '异常';
      case 'status_change':
        return '状态变更';
      case 'mission_update':
        return '任务更新';
      default:
        return '动态';
    }
  };

  const getReviewStatusTag = (status: string) => {
    switch (status) {
      case 'verified':
        return <Tag color="green">已验证</Tag>;
      case 'rejected':
        return <Tag color="red">已驳回</Tag>;
      case 'flagged':
        return <Tag color="orange">待讨论</Tag>;
      default:
        return <Tag color="default">待复核</Tag>;
    }
  };

  const getReliabilityTag = (reliability?: string) => {
    if (!reliability) return null;
    const colors: Record<string, string> = {
      official: 'green',
      high: 'blue',
      academic: 'purple',
      community: 'orange',
      aggregator: 'cyan',
    };
    return (
      <Tag color={colors[reliability] || 'default'} style={{ marginLeft: 4 }}>
        {reliability}
      </Tag>
    );
  };

  if (events.length === 0) {
    return <Empty description="暂无动态" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }

  return (
    <div className="timeline-container">
      <AntTimeline mode="left">
        {events.map((event) => (
          <AntTimeline.Item
            key={event.id}
            dot={getEventIcon(event.event_type)}
            color={getEventColor(event.event_type)}
            label={
              <Tooltip title={event.event_date ? dayjs(event.event_date).format('YYYY-MM-DD HH:mm') : ''}>
                <span className="timeline-date">
                  {event.event_date ? dayjs(event.event_date).fromNow() : '-'}
                </span>
              </Tooltip>
            }
          >
            <div className="timeline-item">
              <div className="timeline-header">
                <Tag color={getEventColor(event.event_type)}>
                  {getEventTypeText(event.event_type)}
                </Tag>
                {getReviewStatusTag(event.review_status)}
              </div>

              <h4 className="timeline-title">{event.title || '无标题'}</h4>

              {event.summary && <p className="timeline-summary">{event.summary}</p>}

              <div className="timeline-footer">
                {event.source_name && (
                  <span className="timeline-source">
                    来源: {event.source_display_name || event.source_name}
                    {getReliabilityTag(event.source_reliability)}
                  </span>
                )}
                {event.source_url && (
                  <a
                    href={event.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="timeline-link"
                  >
                    <LinkOutlined /> 原文链接
                  </a>
                )}
              </div>

              {event.confidence_score && (
                <div className="timeline-confidence">
                  置信度: {(event.confidence_score * 100).toFixed(0)}%
                </div>
              )}
            </div>
          </AntTimeline.Item>
        ))}
      </AntTimeline>
    </div>
  );
};

export default Timeline;
