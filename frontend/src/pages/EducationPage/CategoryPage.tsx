/**
 * 分类页面
 */
import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layout, Card, Row, Col, Typography, Spin, Empty, Tag, Breadcrumb, Pagination } from 'antd';
import {
  ArrowLeftOutlined,
  FolderOutlined,
} from '@ant-design/icons';
import * as educationApi from '../../services/educationApi';
import type { ArticleBrief, CategoryWithChildren } from '../../services/educationApi';
import './Education.css';

const { Content } = Layout;
const { Title, Paragraph } = Typography;

// 难度级别映射
const difficultyMap: Record<string, { label: string; color: string }> = {
  beginner: { label: '入门', color: 'green' },
  intermediate: { label: '进阶', color: 'blue' },
  advanced: { label: '高级', color: 'purple' },
};

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const [category, setCategory] = useState<CategoryWithChildren | null>(null);
  const [articles, setArticles] = useState<ArticleBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 12;

  useEffect(() => {
    if (slug) {
      loadCategory(slug);
    }
  }, [slug]);

  useEffect(() => {
    if (category) {
      loadArticles(category.id, page);
    }
  }, [category, page]);

  const loadCategory = async (slug: string) => {
    setLoading(true);
    try {
      // 从分类列表中找到对应分类
      const categories = await educationApi.getCategories();
      const findCategory = (cats: CategoryWithChildren[], targetSlug: string): CategoryWithChildren | null => {
        for (const cat of cats) {
          if (cat.slug === targetSlug) return cat;
          if (cat.children.length > 0) {
            const found = findCategory(cat.children, targetSlug);
            if (found) return found;
          }
        }
        return null;
      };
      const found = findCategory(categories, slug);
      setCategory(found);
    } catch (error) {
      console.error('Failed to load category:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadArticles = async (categoryId: string, currentPage: number) => {
    try {
      const result = await educationApi.getArticles({
        category_id: categoryId,
        page: currentPage,
        page_size: pageSize,
      });
      setArticles(result.items);
      setTotal(result.total);
    } catch (error) {
      console.error('Failed to load articles:', error);
    }
  };

  const renderArticleCard = (article: ArticleBrief) => (
    <Col xs={24} sm={12} lg={8} key={article.id}>
      <Link to={`/education/article/${article.slug}`}>
        <Card
          className="article-card"
          hoverable
          cover={article.cover_image && (
            <div
              className="article-cover"
              style={{ backgroundImage: `url(${article.cover_image})` }}
            />
          )}
        >
          <Tag color={difficultyMap[article.difficulty]?.color}>
            {difficultyMap[article.difficulty]?.label}
          </Tag>
          <Title level={5} className="article-title">{article.title}</Title>
          {article.summary && (
            <Paragraph ellipsis={{ rows: 2 }} className="article-summary">
              {article.summary}
            </Paragraph>
          )}
          <div className="article-meta">
            <span>{article.view_count} 次阅读</span>
            {article.published_at && (
              <span>{new Date(article.published_at).toLocaleDateString('zh-CN')}</span>
            )}
          </div>
        </Card>
      </Link>
    </Col>
  );

  const renderSubCategoryCard = (cat: CategoryWithChildren) => (
    <Col xs={24} sm={12} md={8} lg={6} key={cat.id}>
      <Link to={`/education/category/${cat.slug}`}>
        <Card className="category-card" hoverable>
          <div className="category-icon">
            <FolderOutlined />
          </div>
          <Title level={5} className="category-title">{cat.name}</Title>
          <div className="category-meta">
            <span>{cat.article_count} 篇文章</span>
          </div>
        </Card>
      </Link>
    </Col>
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

  if (!category) {
    return (
      <Layout className="main-layout education-layout">
        <Content className="education-content">
          <Empty
            description="分类不存在"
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
      <Content className="education-content">
        {/* 面包屑导航 */}
        <Breadcrumb
          className="article-breadcrumb"
          items={[
            { title: <Link to="/education">科普</Link> },
            { title: category.name },
          ]}
        />

        {/* 返回按钮 */}
        <Link to="/education" className="back-link">
          <ArrowLeftOutlined /> 返回科普首页
        </Link>

        {/* 分类头部 */}
        <div className="category-header">
          <Title level={2}>
            <FolderOutlined /> {category.name}
          </Title>
          {category.description && (
            <Paragraph className="category-description">
              {category.description}
            </Paragraph>
          )}
        </div>

        {/* 子分类 */}
        {category.children.length > 0 && (
          <div className="subcategories-section">
            <Title level={4}>子分类</Title>
            <Row gutter={[16, 16]}>
              {category.children.map(renderSubCategoryCard)}
            </Row>
          </div>
        )}

        {/* 文章列表 */}
        <div className="articles-section">
          <Title level={4}>文章列表</Title>
          {articles.length > 0 ? (
            <>
              <Row gutter={[16, 16]}>
                {articles.map(renderArticleCard)}
              </Row>
              {total > pageSize && (
                <div className="pagination-container">
                  <Pagination
                    current={page}
                    total={total}
                    pageSize={pageSize}
                    onChange={setPage}
                    showSizeChanger={false}
                  />
                </div>
              )}
            </>
          ) : (
            <Empty description="暂无文章" />
          )}
        </div>
      </Content>
    </Layout>
  );
}
