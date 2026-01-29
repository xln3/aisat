/**
 * 演示模式页面 - 时间控制
 */
import { Suspense, lazy } from 'react';
import { Layout, Spin } from 'antd';
import TimeControls from '../components/TimeControls';
import '../App.css';

const { Content } = Layout;

const GlobeView = lazy(() => import('../components/GlobeView'));

function LoadingFallback() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', flexDirection: 'column', gap: 16 }}>
      <Spin size="large" />
      <span style={{ color: '#8892b0' }}>加载地球视图...</span>
    </div>
  );
}

export default function DemoPage() {
  return (
    <Layout className="main-layout">
      <Content className="map-content" style={{ position: 'relative' }}>
        <Suspense fallback={<LoadingFallback />}>
          <GlobeView />
        </Suspense>
        <TimeControls />
      </Content>
    </Layout>
  );
}
