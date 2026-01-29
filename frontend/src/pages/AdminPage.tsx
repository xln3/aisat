/**
 * 系统管理页面 - 采集任务管理
 */
import { useEffect, useState, useCallback } from 'react';
import {
  Layout,
  Card,
  Button,
  Space,
  Table,
  Tag,
  message,
  Spin,
  Statistic,
  Row,
  Col,
  Alert,
  Descriptions,
  Modal,
  Select,
} from 'antd';
import {
  ReloadOutlined,
  PlayCircleOutlined,
  CloudDownloadOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  DatabaseOutlined,
  RobotOutlined,
  ApiOutlined,
} from '@ant-design/icons';
import * as api from '../services/api';
import type { SchedulerStatus, SchedulerJob } from '../services/api';

const { Content } = Layout;

const sourceOptions = [
  { value: 'all', label: '全部采集', icon: <SyncOutlined />, description: 'TLE + Gemini + API' },
  { value: 'tle', label: 'TLE数据', icon: <DatabaseOutlined />, description: '从CelesTrak获取轨道数据' },
  { value: 'gemini', label: 'Gemini搜索', icon: <RobotOutlined />, description: 'AI搜索特种卫星信息' },
  { value: 'api', label: '公开API', icon: <ApiOutlined />, description: 'Spaceflight News + arXiv' },
];

