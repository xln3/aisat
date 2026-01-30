/**
 * 碰撞预警显示组件
 */
import React from 'react';
import {
  Card,
  List,
  Tag,
  Button,
  Switch,
  Space,
  Typography,
  Tooltip,
  Empty,
} from 'antd';
import {
  WarningOutlined,
  SafetyOutlined,
  ClockCircleOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { useManeuverStore } from '../../stores/maneuverStore';
import type { CollisionPrediction, RiskLevel } from '../../types/maneuver';
import './CollisionDisplay.css';

const { Text } = Typography;

const RISK_CONFIG: Record<RiskLevel, { color: string; label: string; className: string }> = {
  critical: { color: '#ff4d4f', label: '高危', className: 'risk-critical' },
  warning: { color: '#faad14', label: '警告', className: 'risk-warning' },
  safe: { color: '#52c41a', label: '安全', className: 'risk-safe' },
};

export const CollisionDisplay: React.FC = () => {
  const {
    collisionPredictions,
    avoidanceManeuver,
    showAvoidance,
    isLoading,
    generateAvoidance,
    toggleAvoidanceView,
    clearAvoidance,
  } = useManeuverStore();

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatTimeRemaining = (isoString: string) => {
    const diff = new Date(isoString).getTime() - Date.now();
    if (diff < 0) return '已过';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) {
      return `${hours}小时${minutes}分钟后`;
    }
    return `${minutes}分钟后`;
  };

  const renderCollisionItem = (collision: CollisionPrediction) => {
    const config = RISK_CONFIG[collision.risk_level];

    return (
      <List.Item
        className={`collision-item ${config.className}`}
        actions={[
          collision.risk_level !== 'safe' && (
            <Button
              size="small"
              type="primary"
              ghost
              loading={isLoading}
              onClick={() => generateAvoidance(collision)}
              icon={<SafetyOutlined />}
            >
              避让方案
            </Button>
          ),
        ].filter(Boolean)}
      >
        <List.Item.Meta
          title={
            <Space>
              <Tag color={config.color}>{config.label}</Tag>
              <Text strong>{collision.secondary_name}</Text>
              <Text type="secondary">#{collision.secondary_norad_id}</Text>
            </Space>
          }
          description={
            <div className="collision-details">
              <div className="detail-row">
                <ClockCircleOutlined />
                <span>
                  TCA: {formatTime(collision.tca)}
                  <Text type="secondary" style={{ marginLeft: 8 }}>
                    ({formatTimeRemaining(collision.tca)})
                  </Text>
                </span>
              </div>
              <div className="detail-row">
                <SwapOutlined />
                <span>
                  最近距离: <Text strong>{collision.miss_distance_km.toFixed(2)} km</Text>
                </span>
              </div>
              <div className="detail-row">
                <WarningOutlined />
                <span>
                  相对速度: {collision.relative_velocity_km_s.toFixed(2)} km/s
                </span>
              </div>
            </div>
          }
        />
      </List.Item>
    );
  };

  if (collisionPredictions.length === 0) {
    return (
      <Card
        title={
          <Space>
            <SafetyOutlined style={{ color: '#52c41a' }} />
            <span>碰撞检测</span>
          </Space>
        }
        size="small"
      >
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="未检测到碰撞风险"
        />
      </Card>
    );
  }

  const criticalCount = collisionPredictions.filter(c => c.risk_level === 'critical').length;
  const warningCount = collisionPredictions.filter(c => c.risk_level === 'warning').length;

  return (
    <Card
      title={
        <Space>
          <WarningOutlined style={{ color: criticalCount > 0 ? '#ff4d4f' : '#faad14' }} />
          <span>碰撞预警</span>
          {criticalCount > 0 && <Tag color="red">{criticalCount} 高危</Tag>}
          {warningCount > 0 && <Tag color="orange">{warningCount} 警告</Tag>}
        </Space>
      }
      size="small"
      className="collision-card"
    >
      <List
        dataSource={collisionPredictions}
        renderItem={renderCollisionItem}
        size="small"
      />

      {/* 避让方案显示 */}
      {avoidanceManeuver && (
        <div className="avoidance-section">
          <div className="avoidance-header">
            <Space>
              <SafetyOutlined style={{ color: '#52c41a' }} />
              <Text strong>避让方案</Text>
            </Space>
            <Space>
              <Tooltip title="切换显示避让后轨道">
                <Switch
                  checked={showAvoidance}
                  onChange={toggleAvoidanceView}
                  checkedChildren="避让轨道"
                  unCheckedChildren="原轨道"
                  size="small"
                />
              </Tooltip>
              <Button size="small" onClick={clearAvoidance}>
                清除
              </Button>
            </Space>
          </div>
          <div className="avoidance-details">
            <div className="detail-item">
              <Text type="secondary">机动时刻</Text>
              <Text>{formatTime(avoidanceManeuver.burn_epoch)}</Text>
            </div>
            <div className="detail-item">
              <Text type="secondary">TCA前</Text>
              <Text>{avoidanceManeuver.lead_time_minutes.toFixed(0)} 分钟</Text>
            </div>
            <div className="detail-item">
              <Text type="secondary">Delta-V</Text>
              <Text strong>{avoidanceManeuver.delta_v_ms.toFixed(2)} m/s</Text>
            </div>
            <div className="detail-item">
              <Text type="secondary">新距离</Text>
              <Text style={{ color: '#52c41a' }}>
                {avoidanceManeuver.new_miss_distance_km.toFixed(2)} km
              </Text>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};

export default CollisionDisplay;
