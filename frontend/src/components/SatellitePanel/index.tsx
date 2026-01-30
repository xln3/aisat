/**
 * 卫星详情面板
 */
import { Card, Tabs, Button, Spin, Empty } from 'antd';
import { CloseOutlined, ReloadOutlined, RocketOutlined } from '@ant-design/icons';
import { useSatelliteStore } from '../../stores/satelliteStore';
import BasicInfo from './BasicInfo';
import Timeline from './Timeline';
import ManeuverControls from '../ManeuverControls';
import './SatellitePanel.css';

interface SatellitePanelProps {
  onClose?: () => void;
}

export const SatellitePanel: React.FC<SatellitePanelProps> = ({ onClose }) => {
  const {
    selectedSatellite,
    selectedEvents,
    positions,
    loading,
    selectSatellite,
  } = useSatelliteStore();

  if (!selectedSatellite) {
    return (
      <div className="satellite-panel empty">
        <Empty description="选择一颗卫星查看详情" />
      </div>
    );
  }

  const position = positions.get(selectedSatellite.norad_id);

  const handleClose = () => {
    selectSatellite(null);
    onClose?.();
  };

  const handleRefresh = () => {
    if (selectedSatellite) {
      selectSatellite(selectedSatellite.id);
    }
  };

  const tabItems = [
    {
      key: 'info',
      label: '基本信息',
      children: <BasicInfo satellite={selectedSatellite} position={position} />,
    },
    {
      key: 'timeline',
      label: `动态 (${selectedEvents.length})`,
      children: <Timeline events={selectedEvents} />,
    },
    {
      key: 'maneuver',
      label: (
        <span>
          <RocketOutlined style={{ marginRight: 4 }} />
          变轨
        </span>
      ),
      children: <ManeuverControls />,
    },
  ];

  return (
    <Card
      className="satellite-panel"
      title={
        <div className="panel-title">
          <span className="satellite-name">{selectedSatellite.name}</span>
          <span className="satellite-norad">#{selectedSatellite.norad_id}</span>
        </div>
      }
      extra={
        <div className="panel-actions">
          <Button type="text" icon={<ReloadOutlined />} onClick={handleRefresh} title="刷新" />
          <Button type="text" icon={<CloseOutlined />} onClick={handleClose} title="关闭" />
        </div>
      }
    >
      {loading ? (
        <div className="panel-loading">
          <Spin />
        </div>
      ) : (
        <Tabs items={tabItems} defaultActiveKey="info" size="small" />
      )}
    </Card>
  );
};

export default SatellitePanel;