export default function AdminPage() {
  const [schedulerStatus, setSchedulerStatus] = useState<SchedulerStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState<string | null>(null);
  const [collectModalVisible, setCollectModalVisible] = useState(false);
  const [selectedSource, setSelectedSource] = useState<string>('all');

  const loadSchedulerStatus = useCallback(async () => {
    try {
      const status = await api.getSchedulerStatus();
      setSchedulerStatus(status);
    } catch (e) {
      console.error('Failed to load scheduler status:', e);
      message.error('获取调度器状态失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedulerStatus();
    // 每30秒刷新一次
    const interval = setInterval(loadSchedulerStatus, 30000);
    return () => clearInterval(interval);
  }, [loadSchedulerStatus]);

  const handleTriggerCollection = async () => {
    setTriggering(selectedSource);
    setCollectModalVisible(false);
    try {
      const result = await api.triggerCollection(selectedSource as any);
      if (result.status === 'ok') {
        message.success(`采集任务已触发: ${selectedSource}`);
      } else {
        message.error(result.message);
      }
    } catch (e) {
      message.error('触发采集失败');
    } finally {
      setTriggering(null);
      // 刷新状态
      loadSchedulerStatus();
    }
  };

  const jobColumns = [
    {
      title: '任务ID',
      dataIndex: 'id',
      key: 'id',
      render: (id: string) => <code style={{ color: '#00d4ff' }}>{id}</code>,
    },
    {
      title: '任务名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '触发器',
      dataIndex: 'trigger',
      key: 'trigger',
      render: (trigger: string) => (
        <Tag color="blue">{trigger}</Tag>
      ),
    },
    {
      title: '下次执行',
      dataIndex: 'next_run',
      key: 'next_run',
      render: (next_run: string | null) => {
        if (!next_run) return <Tag color="red">未调度</Tag>;
        const date = new Date(next_run);
        const now = new Date();
        const diff = date.getTime() - now.getTime();
        const minutes = Math.round(diff / 60000);

        return (
          <Space>
            <ClockCircleOutlined />
            <span>{date.toLocaleString()}</span>
            {minutes > 0 && (
              <Tag color="green">{minutes < 60 ? `${minutes}分钟后` : `${Math.round(minutes / 60)}小时后`}</Tag>
            )}
          </Space>
        );
      },
    },
  ];

  const renderStatusBadge = () => {
    if (!schedulerStatus) return null;

    if (schedulerStatus.status === 'running') {
      return <Tag color="green" icon={<CheckCircleOutlined />}>运行中</Tag>;
    } else if (schedulerStatus.status === 'stopped') {
      return <Tag color="red" icon={<ExclamationCircleOutlined />}>已停止</Tag>;
    } else if (schedulerStatus.status === 'error') {
      return <Tag color="red" icon={<ExclamationCircleOutlined />}>错误</Tag>;
    }
    return <Tag color="default">未知</Tag>;
  };

  return (
    <Layout className="main-layout" style={{ padding: 24 }}>
      <Content style={{ maxWidth: 1200, margin: '0 auto' }}>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {/* 状态概览 */}
          <Card
            title={
              <Space>
                <span>采集调度器状态</span>
                {renderStatusBadge()}
              </Space>
            }
            style={{ background: '#141b2d', borderColor: '#2d3a52' }}
            styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
            extra={
              <Space>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={loadSchedulerStatus}
                  loading={loading}
                >
                  刷新
                </Button>
                <Button
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  onClick={() => setCollectModalVisible(true)}
                  loading={triggering !== null}
                >
                  手动采集
                </Button>
              </Space>
            }
          >
            {loading ? (
              <div style={{ textAlign: 'center', padding: 48 }}>
                <Spin size="large" />
              </div>
            ) : schedulerStatus ? (
              <>
                <Row gutter={24} style={{ marginBottom: 24 }}>
                  <Col span={6}>
                    <Statistic
                      title="调度器状态"
                      value={schedulerStatus.running ? '运行中' : '已停止'}
                      valueStyle={{ color: schedulerStatus.running ? '#52c41a' : '#ff4d4f' }}
                    />
                  </Col>
                  <Col span={6}>
                    <Statistic
                      title="已注册任务"
                      value={schedulerStatus.jobs.length}
                      suffix="个"
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title="启动时间"
                      value={schedulerStatus.started_at ? new Date(schedulerStatus.started_at).toLocaleString() : '-'}
                    />
                  </Col>
                </Row>

                {schedulerStatus.error && (
                  <Alert
                    message="调度器错误"
                    description={schedulerStatus.error}
                    type="error"
                    showIcon
                    style={{ marginBottom: 16 }}
                  />
                )}
              </>
            ) : (
              <Alert
                message="无法获取调度器状态"
                type="warning"
                showIcon
              />
            )}
          </Card>

          {/* 定时任务列表 */}
          <Card
            title="定时任务"
            style={{ background: '#141b2d', borderColor: '#2d3a52' }}
            styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
          >
            <Table
              dataSource={schedulerStatus?.jobs || []}
              columns={jobColumns}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: '暂无定时任务' }}
            />
          </Card>

          {/* 采集说明 */}
          <Card
            title="数据采集说明"
            style={{ background: '#141b2d', borderColor: '#2d3a52' }}
            styles={{ header: { borderBottomColor: '#2d3a52', color: '#00d4ff' } }}
          >
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label={<><DatabaseOutlined /> TLE数据更新</>}>
                每2小时从 CelesTrak 获取最新的卫星轨道数据（TLE格式），用于计算卫星实时位置
              </Descriptions.Item>
              <Descriptions.Item label={<><RobotOutlined /> Gemini AI搜索</>}>
                每6小时使用 Gemini + Google 搜索特种卫星（AI、高算力、AI SoC、AIRAN）相关新闻和动态，需配置 AIHUBMIX_API_KEY
              </Descriptions.Item>
              <Descriptions.Item label={<><ApiOutlined /> 公开API同步</>}>
                每2小时从 Spaceflight News API 和 arXiv 获取卫星相关新闻和学术论文
              </Descriptions.Item>
              <Descriptions.Item label={<><CloudDownloadOutlined /> 数据清理</>}>
                每天凌晨3点执行数据清理任务，删除过期数据
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Space>

        {/* 手动采集对话框 */}
        <Modal
          title="手动触发采集"
          open={collectModalVisible}
          onOk={handleTriggerCollection}
          onCancel={() => setCollectModalVisible(false)}
          okText="开始采集"
          cancelText="取消"
        >
          <div style={{ marginBottom: 16 }}>
            <span style={{ marginRight: 8 }}>选择采集源：</span>
            <Select
              value={selectedSource}
              onChange={setSelectedSource}
              style={{ width: 200 }}
              options={sourceOptions.map(opt => ({
                value: opt.value,
                label: (
                  <Space>
                    {opt.icon}
                    <span>{opt.label}</span>
                  </Space>
                ),
              }))}
            />
          </div>
          <Alert
            message={sourceOptions.find(o => o.value === selectedSource)?.description}
            type="info"
            showIcon
          />
        </Modal>
      </Content>
    </Layout>
  );
}
