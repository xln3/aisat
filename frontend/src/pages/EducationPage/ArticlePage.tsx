/**
 * 文章详情页
 */
import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layout, Card, Typography, Spin, Tag, Breadcrumb, Divider, List, Empty } from 'antd';
import {
  ArrowLeftOutlined,
  EyeOutlined,
  CalendarOutlined,
  UserOutlined,
  TagsOutlined,
  LinkOutlined,
  FileTextOutlined,
  BookOutlined,
} from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import * as educationApi from '../../services/educationApi';
import type { Article, Reference } from '../../services/educationApi';
import './Education.css';

const { Content } = Layout;
const { Title, Paragraph } = Typography;

// 难度级别映射
const difficultyMap: Record<string, { label: string; color: string }> = {
  beginner: { label: '入门', color: 'green' },
  intermediate: { label: '进阶', color: 'blue' },
  advanced: { label: '高级', color: 'purple' },
};

// 参考资料类型映射
const refTypeMap: Record<string, { label: string; icon: React.ReactNode }> = {
  paper: { label: '论文', icon: <FileTextOutlined /> },
  dataset: { label: '数据集', icon: <BookOutlined /> },
  website: { label: '网站', icon: <LinkOutlined /> },
  book: { label: '书籍', icon: <BookOutlined /> },
};

export default function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (slug) {
      loadArticle(slug);
    }
  }, [slug]);

  const loadArticle = async (slug: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await educationApi.getArticle(slug);
      setArticle(data);
    } catch (err) {
      setError('文章加载失败');
      console.error('Failed to load article:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderReference = (ref: Reference) => (
    <List.Item key={ref.id}>
      <List.Item.Meta
        avatar={refTypeMap[ref.ref_type]?.icon}
        title={
          ref.url ? (
            <a href={ref.url} target="_blank" rel="noopener noreferrer">
              {ref.title}
            </a>
          ) : (
            ref.title
          )
        }
        description={
          <div className="reference-meta">
            {ref.authors && <span>作者: {ref.authors}</span>}
            {ref.journal && <span>期刊: {ref.journal}</span>}
            {ref.publish_year && <span>年份: {ref.publish_year}</span>}
            {ref.doi && (
              <span>
                DOI: <a href={`https://doi.org/${ref.doi}`} target="_blank" rel="noopener noreferrer">{ref.doi}</a>
              </span>
            )}
            {ref.description && <Paragraph ellipsis={{ rows: 2 }}>{ref.description}</Paragraph>}
          </div>
        }
      />
      <Tag color="default">{refTypeMap[ref.ref_type]?.label}</Tag>
    </List.Item>
  );

  if (loading) {
    return (
      <Layout className="main-layout education-layout">
        <Content className="education-content">
          <div className="loading-container">
            <Spin size="large" />
          </div>
        </Content>
      </Layout>
    );
  }

  if (error || !article) {
    return (
      <Layout className="main-layout education-layout">
        <Content className="education-content">
          <Empty
            description={error || '文章不存在'}
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          >
            <Link to="/education">返回科普首页</Link>
          </Empty>
        </Content>
      </Layout>
    );
  }

  return (
    <Layout className="main-layout education-layout">
      <Content className="education-content article-page">
        {/* 面包屑导航 */}
        <Breadcrumb
          className="article-breadcrumb"
          items={[
            { title: <Link to="/education">科普</Link> },
            ...(article.category ? [{
              title: <Link to={`/education/category/${article.category.slug}`}>{article.category.name}</Link>
            }] : []),
            { title: article.title },
          ]}
        />

        {/* 返回按钮 */}
        <Link to="/education" className="back-link">
          <ArrowLeftOutlined /> 返回科普首页
        </Link>

        {/* 文章内容 */}
        <Card className="article-content-card">
          {/* 封面图 */}
          {article.cover_image && (
            <div
              className="article-cover-large"
              style={{ backgroundImage: `url(${article.cover_image})` }}
            />
          )}

          {/* 标题和元信息 */}
          <div className="article-header">
            <Tag color={difficultyMap[article.difficulty]?.color}>
              {difficultyMap[article.difficulty]?.label}
            </Tag>
            <Title level={2}>{article.title}</Title>
            <div className="article-meta-info">
              {article.author && (
                <span><UserOutlined /> {article.author}</span>
              )}
              {article.published_at && (
                <span><CalendarOutlined /> {new Date(article.published_at).toLocaleDateString('zh-CN')}</span>
              )}
              <span><EyeOutlined /> {article.view_count} 次阅读</span>
            </div>

            {/* 标签 */}
            {article.tags.length > 0 && (
              <div className="article-tags">
                <TagsOutlined />
                {article.tags.map(tag => (
                  <Tag key={tag.id} color={tag.color}>{tag.name}</Tag>
                ))}
              </div>
            )}

            {/* 摘要 */}
            {article.summary && (
              <Paragraph className="article-summary-large">
                {article.summary}
              </Paragraph>
            )}
          </div>

          <Divider />

          {/* Markdown 内容 */}
          <div className="article-body">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {article.content}
            </ReactMarkdown>
          </div>

          {/* 参考资料 */}
          {article.references.length > 0 && (
            <>
              <Divider />
              <div className="article-references">
                <Title level={4}>
                  <LinkOutlined /> 参考资料
                </Title>
                <List
                  itemLayout="horizontal"
                  dataSource={article.references}
                  renderItem={renderReference}
                />
              </div>
            </>
          )}
        </Card>
      </Content>
    </Layout>
  );
}
