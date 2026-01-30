import React from 'react';
import { Progress, Space } from 'antd';
import { LoadingOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import './LoadingProgress.css';

interface LoadingProgressProps {
  current: number;
  total: number;
  percentage: number;
  isLoading: boolean;
  error?: string | null;
  compact?: boolean;
}

export const LoadingProgress: React.FC<LoadingProgressProps> = ({
  current,
  total,
  percentage,
  isLoading,
  error,
  compact = false,
}) => {
  if (!isLoading && !error && percentage === 0) {
    return null;
  }

  if (compact) {
    return (
      <div className="loading-progress-compact">
        {isLoading ? (
          <Space size="small">
            <LoadingOutlined style={{ color: '#00d4ff' }} />
            <span style={{ color: '#8892b0', fontSize: 12 }}>
              {current.toLocaleString()} / {total.toLocaleString()}
            </span>
          </Space>
        ) : error ? (
          <Space size="small">
            <CloseCircleOutlined style={{ color: '#f5222d' }} />
            <span style={{ color: '#f5222d', fontSize: 12 }}>加载失败</span>
          </Space>
        ) : (
          <Space size="small">
            <CheckCircleOutlined style={{ color: '#52c41a' }} />
            <span style={{ color: '#52c41a', fontSize: 12 }}>
              {total.toLocaleString()} 颗卫星
            </span>
          </Space>
        )}
      </div>
    );
  }

  return (
    <div className="loading-progress-card">
      <div className="progress-header">
        {isLoading ? (
          <>
            <LoadingOutlined style={{ color: '#00d4ff', marginRight: 8 }} />
            <span>正在加载卫星数据...</span>
          </>
        ) : error ? (
          <>
            <CloseCircleOutlined style={{ color: '#f5222d', marginRight: 8 }} />
            <span>加载失败</span>
          </>
        ) : (
          <>
            <CheckCircleOutlined style={{ color: '#52c41a', marginRight: 8 }} />
            <span>加载完成</span>
          </>
        )}
      </div>

      <Progress
        percent={percentage}
        status={error ? 'exception' : isLoading ? 'active' : 'success'}
        strokeColor={{
          '0%': '#00d4ff',
          '100%': '#00a8cc',
        }}
        trailColor="#2d3a52"
      />

      <div className="progress-info">
        <span className="progress-count">
          已加载: {current.toLocaleString()} / {total.toLocaleString()} 颗卫星
        </span>
        {error && (
          <span className="progress-error">{error}</span>
        )}
      </div>
    </div>
  );
};

export default LoadingProgress;
