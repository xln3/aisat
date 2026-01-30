/**
 * 时间控制组件
 */
import { useEffect } from 'react';
import { Button, Select, DatePicker, Space, Tooltip, Tag } from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTimeControlStore } from '../../stores/timeControlStore';
import './TimeControls.css';

const multiplierOptions = [
  { label: '1x', value: 1 },
  { label: '10x', value: 10 },
  { label: '100x', value: 100 },
  { label: '1000x', value: 1000 },
];

export default function TimeControls() {
  const {
    mode,
    simulationTime,
    multiplier,
    isPaused,
    setMode,
    setMultiplier,
    jumpToTime,
    tick,
    togglePause,
    reset,
  } = useTimeControlStore();

  useEffect(() => {
    if (mode === 'realtime') {
      setMode('simulation');
    }
  }, []);

  // 使用 requestAnimationFrame 实现平滑的60fps动画
  useEffect(() => {
    if (mode !== 'simulation' || isPaused) return;

    let animationFrameId: number;
    let lastFrameTime = performance.now();

    const animate = (currentTime: number) => {
      const deltaMs = currentTime - lastFrameTime;

      // 只在达到目标帧间隔时更新，避免过于频繁的更新
      if (deltaMs >= 16) { // ~60fps
        tick(deltaMs);
        lastFrameTime = currentTime;
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [mode, isPaused, tick]);

  const daysDiff = Math.abs(dayjs(simulationTime).diff(dayjs(), 'day'));
  const showWarning = daysDiff > 7;

  return (
    <div className="time-controls">
      <div className="time-controls-inner">
        <div className="time-display">
          <ClockCircleOutlined style={{ marginRight: 8, color: '#00d4ff' }} />
          <span className="time-value">
            {dayjs(simulationTime).format('YYYY-MM-DD HH:mm:ss')}
          </span>
          {showWarning && (
            <Tooltip title="TLE 预测精度在 7 天后会显著下降">
              <Tag color="warning" style={{ marginLeft: 8 }}>
                预测精度降低
              </Tag>
            </Tooltip>
          )}
        </div>

        <Space className="time-actions">
          <Tooltip title={isPaused ? '播放' : '暂停'}>
            <Button
              type="text"
              icon={isPaused ? <PlayCircleOutlined /> : <PauseCircleOutlined />}
              onClick={togglePause}
              className="time-btn"
            />
          </Tooltip>

          <Select
            value={multiplier}
            onChange={setMultiplier}
            options={multiplierOptions}
            className="speed-select"
            popupClassName="speed-dropdown"
          />

          <DatePicker
            showTime
            value={dayjs(simulationTime)}
            onChange={(date) => date && jumpToTime(date.toDate())}
            format="YYYY-MM-DD HH:mm"
            className="time-picker"
            allowClear={false}
          />

          <Tooltip title="回到现在">
            <Button
              type="text"
              icon={<ReloadOutlined />}
              onClick={reset}
              className="time-btn"
            />
          </Tooltip>
        </Space>
      </div>
    </div>
  );
}
