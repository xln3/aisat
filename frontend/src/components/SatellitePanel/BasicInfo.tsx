/**
 * 卫星基本信息组件
 */
import { Descriptions, Tag, Statistic, Row, Col } from 'antd';
import {
  RocketOutlined,
  GlobalOutlined,
  ClockCircleOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import type { Satellite, SatellitePosition } from '../../types/satellite';
import './SatellitePanel.css';

interface BasicInfoProps {
  satellite: Satellite;
  position?: SatellitePosition;
}

export const BasicInfo: React.FC<BasicInfoProps> = ({ satellite, position }) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'green';
      case 'inactive':
        return 'orange';
      case 'decayed':
        return 'red';
      default:
        return 'default';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active':
        return '运行中';
      case 'inactive':
        return '停用';
      case 'decayed':
        return '已坠落';
      default:
        return '未知';
    }
  };

  const getTagColor = (tag: string) => {
    switch (tag) {
      case 'AI':
        return 'red';
      case 'high_compute':
        return 'orange';
      case 'AI_SoC':
        return 'gold';
      case 'AIRAN':
        return 'purple';
      default:
        return 'blue';
    }
  };

  return (
    <div className="basic-info">
      {/* 实时位置统计 */}
      {position && (
        <Row gutter={16} className="position-stats">
          <Col span={8}>
            <Statistic
              title="纬度"
              value={position.latitude.toFixed(4)}
              suffix="°"
              prefix={<GlobalOutlined />}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="经度"
              value={position.longitude.toFixed(4)}
              suffix="°"
              prefix={<GlobalOutlined />}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="高度"
              value={position.altitude_km.toFixed(1)}
              suffix="km"
              prefix={<RocketOutlined />}
            />
          </Col>
        </Row>
      )}

      {/* 特种卫星标签 */}
      {satellite.is_special && satellite.special_tags && satellite.special_tags.length > 0 && (
        <div className="special-tags">
          <span className="tag-label">特种能力：</span>
          {satellite.special_tags.map((tag) => (
            <Tag key={tag} color={getTagColor(tag)}>
              {tag}
            </Tag>
          ))}
        </div>
      )}

      {/* 基本信息 */}
      <Descriptions column={2} size="small" bordered>
        <Descriptions.Item label="NORAD ID">{satellite.norad_id}</Descriptions.Item>
        <Descriptions.Item label="国际代号">{satellite.intl_designator || '-'}</Descriptions.Item>
        <Descriptions.Item label="运营商">
          <TeamOutlined /> {satellite.operator || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="国家">{satellite.country_code || '-'}</Descriptions.Item>
        <Descriptions.Item label="发射日期">
          <ClockCircleOutlined /> {satellite.launch_date || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="状态">
          <Tag color={getStatusColor(satellite.status)}>{getStatusText(satellite.status)}</Tag>
        </Descriptions.Item>
        {satellite.constellation && (
          <Descriptions.Item label="所属星座" span={2}>
            <Tag color="cyan">{satellite.constellation}</Tag>
          </Descriptions.Item>
        )}
        {satellite.mass_kg && (
          <Descriptions.Item label="质量">{satellite.mass_kg} kg</Descriptions.Item>
        )}
        {satellite.size_m && <Descriptions.Item label="尺寸">{satellite.size_m}</Descriptions.Item>}
      </Descriptions>
    </div>
  );
};

export default BasicInfo;
