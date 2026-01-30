/**
 * 科普主页
 */
import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Layout, Card, Row, Col, Typography, Spin, Input, Empty, Tag, Tabs, Result, Button } from 'antd';
import {
  BookOutlined,
  SearchOutlined,
  FileTextOutlined,
  FolderOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import { debounce } from 'lodash';
import * as educationApi from '../../services/educationApi';
import type { CategoryWithChildren, ArticleBrief } from '../../services/educationApi';
import './Education.css';

const { Content } = Layout;
const { Title, Paragraph, Text } = Typography;
const { Search } = Input;

// 难度级别映射
const difficultyMap: Record<string, { label: string; color: string }> = {
  beginner: { label: '入门', color: 'green' },
  intermediate: { label: '进阶', color: 'blue' },
  advanced: { label: '高级', color: 'purple' },
};

export default function EducationPage() {
  const [categories, setCategories] = useState<CategoryWithChildren[]>([]);
  const [articles, setArticles] = useState<ArticleBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ArticleBrief[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, arts] = await Promise.all([
        educationApi.getCategories(),
        educationApi.getArticles({ page_size: 10 }),
      ]);
      setCategories(cats);
      setArticles(arts.items);
    } catch (error) {
      console.error('Failed to load education data:', error);
      setError(error instanceof Error ? error.message : '加载失败');
    } finally {
      setLoading(false);
    }
  };

  const performSearch = useCallback(async (value: string) => {
    if (!value.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const result = await educationApi.searchArticles(value);
      setSearchResults(result.articles);
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setSearching(false);
    }
  }, []);

  const debouncedSearch = useMemo(
    () => debounce(performSearch, 300),
    [performSearch]
  );

  // 清理
  useEffect(() => {
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  const handleSearch = (value: string) => {
    setSearchQuery(value);
    debouncedSearch(value);
  };

  const renderCategoryCard = (category: CategoryWithChildren) => (
    <Col xs={24} sm={12} md={8} lg={6} key={category.id}>
      <Link to={`/education/category/${category.slug}`}>
        <Card
          className="category-card"
          hoverable
        >
          <div className="category-icon">
            <FolderOutlined />
          </div>
          <Title level={5} className="category-title">{category.name}</Title>
          {category.description && (
            <Paragraph ellipsis={{ rows: 2 }} className="category-desc">
              {category.description}
            </Paragraph>
          )}
          <div className="category-meta">
            <span>{category.article_count} 篇文章</span>
            {category.children.length > 0 && (
              <span>{category.children.length} 个子分类</span>
            )}
          </div>
        </Card>
      </Link>
    </Col>
  );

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

  if (error) {
    return (
      <Layout className="main-layout education-layout">
        <Content className="education-content">
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <Result
              status="error"
              title="加载失败"
              subTitle={error}
              extra={[
                <Button type="primary" key="retry" onClick={loadData}>
                  重试
                </Button>,
                <Button key="back" onClick={() => window.location.href = '/'}>
                  返回首页
                </Button>
              ]}
            />
          </div>
        </Content>
      </Layout>
    );
  }

  return (
    <Layout className="main-layout education-layout">
      <Content className="education-content">
        {/* 头部区域 */}
        <div className="education-header">
          <Title level={2}>
            <BookOutlined /> 卫星科普
          </Title>
          <Paragraph className="education-intro">
            了解卫星技术、轨道原理、空间环境等知识
          </Paragraph>
          <Search
            placeholder="搜索文章..."
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            className="education-search"
            onSearch={handleSearch}
            onChange={(e) => handleSearch(e.target.value)}
            loading={searching}
          />
        </div>

        {/* 搜索结果 */}
        {searchQuery && (
          <div className="search-results-section">
            <Title level={4}>搜索结果</Title>
            {searching ? (
              <Spin />
            ) : searchResults.length > 0 ? (
              <Row gutter={[16, 16]}>
                {searchResults.map(renderArticleCard)}
              </Row>
            ) : (
              <Empty description="未找到相关文章" />
            )}
          </div>
        )}

        {/* 内容区域 */}
        {!searchQuery && (
          <Tabs
            defaultActiveKey="categories"
            items={[
              {
                key: 'categories',
                label: (
                  <span>
                    <FolderOutlined /> 分类浏览
                  </span>
                ),
                children: (
                  <Row gutter={[16, 16]}>
                    {categories.length > 0 ? (
                      categories.map(renderCategoryCard)
                    ) : (
                      <Col span={24}>
                        <Empty description="暂无分类" />
                      </Col>
                    )}
                  </Row>
                ),
              },
              {
                key: 'latest',
                label: (
                  <span>
                    <FileTextOutlined /> 最新文章
                  </span>
                ),
                children: (
                  <Row gutter={[16, 16]}>
                    {articles.length > 0 ? (
                      articles.map(renderArticleCard)
                    ) : (
                      <Col span={24}>
                        <Empty description="暂无文章" />
                      </Col>
                    )}
                  </Row>
                ),
              },
              {
                key: 'references',
                label: (
                  <span>
                    <LinkOutlined /> 参考资料
                  </span>
                ),
                children: (
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <Link to="/education/references">
                      <Text className="view-all-link">查看所有参考资料 →</Text>
                    </Link>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Content>
    </Layout>
  );
}
