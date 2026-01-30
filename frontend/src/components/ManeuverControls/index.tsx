/**
 * 变轨控制面板
 */
import React from 'react';
import {
  Card,
  Select,
  Slider,
  InputNumber,
  Button,
  Space,
  Divider,
  Alert,
  Statistic,
  Row,
  Col,
  Typography,
  Steps,
  Tooltip,
  Collapse,
} from 'antd';
import {
  RocketOutlined,
  ThunderboltOutlined,
  RadarChartOutlined,
  ReloadOutlined,
  QuestionCircleOutlined,
  CheckCircleOutlined,
  AimOutlined,
} from '@ant-design/icons';
import { useManeuverStore } from '../../stores/maneuverStore';
import { useSatelliteStore } from '../../stores/satelliteStore';
import type { ThrustDirection } from '../../types/maneuver';
import CollisionDisplay from '../CollisionDisplay';
import './ManeuverControls.css';

const { Text, Paragraph } = Typography;

const THRUST_DIRECTIONS: { value: ThrustDirection; label: string; desc: string }[] = [
  { value: 'prograde', label: '顺行 (加速)', desc: '沿速度方向推进，提升轨道高度' },
  { value: 'retrograde', label: '逆行 (减速)', desc: '逆速度方向推进，降低轨道高度' },
  { value: 'radial_out', label: '径向外', desc: '远离地心方向，改变轨道形状' },
  { value: 'radial_in', label: '径向内', desc: '指向地心方向，改变轨道形状' },
  { value: 'normal', label: '法向', desc: '垂直于轨道面，改变轨道倾角' },
];

