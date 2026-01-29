/**
 * 关于页面
 */
import { Layout, Card, Typography, Space, Divider } from 'antd';
import {
  GithubOutlined,
  GlobalOutlined,
  DatabaseOutlined,
  RocketOutlined,
} from '@ant-design/icons';

const { Content } = Layout;
const { Title, Paragraph, Text } = Typography;

export default function AboutPage() {
  return (
    <Layout className="main-layout" style={{ padding: 24 }}>
      <Content style={{ maxWidth: 900, margin: '0 auto' }}>
        <Card
          style={{ background: '#141b2d', borderColor: '#2d3a52' }}
        >
          <Typography>
            <Title level={2} style={{ color: '#00d4ff' }}>
              <RocketOutlined /> 特种卫星追踪系统
            </Title>

            <Paragraph style={{ fontSize: 16 }}>
              一个用于追踪和分析特种卫星的实时监测系统。支持 3D 地球视图、轨道预测、
              时间模拟等功能，帮助用户了解在轨卫星的运行状态。
            </Paragraph>

            <Divider style={{ borderColor: '#2d3a52' }} />

            <Title level={4} style={{ color: '#00d4ff' }}>
              <GlobalOutlined /> 主要功能
            </Title>
            <ul style={{ color: '#e6f0ff' }}>
              <li>实时 3D 地球视图，支持地形和行政区划显示</li>
              <li>卫星轨道实时计算和可视化</li>
              <li>时间控制模拟，支持快进和回放</li>
              <li>特种卫星筛选和追踪</li>
              <li>卫星数据库浏览和搜索</li>
              <li>事件时间线和动态更新</li>
            </ul>

            <Divider style={{ borderColor: '#2d3a52' }} />

            <Title level={4} style={{ color: '#00d4ff' }}>
              <DatabaseOutlined /> 数据来源
            </Title>
            <ul style={{ color: '#e6f0ff' }}>
              <li>
                <Text strong>Space-Track.org</Text> - NORAD 官方 TLE 数据
              </li>
              <li>
                <Text strong>CelesTrak</Text> - 补充轨道数据
              </li>
              <li>
                <Text strong>UCS Satellite Database</Text> - 卫星详细信息
              </li>
            </ul>

            <Divider style={{ borderColor: '#2d3a52' }} />

            <Title level={4} style={{ color: '#00d4ff' }}>技术栈</Title>
            <Space wrap size={[8, 8]}>
              {[
                'React 18',
                'TypeScript',
                'Vite',
                'Ant Design',
                'CesiumJS',
                'Zustand',
                'satellite.js',
                'FastAPI',
                'PostgreSQL',
              ].map((tech) => (
                <span
                  key={tech}
                  style={{
                    padding: '4px 12px',
                    background: '#1f2940',
                    borderRadius: 4,
                    color: '#8892b0',
                    fontSize: 13,
                  }}
                >
                  {tech}
                </span>
              ))}
            </Space>

            <Divider style={{ borderColor: '#2d3a52' }} />

            <Paragraph style={{ color: '#8892b0' }}>
              <GithubOutlined /> 本项目为开源项目，仅供学习和研究使用。
            </Paragraph>
          </Typography>
        </Card>
      </Content>
    </Layout>
  );
}
