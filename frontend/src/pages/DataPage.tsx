/**
 * 数据浏览页面
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout, Table, Input, Select, Tag, Space, Card } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useSatelliteStore } from '../stores/satelliteStore';
import type { Satellite } from '../types/satellite';

const { Content } = Layout;
const { Search } = Input;

const statusColors: Record<string, string> = {
  active: 'green',
  inactive: 'red',
  unknown: 'default',
};

const columns: ColumnsType<Satellite> = [
  {
    title: '名称',
    dataIndex: 'name',
    key: 'name',
    sorter: (a, b) => a.name.localeCompare(b.name),
    render: (name: string) => <span style={{ color: '#00d4ff' }}>{name}</span>,
  },
  {
    title: 'NORAD ID',
    dataIndex: 'norad_id',
    key: 'norad_id',
    sorter: (a, b) => a.norad_id - b.norad_id,
    width: 120,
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

export default function DataPage() {
  const navigate = useNavigate();
  const { satellites, loading, loadSatellites, constellations } = useSatelliteStore();
  const [searchText, setSearchText] = useState('');
  const [selectedConstellation, setSelectedConstellation] = useState<string | null>(null);

  useEffect(() => {
    if (satellites.length === 0) {
      loadSatellites({ page_size: 15000 });
    }
  }, []);

  const filteredData = satellites.filter((sat) => {
    const matchesSearch = !searchText ||
      sat.name.toLowerCase().includes(searchText.toLowerCase()) ||
      sat.norad_id.toString().includes(searchText);
    const matchesConstellation = !selectedConstellation || sat.constellation === selectedConstellation;
    return matchesSearch && matchesConstellation;
  });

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
            <span style={{ color: '#8892b0' }}>
              共 {filteredData.length.toLocaleString()} 颗卫星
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