export const ManeuverControls: React.FC = () => {
  const {
    isSimulating,
    isLoading,
    error,
    selectedNoradId,
    thrustParams,
    orbitalElementsBefore,
    orbitalElementsAfter,
    deltaV,
    collisionPredictions,
    isCheckingCollisions,
    setThrustDirection,
    setAcceleration,
    setBurnDuration,
    startSimulation,
    resetSimulation,
    checkCollisions,
    clearError,
  } = useManeuverStore();

  const { selectedSatellite } = useSatelliteStore();

  // 同步选中的卫星
  React.useEffect(() => {
    if (selectedSatellite) {
      useManeuverStore.getState().setSelectedSatellite(selectedSatellite.norad_id);
    }
  }, [selectedSatellite]);

  const selectedDirection = THRUST_DIRECTIONS.find(
    (d) => d.value === thrustParams.direction
  );

  // 计算当前步骤
  const getCurrentStep = () => {
    if (!selectedNoradId) return 0;
    if (!isSimulating) return 1;
    if (collisionPredictions.length === 0) return 2;
    return 3;
  };

  return (
    <div className="maneuver-controls">
      {/* 使用说明折叠面板 */}
      <Collapse
        ghost
        items={[{
          key: 'help',
          label: (
            <Space>
              <QuestionCircleOutlined />
              <span>使用说明</span>
            </Space>
          ),
          children: (
            <div className="help-content">
              <Paragraph>
                <strong>变轨模拟</strong>用于演示卫星轨道机动的效果：
              </Paragraph>
              <ol>
                <li><strong>选择卫星</strong>：在地球上点击一颗卫星选中它</li>
                <li><strong>设置推力</strong>：
                  <ul>
                    <li><em>推力方向</em> - 发动机喷射方向</li>
                    <li><em>加速度</em> - 推力大小（典型值 0.01-0.5 m/s²）</li>
                    <li><em>燃烧时间</em> - 发动机工作时长</li>
                  </ul>
                </li>
                <li><strong>执行模拟</strong>：计算新轨道，地球上显示轨道变化</li>
                <li><strong>碰撞检测</strong>：检查新轨道是否与其他卫星相撞</li>
              </ol>
              <Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8 }}>
                <strong>轨道颜色说明：</strong><br/>
                白色虚线 = 原轨道 | 绿色实线 = 变轨后轨道 | 蓝色实线 = 避让轨道
              </Paragraph>
            </div>
          ),
        }]}
        className="help-collapse"
      />

      {/* 进度步骤 */}
      <Steps
        current={getCurrentStep()}
        size="small"
        className="maneuver-steps"
        items={[
          { title: '选卫星', icon: <AimOutlined /> },
          { title: '设参数', icon: <RocketOutlined /> },
          { title: '执行', icon: <ThunderboltOutlined /> },
          { title: '检测', icon: <RadarChartOutlined /> },
        ]}
      />

      <Card size="small" className="control-card">
        {!selectedNoradId ? (
          <Alert
            message="第一步：选择卫星"
            description="请在地球视图中点击一颗卫星将其选中，然后返回此面板设置变轨参数。"
            type="info"
            showIcon
          />
        ) : (
          <>
            {/* 当前选中的卫星 */}
            <div className="selected-satellite">
              <CheckCircleOutlined style={{ color: '#52c41a' }} />
              <span>已选中: <strong>{selectedSatellite?.name}</strong></span>
              <Text type="secondary">#{selectedNoradId}</Text>
            </div>

            {error && (
              <Alert
                message={error}
                type="error"
                closable
                onClose={clearError}
                style={{ marginBottom: 12 }}
              />
            )}

            <Divider style={{ margin: '12px 0' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>推力参数设置</Text>
            </Divider>

            {/* 推力方向 */}
            <div className="control-group">
              <label>
                推力方向
                <Tooltip title="发动机喷射方向决定轨道如何变化">
                  <QuestionCircleOutlined style={{ marginLeft: 4, cursor: 'help' }} />
                </Tooltip>
              </label>
              <Select
                value={thrustParams.direction}
                onChange={setThrustDirection}
                style={{ width: '100%' }}
                disabled={isLoading}
              >
                {THRUST_DIRECTIONS.map((d) => (
                  <Select.Option key={d.value} value={d.value}>
                    {d.label}
                  </Select.Option>
                ))}
              </Select>
              {selectedDirection && (
                <Text type="secondary" className="direction-desc">
                  {selectedDirection.desc}
                </Text>
              )}
            </div>

            {/* 加速度 */}
            <div className="control-group">
              <label>
                加速度: <strong>{thrustParams.acceleration_ms2.toFixed(2)}</strong> m/s²
                <Tooltip title="发动机推力除以卫星质量。典型卫星推力器：0.01~0.5 m/s²">
                  <QuestionCircleOutlined style={{ marginLeft: 4, cursor: 'help' }} />
                </Tooltip>
              </label>
              <Slider
                min={0.01}
                max={1}
                step={0.01}
                value={thrustParams.acceleration_ms2}
                onChange={setAcceleration}
                disabled={isLoading}
                tooltip={{ formatter: (v) => `${v} m/s²` }}
              />
              <div className="slider-labels">
                <span>微推力</span>
                <span>大推力</span>
              </div>
            </div>

            {/* 燃烧时间 */}
            <div className="control-group">
              <label>
                燃烧时间
                <Tooltip title="发动机持续工作的时间，越长速度变化越大">
                  <QuestionCircleOutlined style={{ marginLeft: 4, cursor: 'help' }} />
                </Tooltip>
              </label>
              <InputNumber
                min={1}
                max={600}
                value={thrustParams.burn_duration_s}
                onChange={(v) => setBurnDuration(v || 60)}
                style={{ width: '100%' }}
                disabled={isLoading}
                addonAfter="秒"
              />
            </div>

            {/* Delta-V 预览 */}
            <div className="delta-v-preview">
              <Statistic
                title={
                  <span>
                    预计速度变化 (Delta-V)
                    <Tooltip title="Delta-V = 加速度 × 时间，表示卫星速度的总变化量">
                      <QuestionCircleOutlined style={{ marginLeft: 4 }} />
                    </Tooltip>
                  </span>
                }
                value={(thrustParams.acceleration_ms2 * thrustParams.burn_duration_s).toFixed(2)}
                suffix="m/s"
                valueStyle={{ fontSize: 20 }}
              />
            </div>

            <Divider style={{ margin: '12px 0' }} />

            {/* 操作按钮 */}
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                onClick={startSimulation}
                loading={isLoading}
                block
                size="large"
              >
                {isSimulating ? '重新计算轨道' : '执行变轨模拟'}
              </Button>

              {isSimulating && (
                <>
                  <Button
                    icon={<RadarChartOutlined />}
                    onClick={checkCollisions}
                    loading={isCheckingCollisions}
                    block
                  >
                    检测碰撞风险
                  </Button>

                  <Button
                    icon={<ReloadOutlined />}
                    onClick={resetSimulation}
                    block
                    danger
                    ghost
                  >
                    重置模拟
                  </Button>
                </>
              )}
            </Space>

            {/* 轨道参数对比 */}
            {isSimulating && orbitalElementsBefore && orbitalElementsAfter && (
              <>
                <Divider style={{ margin: '12px 0' }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>轨道变化结果</Text>
                </Divider>
                <div className="orbital-comparison">
                  <Row gutter={8}>
                    <Col span={12}>
                      <Statistic
                        title="远地点高度"
                        value={orbitalElementsAfter.apogee_km.toFixed(0)}
                        suffix="km"
                        valueStyle={{
                          fontSize: 14,
                          color: orbitalElementsAfter.apogee_km > orbitalElementsBefore.apogee_km
                            ? '#52c41a' : '#ff4d4f'
                        }}
                      />
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        原: {orbitalElementsBefore.apogee_km.toFixed(0)} km
                        {orbitalElementsAfter.apogee_km > orbitalElementsBefore.apogee_km ? ' ↑' : ' ↓'}
                      </Text>
                    </Col>
                    <Col span={12}>
                      <Statistic
                        title="近地点高度"
                        value={orbitalElementsAfter.perigee_km.toFixed(0)}
                        suffix="km"
                        valueStyle={{
                          fontSize: 14,
                          color: orbitalElementsAfter.perigee_km > orbitalElementsBefore.perigee_km
                            ? '#52c41a' : '#ff4d4f'
                        }}
                      />
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        原: {orbitalElementsBefore.perigee_km.toFixed(0)} km
                        {orbitalElementsAfter.perigee_km > orbitalElementsBefore.perigee_km ? ' ↑' : ' ↓'}
                      </Text>
                    </Col>
                  </Row>
                  <Row gutter={8} style={{ marginTop: 8 }}>
                    <Col span={12}>
                      <Statistic
                        title="轨道周期"
                        value={orbitalElementsAfter.period_minutes.toFixed(1)}
                        suffix="分钟"
                        valueStyle={{ fontSize: 14 }}
                      />
                    </Col>
                    <Col span={12}>
                      <Statistic
                        title="消耗 Delta-V"
                        value={deltaV.toFixed(2)}
                        suffix="m/s"
                        valueStyle={{ fontSize: 14 }}
                      />
                    </Col>
                  </Row>
                </div>

                <Alert
                  message="轨道已更新"
                  description="地球视图中：白色虚线=原轨道，绿色实线=新轨道"
                  type="success"
                  showIcon
                  style={{ marginTop: 12 }}
                />
              </>
            )}
          </>
        )}
      </Card>

      {/* 碰撞检测结果 */}
      {isSimulating && <CollisionDisplay />}
    </div>
  );
};

export default ManeuverControls;
