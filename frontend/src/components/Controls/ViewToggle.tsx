/**
 * 视图切换组件
 */
import { Radio, Select, Switch, Space, Divider, Slider } from 'antd';
import { GlobalOutlined, BorderOutlined } from '@ant-design/icons';
import { useSatelliteStore } from '../../stores/satelliteStore';
import { useSpaceEnvironmentStore } from '../../stores/spaceEnvironmentStore';
import type { ViewDimension, DisplayMode } from '../../types/satellite';
import './Controls.css';

export const ViewToggle: React.FC = () => {
  const { viewMode, setViewMode, filters, setFilters, constellations } = useSatelliteStore();
  const {
    showInnerBelt,
    showOuterBelt,
    beltOpacity,
    showSolarWind,
    showCosmicRays,
    setShowInnerBelt,
    setShowOuterBelt,
    setBeltOpacity,
    setShowSolarWind,
    setShowCosmicRays,
  } = useSpaceEnvironmentStore();

  const handleDimensionChange = (dimension: ViewDimension) => {
    setViewMode({ dimension });
  };

  const handleDisplayModeChange = (displayMode: DisplayMode) => {
    setViewMode({ displayMode });
  };

  const displayModeOptions = [
    { label: '精简', value: 'minimal', description: '仅显示星载 AI 卫星' },
    { label: '默认', value: 'special', description: '星载 AI 卫星 + 导航星座' },
    { label: '星座', value: 'constellation', description: '按星座筛选' },
    { label: '全部', value: 'all', description: '显示所有卫星' },
  ];

  return (
    <div className="view-toggle">
      {/* 2D/3D 切换 */}
      <div className="toggle-section">
        <span className="toggle-label">视图模式</span>
        <Radio.Group
          value={viewMode.dimension}
          onChange={(e) => handleDimensionChange(e.target.value)}
          optionType="button"
          buttonStyle="solid"
          size="small"
        >
          <Radio.Button value="3d">
            <GlobalOutlined /> 3D
          </Radio.Button>
          <Radio.Button value="2d">
            <BorderOutlined /> 2D
          </Radio.Button>
        </Radio.Group>
      </div>

      {/* 显示模式 */}
      <div className="toggle-section">
        <span className="toggle-label">显示范围</span>
        <Radio.Group
          value={viewMode.displayMode}
          onChange={(e) => handleDisplayModeChange(e.target.value)}
          optionType="button"
          size="small"
        >
          {displayModeOptions.map((opt) => (
            <Radio.Button key={opt.value} value={opt.value} title={opt.description}>
              {opt.label}
            </Radio.Button>
          ))}
        </Radio.Group>
      </div>

      {/* 星座筛选（仅在星座模式下显示） */}
      {viewMode.displayMode === 'constellation' && (
        <div className="toggle-section">
          <span className="toggle-label">选择星座</span>
          <Select
            mode="multiple"
            placeholder="选择要显示的星座"
            value={filters.constellations}
            onChange={(val) => setFilters({ constellations: val })}
            options={constellations.map((c) => ({ label: c.name, value: c.id }))}
            style={{ width: '100%' }}
            maxTagCount={2}
            size="small"
          />
        </div>
      )}

      {/* 其他选项 */}
      <div className="toggle-section">
        <Space>
          <span className="toggle-label">高亮星载 AI 卫星</span>
          <Switch
            checked={filters.highlightSpecial}
            onChange={(val) => setFilters({ highlightSpecial: val })}
            size="small"
          />
        </Space>
      </div>

      <Divider style={{ margin: '12px 0', borderColor: 'rgba(255,255,255,0.2)' }} />

      {/* 空间环境 */}
      <div className="toggle-section">
        <span className="toggle-label section-header">空间环境</span>
      </div>

      {/* 范艾伦辐射带 */}
      <div className="toggle-section">
        <span className="toggle-label sub-label">辐射带</span>
        <div className="toggle-row">
          <Space>
            <Switch
              checked={showInnerBelt}
              onChange={setShowInnerBelt}
              size="small"
            />
            <span className="toggle-text">内带</span>
          </Space>
          <Space>
            <Switch
              checked={showOuterBelt}
              onChange={setShowOuterBelt}
              size="small"
            />
            <span className="toggle-text">外带</span>
          </Space>
        </div>
        {(showInnerBelt || showOuterBelt) && (
          <div className="slider-row">
            <span className="toggle-text">透明度</span>
            <Slider
              min={0.1}
              max={0.6}
              step={0.05}
              value={beltOpacity}
              onChange={setBeltOpacity}
              style={{ flex: 1, marginLeft: 8 }}
            />
          </div>
        )}
      </div>

      {/* 太阳活动 */}
      <div className="toggle-section">
        <span className="toggle-label sub-label">太阳活动</span>
        <div className="toggle-row">
          <Space>
            <Switch
              checked={showSolarWind}
              onChange={setShowSolarWind}
              size="small"
            />
            <span className="toggle-text">太阳风</span>
          </Space>
          <Space>
            <Switch
              checked={showCosmicRays}
              onChange={setShowCosmicRays}
              size="small"
            />
            <span className="toggle-text">宇宙射线</span>
          </Space>
        </div>
      </div>
    </div>
  );
};

export default ViewToggle;
