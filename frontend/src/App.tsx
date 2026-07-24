/**
 * 特种卫星追踪系统 - 主应用
 */
import { useEffect, Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Layout, Card, Spin, Alert } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { useSatelliteStore } from './stores/satelliteStore';
import { SearchPanel, ViewToggle } from './components/Controls';
import SatellitePanel from './components/SatellitePanel';
import Header from './components/Header';
import LoadingProgress from './components/LoadingProgress';
import SourcesPage from './pages/SourcesPage';
import DemoPage from './pages/DemoPage';
import DataPage from './pages/DataPage';
import SatelliteDetailPage from './pages/SatelliteDetailPage';
import AboutPage from './pages/AboutPage';
import NewsPage from './pages/NewsPage';
import EducationPage from './pages/EducationPage';
import ArticlePage from './pages/EducationPage/ArticlePage';
import CategoryPage from './pages/EducationPage/CategoryPage';
import ReferencesPage from './pages/EducationPage/ReferencesPage';
import AdminPage from './pages/AdminPage';
import './App.css';

const { Sider, Content } = Layout;

// 懒加载 Cesium 组件（避免阻塞初始渲染）
const GlobeView = lazy(() => import('./components/GlobeView'));
const MapView = lazy(() => import('./components/MapView'));

function LoadingFallback() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', flexDirection: 'column', gap: 16 }}>
      <Spin size="large" />
      <span style={{ color: '#8892b0' }}>加载地球视图...</span>
    </div>
  );
}

function DataLoadingOverlay({ loading, stats }: { loading: boolean; stats: { total_satellites: number } | null }) {
  if (!loading && stats && stats.total_satellites > 0) return null;

  const message = loading
    ? '正在加载卫星数据...'
    : stats?.total_satellites === 0
    ? '暂无卫星数据'
    : '初始化中...';

  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000,
      flexDirection: 'column',
      gap: 16,
    }}>
      <Spin size="large" spinning={loading}>
        <div style={{ padding: 50 }}>
          <span style={{ color: '#fff', fontSize: 16 }}>{message}</span>
        </div>
      </Spin>
      {stats && !loading && (
        <span style={{ color: '#aaa', fontSize: 14 }}>
          已加载 {stats.total_satellites.toLocaleString()} 颗卫星
        </span>
      )}
    </div>
  );
}

function MainView() {
  const {
    viewMode,
    loading,
    loadingProgress,
    stats,
    loadSatellitesWithProgress,
    loadConstellations,
    loadStats,
    error,
    leftSiderCollapsed,
    rightSiderCollapsed,
    toggleLeftSider,
    toggleRightSider,
  } = useSatelliteStore();

  // 初始化数据
  useEffect(() => {
    // 加载所有卫星（含 TLE 数据），前端用 satellite.js 计算位置
    loadSatellitesWithProgress({ page_size: 15000 });
    loadConstellations();
    loadStats();
  }, []);

  return (
    <Layout className="main-layout">
      {/* 左侧控制面板 */}
      <Sider
        width={320}
        collapsedWidth={0}
        collapsible
        collapsed={leftSiderCollapsed}
        trigger={null}
        theme="dark"
        className="control-sider"
      >
        <div className="control-content">
          <Card title="搜索" size="small" className="control-card">
            <SearchPanel />
          </Card>

          <Card title="视图控制" size="small" className="control-card">
            <ViewToggle />
          </Card>

          {stats && (
            <Card size="small" className="control-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#8892b0', fontSize: 12 }}>
                <span>卫星总数: {stats.total_satellites.toLocaleString()}</span>
                <span>星载 AI 卫星: {stats.special_satellites}</span>
              </div>
            </Card>
          )}

          {error && (
            <Alert message="加载错误" description={error} type="error" showIcon />
          )}
        </div>
      </Sider>

      {/* 中间地图区域 */}
      <Content className="map-content" style={{ position: 'relative' }}>
        {/* 左侧收起/展开按钮 */}
        <div
          className="sider-toggle sider-toggle-left"
          onClick={toggleLeftSider}
        >
          {leftSiderCollapsed ? <RightOutlined /> : <LeftOutlined />}
        </div>

        <Suspense fallback={<LoadingFallback />}>
          {viewMode.dimension === '3d' ? <GlobeView /> : <MapView />}
        </Suspense>
        <DataLoadingOverlay loading={loading} stats={stats} />

        {loadingProgress.isLoading && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 1001,
            width: 400,
          }}>
            <LoadingProgress {...loadingProgress} />
          </div>
        )}

        {/* 右侧收起/展开按钮 */}
        <div
          className="sider-toggle sider-toggle-right"
          onClick={toggleRightSider}
        >
          {rightSiderCollapsed ? <LeftOutlined /> : <RightOutlined />}
        </div>
      </Content>

      {/* 右侧详情面板 */}
      <Sider
        width={400}
        collapsedWidth={0}
        collapsible
        collapsed={rightSiderCollapsed}
        trigger={null}
        theme="dark"
        className="detail-sider"
      >
        <SatellitePanel />
      </Sider>
    </Layout>
  );
}

function App() {
  return (
    <Layout className="app-layout">
      <Header />
      <Routes>
        <Route path="/" element={<MainView />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/data" element={<DataPage />} />
        <Route path="/data/:id" element={<SatelliteDetailPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/education" element={<EducationPage />} />
        <Route path="/education/article/:slug" element={<ArticlePage />} />
        <Route path="/education/category/:slug" element={<CategoryPage />} />
        <Route path="/education/references" element={<ReferencesPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/sources" element={<SourcesPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </Layout>
  );
}

export default App;
