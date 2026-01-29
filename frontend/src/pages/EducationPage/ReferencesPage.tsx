/**
 * 参考资料页面
 */
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Layout, Card, Typography, Spin, Empty, List, Tag, Select, Space, Breadcrumb } from 'antd';
import {
  ArrowLeftOutlined,
  FileTextOutlined,
  BookOutlined,
  LinkOutlined,
  DatabaseOutlined,
} from '@ant-design/icons';
import * as educationApi from '../../services/educationApi';
import type { Reference } from '../../services/educationApi';
import './Education.css';

const { Content } = Layout;
const { Title, Paragraph } = Typography;

// 参考资料类型映射
const refTypeOptions = [
  { value: '', label: '全部类型' },
  { value: 'paper', label: '论文', icon: <FileTextOutlined /> },
  { value: 'dataset', label: '数据集', icon: <DatabaseOutlined /> },
  { value: 'website', label: '网站', icon: <LinkOutlined /> },
  { value: 'book', label: '书籍', icon: <BookOutlined /> },
];

const refTypeMap: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  paper: { label: '论文', color: 'blue', icon: <FileTextOutlined /> },
  dataset: { label: '数据集', color: 'green', icon: <DatabaseOutlined /> },
  website: { label: '网站', color: 'purple', icon: <LinkOutlined /> },
  book: { label: '书籍', color: 'orange', icon: <BookOutlined /> },
};

export default function ReferencesPage() {
  const [references, setReferences] = useState<Reference[]>([]);
  const [loading, setLoading] = useState(true);
  const [refType, setRefType] = useState('');

  useEffect(() => {
    loadReferences();
  }, [refType]);

  const loadReferences = async () => {
    setLoading(true);
    try {
      const data = await educationApi.getReferences({
        ref_type: refType || undefined,
        limit: 100,
      });
      setReferences(data);
    } catch (error) {
      console.error('Failed to load references:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderReference = (ref: Reference) => {
    const typeInfo = refTypeMap[ref.ref_type] || { label: ref.ref_type, color: 'default', icon: <LinkOutlined /> };

    return (
      <List.Item key={ref.id}>
        <Card className="reference-card" hoverable>
          <div className="reference-header">
            <Tag color={typeInfo.color} icon={typeInfo.icon}>
              {typeInfo.label}
            </Tag>
            {ref.publish_year && (
              <span className="reference-year">{ref.publish_year}</span>
            )}
          </div>

          <Title level={5} className="reference-title">
            {ref.url ? (
              <a href={ref.url} target="_blank" rel="noopener noreferrer">
                {ref.title} <LinkOutlined />
              </a>
            ) : (
              ref.title
            )}
          </Title>

          {ref.authors && (
            <Paragraph className="reference-authors">
              {ref.authors}
            </Paragraph>
          )}

          {ref.description && (
            <Paragraph ellipsis={{ rows: 2 }} className="reference-desc">
              {ref.description}
            </Paragraph>
          )}

          <div className="reference-meta">
            {ref.journal && <span>期刊: {ref.journal}</span>}
            {ref.doi && (
              <span>
                DOI: <a href={`https://doi.org/${ref.doi}`} target="_blank" rel="noopener noreferrer">{ref.doi}</a>
              </span>
            )}
            {ref.data_format && <span>格式: {ref.data_format}</span>}
            {ref.data_size && <span>大小: {ref.data_size}</span>}
          </div>
        </Card>
      </List.Item>
    );
  };

  return (
    <Layout className="main-layout education-layout">
      <Content className="education-content">
        {/* 面包屑导航 */}
        <Breadcrumb
          className="article-breadcrumb"
          items={[
            { title: <Link to="/education">科普</Link> },
            { title: '参考资料' },
          ]}
        />

        {/* 返回按钮 */}
        <Link to="/education" className="back-link">
          <ArrowLeftOutlined /> 返回科普首页
        </Link>

        {/* 头部 */}
        <div className="references-header">
          <Title level={2}>
            <LinkOutlined /> 参考资料
          </Title>
          <Paragraph className="references-intro">
            收集整理的论文、数据集、网站等参考资料
          </Paragraph>

          <Space className="references-filter">
            <span>类型筛选:</span>
            <Select
              value={refType}
              onChange={setRefType}
              options={refTypeOptions}
              style={{ width: 150 }}
            />
          </Space>
        </div>

        {/* 列表 */}
        {loading ? (
          <div className="loading-container">
            <Spin size="large" />
          </div>
        ) : references.length > 0 ? (
          <List
            grid={{ gutter: 16, xs: 1, sm: 1, md: 2, lg: 2, xl: 3 }}
            dataSource={references}
            renderItem={renderReference}
          />
        ) : (
          <Empty description="暂无参考资料" />
        )}
      </Content>
    </Layout>
  );
}
