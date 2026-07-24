/**
 * 数据浏览页面
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout, Table, Input, Select, Tag, Space, Card, Switch, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { StarFilled, RobotOutlined, ThunderboltOutlined, WifiOutlined, CodeOutlined } from '@ant-design/icons';
import { useSatelliteStore } from '../stores/satelliteStore';
import LoadingProgress from '../components/LoadingProgress';
import type { Satellite } from '../types/satellite';

const { Content } = Layout;
const { Search } = Input;

const statusColors: Record<string, string> = {
  active: 'green',
  inactive: 'red',
  unknown: 'default',
};

const specialTagConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  AI: { label: 'AI', color: 'blue', icon: <RobotOutlined /> },
  ai: { label: 'AI', color: 'blue', icon: <RobotOutlined /> },
  high_compute: { label: '高算力', color: 'purple', icon: <ThunderboltOutlined /> },
  AI_SoC: { label: 'AI SoC', color: 'cyan', icon: <CodeOutlined /> },
  ai_soc: { label: 'AI SoC', color: 'cyan', icon: <CodeOutlined /> },
  AIRAN: { label: 'AIRAN', color: 'green', icon: <WifiOutlined /> },
  airan: { label: 'AIRAN', color: 'green', icon: <WifiOutlined /> },
};

const renderSpecialTags = (tags: string[] | undefined) => {
  if (!tags || tags.length === 0) return '-';

  return (
    <Space size={[0, 4]} wrap>
      {tags.map((tag) => {
        const config = specialTagConfig[tag] || { label: tag, color: 'default', icon: null };
        return (
          <Tag key={tag} color={config.color} icon={config.icon}>
            {config.label}
          </Tag>
        );
      })}
    </Space>
  );
};

export default function DataPage() {
  const navigate = useNavigate();
  const {
    satellites,
    loading,
    loadSatellitesWithProgress,
    loadingProgress,
    constellations
  } = useSatelliteStore();
  const [searchText, setSearchText] = useState('');
  const [selectedConstellation, setSelectedConstellation] = useState<string | null>(null);
  const [showSpecialOnly, setShowSpecialOnly] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  useEffect(() => {
    if (satellites.length === 0) {
      loadSatellitesWithProgress({ page_size: 15000 });
    }
  }, []);

  const filteredData = satellites.filter((sat) => {
    const matchesSearch = !searchText ||
      sat.name.toLowerCase().includes(searchText.toLowerCase()) ||
      sat.norad_id.toString().includes(searchText);
    const matchesConstellation = !selectedConstellation || sat.constellation === selectedConstellation;
    const matchesSpecial = !showSpecialOnly || sat.is_special;
    const matchesTag = !selectedTag || (sat.special_tags && sat.special_tags.some(
      t => t.toLowerCase() === selectedTag.toLowerCase()
    ));
    return matchesSearch && matchesConstellation && matchesSpecial && matchesTag;
  });

  const specialCount = satellites.filter(s => s.is_special).length;

  const columns: ColumnsType<Satellite> = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string, record: Satellite) => (
        <Space>
          <span style={{ color: '#00d4ff' }}>{name}</span>
          {record.is_special && (
            <Tooltip title="星载 AI/专用计算卫星">
              <StarFilled style={{ color: '#faad14' }} />
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: 'NORAD ID',
      dataIndex: 'norad_id',
      key: 'norad_id',
      sorter: (a, b) => a.norad_id - b.norad_id,
      width: 120,
    },
    {
      title: '特种标签',
      dataIndex: 'special_tags',
      key: 'special_tags',
      render: renderSpecialTags,
      width: 200,
    },
    {
      title: '星座',
      dataIndex: 'constellation',
      key: 'constellation',
      filters: [],
      onFilter: (value, record) => record.constellation === value,
      render: (constellation: string) => constellation || '-',
      width: 150,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      filters: [
        { text: '活跃', value: 'active' },
        { text: '非活跃', value: 'inactive' },
        { text: '未知', value: 'unknown' },
      ],
      onFilter: (value, record) => record.status === value,
      render: (status: string) => (
        <Tag color={statusColors[status] || 'default'}>
          {status === 'active' ? '活跃' : status === 'inactive' ? '非活跃' : '未知'}
        </Tag>
      ),
      width: 100,
    },
    {
      title: '国家/运营商',
      dataIndex: 'operator',
      key: 'operator',
      render: (operator: string) => operator || '-',
      width: 150,
    },
    {
      title: '轨道类型',
      dataIndex: 'orbit_type',
      key: 'orbit_type',
      filters: [
        { text: 'LEO', value: 'LEO' },
        { text: 'MEO', value: 'MEO' },
        { text: 'GEO', value: 'GEO' },
        { text: 'HEO', value: 'HEO' },
      ],
      onFilter: (value, record) => record.orbit_type === value,
      render: (orbitType: string) => orbitType || '-',
      width: 100,
    },
  ];

  const handleRowClick = (record: Satellite) => {
    navigate(`/data/${record.id}`);
  };

  return (
    <Layout className="main-layout" style={{ padding: 24 }}>
      <Content>
        <Card
          title="卫星数据库"
          style={{ background: '#141b2d', borderColor: '#2d3a52' }}
          styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
        >
          {loadingProgress.isLoading && (
            <div style={{ marginBottom: 16 }}>
              <LoadingProgress {...loadingProgress} />
            </div>
          )}

          <Space style={{ marginBottom: 16 }} wrap>
            <Search
              placeholder="搜索卫星名称或 NORAD ID"
              allowClear
              style={{ width: 300 }}
              onSearch={setSearchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <Select
              placeholder="选择星座"
              allowClear
              style={{ width: 200 }}
              onChange={setSelectedConstellation}
              options={constellations.map((c) => ({ label: c.name, value: c.name }))}
            />
            <Select
              placeholder="特种标签"
              allowClear
              style={{ width: 150 }}
              onChange={setSelectedTag}
              options={[
                { label: 'AI', value: 'AI' },
                { label: '高算力', value: 'high_compute' },
                { label: 'AI SoC', value: 'AI_SoC' },
                { label: 'AIRAN', value: 'AIRAN' },
              ]}
            />
            <Space>
              <span style={{ color: '#8892b0' }}>仅显示星载 AI 卫星:</span>
              <Switch
                checked={showSpecialOnly}
                onChange={setShowSpecialOnly}
                checkedChildren={<StarFilled />}
              />
            </Space>
            <span style={{ color: '#8892b0' }}>
              共 {filteredData.length.toLocaleString()} 颗卫星
              {specialCount > 0 && (
                <span style={{ marginLeft: 8 }}>
                  (星载 AI: <span style={{ color: '#faad14' }}>{specialCount}</span>)
                </span>
              )}
            </span>
          </Space>

          <Table
            columns={columns}
            dataSource={filteredData}
            rowKey="id"
            loading={loading}
            pagination={{
              pageSize: 50,
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条`,
            }}
            onRow={(record) => ({
              onClick: () => handleRowClick(record),
              style: { cursor: 'pointer' },
            })}
            size="small"
            scroll={{ y: 'calc(100vh - 280px)' }}
          />
        </Card>
      </Content>
    </Layout>
  );
}
