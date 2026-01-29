/**
 * 科普教育 API 服务
 */

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `HTTP ${response.status}`);
  }

  return response.json();
}

// ============= 类型定义 =============

export interface Tag {
  id: string;
  name: string;
  slug: string;
  color?: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  sort_order: number;
  parent_id?: string;
  created_at: string;
  updated_at: string;
}

export interface CategoryWithChildren extends Category {
  children: CategoryWithChildren[];
  article_count: number;
}

export interface Reference {
  id: string;
  title: string;
  description?: string;
  ref_type: 'paper' | 'dataset' | 'website' | 'book';
  url?: string;
  doi?: string;
  authors?: string;
  journal?: string;
  publish_year?: number;
  data_format?: string;
  data_size?: string;
  article_id?: string;
  created_at: string;
  updated_at: string;
}

export interface ArticleBrief {
  id: string;
  title: string;
  slug: string;
  summary?: string;
  cover_image?: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  status: 'draft' | 'published' | 'archived';
  view_count: number;
  category_id?: string;
  created_at: string;
  published_at?: string;
}

export interface Article extends ArticleBrief {
  content: string;
  author?: string;
  category?: Category;
  tags: Tag[];
  references: Reference[];
  updated_at: string;
}

export interface ArticleListResponse {
  items: ArticleBrief[];
  total: number;
  page: number;
  page_size: number;
}

export interface SearchResult {
  articles: ArticleBrief[];
  total: number;
}

// ============= 分类 API =============

export async function getCategories(): Promise<CategoryWithChildren[]> {
  return fetchJson(`${API_BASE}/education/categories`);
}

export async function getCategory(id: string): Promise<Category> {
  return fetchJson(`${API_BASE}/education/categories/${id}`);
}

// ============= 标签 API =============

export async function getTags(): Promise<Tag[]> {
  return fetchJson(`${API_BASE}/education/tags`);
}

// ============= 文章 API =============

export interface ListArticlesParams {
  page?: number;
  page_size?: number;
  category_id?: string;
  tag_id?: string;
  difficulty?: string;
  status?: string;
}

export async function getArticles(
  params: ListArticlesParams = {}
): Promise<ArticleListResponse> {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  return fetchJson(`${API_BASE}/education/articles?${searchParams}`);
}

export async function getArticle(slug: string): Promise<Article> {
  return fetchJson(`${API_BASE}/education/articles/${slug}`);
}

// ============= 参考资料 API =============

export interface ListReferencesParams {
  ref_type?: string;
  article_id?: string;
  limit?: number;
}

export async function getReferences(
  params: ListReferencesParams = {}
): Promise<Reference[]> {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  return fetchJson(`${API_BASE}/education/references?${searchParams}`);
}

// ============= 搜索 API =============

export async function searchArticles(
  query: string,
  limit = 20
): Promise<SearchResult> {
  return fetchJson(
    `${API_BASE}/education/search?q=${encodeURIComponent(query)}&limit=${limit}`
  );
}
