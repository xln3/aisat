"""科普教育相关 Pydantic schemas"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict
from uuid import UUID


# ========== 标签 ==========

class TagBase(BaseModel):
    """标签基础字段"""
    name: str
    slug: str
    color: Optional[str] = None


class TagCreate(TagBase):
    """创建标签请求"""
    pass


class TagResponse(TagBase):
    """标签响应"""
    id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ========== 分类 ==========

class CategoryBase(BaseModel):
    """分类基础字段"""
    name: str
    slug: str
    description: Optional[str] = None
    icon: Optional[str] = None
    sort_order: int = 0


class CategoryCreate(CategoryBase):
    """创建分类请求"""
    parent_id: Optional[UUID] = None


class CategoryUpdate(BaseModel):
    """更新分类请求"""
    name: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    sort_order: Optional[int] = None
    parent_id: Optional[UUID] = None


class CategoryResponse(CategoryBase):
    """分类响应"""
    id: UUID
    parent_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CategoryWithChildren(CategoryResponse):
    """带子分类的分类响应"""
    children: List['CategoryWithChildren'] = []
    article_count: int = 0


# ========== 参考资料 ==========

class ReferenceBase(BaseModel):
    """参考资料基础字段"""
    title: str
    description: Optional[str] = None
    ref_type: str  # paper, dataset, website, book
    url: Optional[str] = None
    doi: Optional[str] = None
    authors: Optional[str] = None
    journal: Optional[str] = None
    publish_year: Optional[int] = None
    data_format: Optional[str] = None
    data_size: Optional[str] = None


class ReferenceCreate(ReferenceBase):
    """创建参考资料请求"""
    article_id: Optional[UUID] = None


class ReferenceUpdate(BaseModel):
    """更新参考资料请求"""
    title: Optional[str] = None
    description: Optional[str] = None
    ref_type: Optional[str] = None
    url: Optional[str] = None
    doi: Optional[str] = None
    authors: Optional[str] = None
    journal: Optional[str] = None
    publish_year: Optional[int] = None
    data_format: Optional[str] = None
    data_size: Optional[str] = None
    article_id: Optional[UUID] = None


class ReferenceResponse(ReferenceBase):
    """参考资料响应"""
    id: UUID
    article_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ========== 文章 ==========

class ArticleBase(BaseModel):
    """文章基础字段"""
    title: str
    slug: str
    summary: Optional[str] = None
    content: str
    cover_image: Optional[str] = None
    difficulty: str = 'beginner'  # beginner, intermediate, advanced
    status: str = 'draft'  # draft, published, archived
    author: Optional[str] = None


class ArticleCreate(ArticleBase):
    """创建文章请求"""
    category_id: Optional[UUID] = None
    tag_ids: List[UUID] = []


class ArticleUpdate(BaseModel):
    """更新文章请求"""
    title: Optional[str] = None
    slug: Optional[str] = None
    summary: Optional[str] = None
    content: Optional[str] = None
    cover_image: Optional[str] = None
    difficulty: Optional[str] = None
    status: Optional[str] = None
    author: Optional[str] = None
    category_id: Optional[UUID] = None
    tag_ids: Optional[List[UUID]] = None


class ArticleBrief(BaseModel):
    """文章简要信息（用于列表）"""
    id: UUID
    title: str
    slug: str
    summary: Optional[str] = None
    cover_image: Optional[str] = None
    difficulty: str
    status: str
    view_count: int
    category_id: Optional[UUID] = None
    created_at: datetime
    published_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ArticleResponse(ArticleBase):
    """文章详情响应"""
    id: UUID
    category_id: Optional[UUID] = None
    category: Optional[CategoryResponse] = None
    tags: List[TagResponse] = []
    references: List[ReferenceResponse] = []
    view_count: int
    created_at: datetime
    updated_at: datetime
    published_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ArticleListResponse(BaseModel):
    """文章列表响应"""
    items: List[ArticleBrief]
    total: int
    page: int
    page_size: int


# ========== 搜索 ==========

class SearchResult(BaseModel):
    """搜索结果"""
    articles: List[ArticleBrief]
    total: int


# 处理循环引用
CategoryWithChildren.model_rebuild()
