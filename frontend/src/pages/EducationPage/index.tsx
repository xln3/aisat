/**
 * 科普主页 - 侧栏树形目录版
 */
import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layout, Card, List, Typography, Spin, Input, Empty, Tag, Result, Button, Tree } from 'antd';
import type { TreeDataNode } from 'antd';
import {
  BookOutlined,
  SearchOutlined,
  FolderOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import { debounce } from 'lodash';
import * as educationApi from '../../services/educationApi';
import type { CategoryWithChildren, ArticleBrief } from '../../services/educationApi';
import './Education.css';

const { Sider, Content } = Layout;
const { Title, Paragraph, Text } = Typography;
const { Search } = Input;

// 难度级别映射
const difficultyMap: Record<string, { label: string; color: string }> = {
  beginner: { label: '入门', color: 'green' },
  intermediate: { label: '进阶', color: 'blue' },
  advanced: { label: '高级', color: 'purple' },
};

export default function EducationPage() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<CategoryWithChildren[]>([]);
  const [articles, setArticles] = useState<ArticleBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ArticleBrief[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);
  const [categoryArticles, setCategoryArticles] = useState<ArticleBrief[]>([]);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [siderCollapsed, setSiderCollapsed] = useState(false);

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

  // 加载指定分类的文章
  const loadCategoryArticles = async (slug: string) => {
    setLoadingArticles(true);
    try {
      const result = await educationApi.getArticles({ category: slug, page_size: 100 });
      setCategoryArticles(result.items);
    } catch (error) {
      console.error('Failed to load category articles:', error);
    } finally {
      setLoadingArticles(false);
    }
  };

  // 处理分类选择
  const handleCategorySelect = (slug: string) => {
    setSelectedCategorySlug(slug);
    setSearchQuery(''); // 清除搜索
    loadCategoryArticles(slug);
  };

  // 转换分类树为 TreeDataNode
  const buildTreeData = useCallback((cats: CategoryWithChildren[]): TreeDataNode[] => {
    return cats.map((cat) => ({
      title: (
        <span className="tree-node-title">
          <FolderOutlined style={{ marginRight: 4 }} />
          {cat.name}
          <span className="article-count"> ({cat.article_count})</span>
        </span>
      ),
      key: cat.slug,
      icon: cat.children.length > 0 ? <FolderOpenOutlined /> : <FileTextOutlined />,
      children: cat.children.length > 0 ? buildTreeData(cat.children) : undefined,
    }));
  }, []);

  const treeData = useMemo(() => buildTreeData(categories), [categories, buildTreeData]);

  // 渲染文章列表项
  const renderArticleItem = (article: ArticleBrief) => (
    <List.Item
      key={article.id}
      className="article-list-item"
      onClick={() => navigate(`/education/article/${article.slug}`)}
      style={{ cursor: 'pointer' }}
    >
      <List.Item.Meta
        avatar={
          article.cover_image && (
            <div
              className="article-thumbnail"
              style={{
                backgroundImage: `url(${article.cover_image})`,
                width: 80,
                height: 80,
                backgroundSize: 'cover',
                borderRadius: 4,
              }}
            />
          )
        }
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Tag color={difficultyMap[article.difficulty]?.color} style={{ marginRight: 0 }}>
              {difficultyMap[article.difficulty]?.label}
            </Tag>
            <span className="article-title">{article.title}</span>
          </div>
        }
        description={
          <div>
            {article.summary && (
              <Paragraph ellipsis={{ rows: 2 }} style={{ margin: '8px 0', color: '#8892b0' }}>
                {article.summary}
              </Paragraph>
            )}
            <div className="article-meta" style={{ color: '#64748b', fontSize: 12 }}>
              <span>{article.view_count} 次阅读</span>
              {article.published_at && (
                <>
                  <span style={{ margin: '0 8px' }}>•</span>
                  <span>{new Date(article.published_at).toLocaleDateString('zh-CN')}</span>
                </>
              )}
            </div>
          </div>
        }
      />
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
    <Layout className="main-layout education-layout" style={{ height: '100vh' }}>
      {/* 左侧分类树形目录 */}
      <Sider
        width={280}
        collapsedWidth={0}
        collapsible
        collapsed={siderCollapsed}
        onCollapse={setSiderCollapsed}
        theme="dark"
        className="education-sider"
        style={{
          background: '#0a0e1a',
          borderRight: '1px solid #2d3a52',
        }}
      >
        <div className="sider-header" style={{ padding: '16px', borderBottom: '1px solid #2d3a52' }}>
          <Title level={4} style={{ color: '#00d4ff', margin: 0 }}>
            <BookOutlined /> 分类目录
          </Title>
        </div>
        <div style={{ padding: '8px', overflowY: 'auto', height: 'calc(100% - 65px)' }}>
          {categories.length > 0 ? (
            <Tree
              treeData={treeData}
              defaultExpandAll
              onSelect={(keys) => {
                if (keys.length > 0) {
                  handleCategorySelect(keys[0] as string);
                }
              }}
              selectedKeys={selectedCategorySlug ? [selectedCategorySlug] : []}
              className="education-tree"
            />
          ) : (
            <Empty description="暂无分类" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          )}
        </div>
      </Sider>

      {/* 右侧内容区 */}
      <Content className="education-content" style={{ padding: 24, overflowY: 'auto' }}>
        {/* 头部搜索 */}
        <div className="education-header" style={{ marginBottom: 24 }}>
          <Title level={2}>
            <BookOutlined /> 卫星科普
          </Title>
          <Paragraph className="education-intro" style={{ color: '#8892b0' }}>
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
            style={{ maxWidth: 600 }}
          />
        </div>

        {/* 搜索结果 */}
        {searchQuery && (
          <div className="search-results-section">
            <Title level={4}>搜索结果</Title>
            {searching ? (
              <div style={{ textAlign: 'center', padding: 40 }}>
                <Spin size="large" />
              </div>
            ) : searchResults.length > 0 ? (
              <List
                itemLayout="vertical"
                dataSource={searchResults}
                renderItem={renderArticleItem}
                className="education-article-list"
              />
            ) : (
              <Empty description="未找到相关文章" />
            )}
          </div>
        )}

        {/* 分类文章列表 */}
        {!searchQuery && selectedCategorySlug && (
          <div className="category-articles-section">
            <Title level={4}>
              <FolderOutlined /> {categories.find(c => c.slug === selectedCategorySlug)?.name || '文章列表'}
            </Title>
            {loadingArticles ? (
              <div style={{ textAlign: 'center', padding: 40 }}>
                <Spin size="large" />
              </div>
            ) : categoryArticles.length > 0 ? (
              <List
                itemLayout="vertical"
                dataSource={categoryArticles}
                renderItem={renderArticleItem}
                pagination={{ pageSize: 10, showSizeChanger: true }}
                className="education-article-list"
              />
            ) : (
              <Empty description="该分类下暂无文章" />
            )}
          </div>
        )}

        {/* 默认视图：最新文章 */}
        {!searchQuery && !selectedCategorySlug && (
          <div className="latest-articles-section">
            <Title level={4}>
              <FileTextOutlined /> 最新文章
            </Title>
            {articles.length > 0 ? (
              <List
                itemLayout="vertical"
                dataSource={articles}
                renderItem={renderArticleItem}
                className="education-article-list"
              />
            ) : (
              <Empty description="暂无文章" />
            )}
            <div style={{ marginTop: 32, textAlign: 'center' }}>
              <Link to="/education/references">
                <Button type="link" icon={<LinkOutlined />} size="large">
                  查看参考资料
                </Button>
              </Link>
            </div>
          </div>
        )}
      </Content>
    </Layout>
  );
}
