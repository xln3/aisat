/**
 * 演示模式页面 - 时间控制与变轨模拟
 */
import { Suspense, lazy, useEffect, useState } from 'react';
import { Layout, Spin, Button, Drawer } from 'antd';
import { RocketOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import TimeControls from '../components/TimeControls';
import SatellitePanel from '../components/SatellitePanel';
import ManeuverControls from '../components/ManeuverControls';
import LoadingProgress from '../components/LoadingProgress';
import { useSatelliteStore } from '../stores/satelliteStore';
import '../App.css';

const { Sider, Content } = Layout;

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
  const [showManeuver, setShowManeuver] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(true);
  const {
    loadSatellitesWithProgress,
    loadingProgress,
    selectedSatellite
  } = useSatelliteStore();

  // 加载卫星数据
  useEffect(() => {
    loadSatellitesWithProgress({ page_size: 15000 });
  }, []);

  // 选中卫星时自动展开右侧面板
  useEffect(() => {
    if (selectedSatellite) {
      setRightCollapsed(false);
    }
  }, [selectedSatellite]);

  return (
    <Layout className="main-layout">
      <Content className="map-content" style={{ position: 'relative' }}>
        <Suspense fallback={<LoadingFallback />}>
          <GlobeView />
        </Suspense>
        <TimeControls />

        {loadingProgress.isLoading && (
          <div style={{
            position: 'absolute',
            top: 80,
            left: 16,
            zIndex: 100,
            background: 'rgba(20, 27, 45, 0.95)',
            padding: '8px 12px',
            borderRadius: 6,
            border: '1px solid #2d3a52',
          }}>
            <LoadingProgress {...loadingProgress} compact />
          </div>
        )}

        {/* 变轨模拟入口按钮 */}
        <Button
          type="primary"
          icon={<RocketOutlined />}
          onClick={() => setShowManeuver(true)}
          style={{
            position: 'absolute',
            top: 16,
            left: 16,
            zIndex: 100,
          }}
        >
          变轨模拟
        </Button>

        {/* 变轨模拟抽屉 */}
        <Drawer
          title="变轨模拟"
          placement="left"
          open={showManeuver}
          onClose={() => setShowManeuver(false)}
          width={360}
          mask={false}
          styles={{
            header: {
              background: '#141b2d',
              borderBottom: '1px solid #2d3a52',
              color: '#00d4ff',
            },
            body: {
              padding: 12,
              background: '#141b2d',
            },
          }}
          rootClassName="maneuver-drawer"
        >
          <ManeuverControls />
        </Drawer>

        {/* 右侧展开按钮 */}
        <div
          className="sider-toggle sider-toggle-right"
          onClick={() => setRightCollapsed(!rightCollapsed)}
          style={{ zIndex: 100 }}
        >
          {rightCollapsed ? <LeftOutlined /> : <RightOutlined />}
        </div>
      </Content>

      {/* 右侧卫星详情面板 */}
      <Sider
        width={400}
        collapsedWidth={0}
        collapsible
        collapsed={rightCollapsed}
        trigger={null}
        theme="dark"
        className="detail-sider"
      >
        <SatellitePanel onClose={() => setRightCollapsed(true)} />
      </Sider>
    </Layout>
  );
}
