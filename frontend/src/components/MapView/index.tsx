/**
 * 2D 地图视图组件
 * 复用 GlobeView，设置为 2D 模式
 */
import GlobeView from '../GlobeView';

interface MapViewProps {
  onSatelliteClick?: (noradId: number) => void;
}

export const MapView: React.FC<MapViewProps> = ({ onSatelliteClick }) => {
  return <GlobeView is2D={true} onSatelliteClick={onSatelliteClick} />;
};

export default MapView;
