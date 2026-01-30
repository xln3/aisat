"""科普教育 API 路由"""
from typing import Optional, List
from uuid import UUID
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..database import get_db
from ..models import EducationCategory, EducationArticle, EducationTag, EducationReference
from ..schemas import (
    CategoryCreate, CategoryUpdate, CategoryResponse, CategoryWithChildren,
    TagCreate, TagResponse,
    ArticleCreate, ArticleUpdate, ArticleBrief, ArticleResponse, ArticleListResponse,
    ReferenceCreate, ReferenceUpdate, ReferenceResponse,
    SearchResult,
)

router = APIRouter(prefix="/education", tags=["education"])


# ========== 分类 API ==========

@router.get("/categories", response_model=List[CategoryWithChildren])
async def list_categories(
    db: AsyncSession = Depends(get_db),
):
    """获取分类列表（树形结构）"""
    # 获取所有分类
    query = select(EducationCategory).order_by(EducationCategory.sort_order, EducationCategory.name)
    result = await db.execute(query)
    categories = result.scalars().all()

    # 优化：一次查询获取所有分类的文章数量
    count_query = select(
        EducationArticle.category_id,
        func.count().label('article_count')
    ).where(
        EducationArticle.status == 'published'
    ).group_by(
        EducationArticle.category_id
    )
    count_result = await db.execute(count_query)
    counts_dict = {str(cat_id): count for cat_id, count in count_result}

    # 第一遍：为每个分类创建响应对象
    response_map = {}
    for cat in categories:
        # 从字典获取预计算的文章数量
        article_count = counts_dict.get(str(cat.id), 0)

        cat_response = CategoryWithChildren(
            id=cat.id,
            name=cat.name,
            slug=cat.slug,
            description=cat.description,
            icon=cat.icon,
            sort_order=cat.sort_order,
            parent_id=cat.parent_id,
            created_at=cat.created_at,
            updated_at=cat.updated_at,
            children=[],
            article_count=article_count,
        )
        response_map[str(cat.id)] = cat_response

    # 第二遍：构建树形结构
    root_categories = []
    for cat in categories:
        cat_response = response_map[str(cat.id)]
        if cat.parent_id is None:
            root_categories.append(cat_response)
        else:
            parent_response = response_map.get(str(cat.parent_id))
            if parent_response:
                parent_response.children.append(cat_response)

    return root_categories


@router.get("/categories/{category_id}", response_model=CategoryResponse)
async def get_category(
    category_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """获取分类详情"""
    query = select(EducationCategory).where(EducationCategory.id == category_id)
    result = await db.execute(query)
    category = result.scalar_one_or_none()

    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    return CategoryResponse.model_validate(category)


@router.post("/categories", response_model=CategoryResponse)
async def create_category(
    data: CategoryCreate,
    db: AsyncSession = Depends(get_db),
):
    """创建分类"""
    # 检查 slug 是否已存在
    existing = await db.execute(
        select(EducationCategory).where(EducationCategory.slug == data.slug)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Category with this slug already exists")

    category = EducationCategory(**data.model_dump())
    db.add(category)
    await db.commit()
    await db.refresh(category)

    return CategoryResponse.model_validate(category)


@router.patch("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: UUID,
    data: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
):
    """更新分类"""
    query = select(EducationCategory).where(EducationCategory.id == category_id)
    result = await db.execute(query)
    category = result.scalar_one_or_none()

    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(category, key, value)

    await db.commit()
    await db.refresh(category)

    return CategoryResponse.model_validate(category)


# ========== 标签 API ==========

@router.get("/tags", response_model=List[TagResponse])
async def list_tags(
    db: AsyncSession = Depends(get_db),
):
    """获取标签列表"""
    query = select(EducationTag).order_by(EducationTag.name)
    result = await db.execute(query)
    tags = result.scalars().all()
    return [TagResponse.model_validate(t) for t in tags]


@router.post("/tags", response_model=TagResponse)
async def create_tag(
    data: TagCreate,
    db: AsyncSession = Depends(get_db),
):
    """创建标签"""
    existing = await db.execute(
        select(EducationTag).where(EducationTag.slug == data.slug)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Tag with this slug already exists")

    tag = EducationTag(**data.model_dump())
    db.add(tag)
    await db.commit()
    await db.refresh(tag)

    return TagResponse.model_validate(tag)


# ========== 文章 API ==========

@router.get("/articles", response_model=ArticleListResponse)
async def list_articles(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    category_id: Optional[UUID] = None,
    tag_id: Optional[UUID] = None,
    difficulty: Optional[str] = None,
    status: Optional[str] = Query(None, description="Filter by status (draft, published, archived)"),
    db: AsyncSession = Depends(get_db),
):
    """获取文章列表"""
    query = select(EducationArticle)

    # 默认只返回已发布的文章
    if status:
        query = query.where(EducationArticle.status == status)
    else:
        query = query.where(EducationArticle.status == 'published')

    if category_id:
        query = query.where(EducationArticle.category_id == category_id)

    if tag_id:
        query = query.join(EducationArticle.tags).where(EducationTag.id == tag_id)

    if difficulty:
        query = query.where(EducationArticle.difficulty == difficulty)

    # 计算总数
    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    # 分页
    offset = (page - 1) * page_size
    query = query.order_by(EducationArticle.published_at.desc().nullsfirst(), EducationArticle.created_at.desc())
    query = query.offset(offset).limit(page_size)

    result = await db.execute(query)
    articles = result.scalars().all()

    return ArticleListResponse(
        items=[ArticleBrief.model_validate(a) for a in articles],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/articles/{slug}", response_model=ArticleResponse)
async def get_article(
    slug: str,
    db: AsyncSession = Depends(get_db),
):
    """获取文章详情"""
    query = (
        select(EducationArticle)
        .where(EducationArticle.slug == slug)
        .options(
            selectinload(EducationArticle.category),
            selectinload(EducationArticle.tags),
            selectinload(EducationArticle.references),
        )
    )
    result = await db.execute(query)
    article = result.scalar_one_or_none()

    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    # 增加浏览次数
    article.view_count += 1
    await db.commit()

    return ArticleResponse.model_validate(article)


@router.post("/articles", response_model=ArticleResponse)
async def create_article(
    data: ArticleCreate,
    db: AsyncSession = Depends(get_db),
):
    """创建文章"""
    # 检查 slug 是否已存在
    existing = await db.execute(
        select(EducationArticle).where(EducationArticle.slug == data.slug)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Article with this slug already exists")

    # 提取 tag_ids 并创建文章
    tag_ids = data.tag_ids
    article_data = data.model_dump(exclude={'tag_ids'})
    article = EducationArticle(**article_data)

    # 关联标签
    if tag_ids:
        tags_query = select(EducationTag).where(EducationTag.id.in_(tag_ids))
        tags_result = await db.execute(tags_query)
        article.tags = list(tags_result.scalars().all())

    # 如果状态为已发布，设置发布时间
    if article.status == 'published':
        article.published_at = datetime.utcnow()

    db.add(article)
    await db.commit()
    await db.refresh(article)

    # 重新加载关系
    query = (
        select(EducationArticle)
        .where(EducationArticle.id == article.id)
        .options(
            selectinload(EducationArticle.category),
            selectinload(EducationArticle.tags),
            selectinload(EducationArticle.references),
        )
    )
    result = await db.execute(query)
    article = result.scalar_one()

    return ArticleResponse.model_validate(article)


@router.patch("/articles/{article_id}", response_model=ArticleResponse)
async def update_article(
    article_id: UUID,
    data: ArticleUpdate,
    db: AsyncSession = Depends(get_db),
):
    """更新文章"""
    query = (
        select(EducationArticle)
        .where(EducationArticle.id == article_id)
        .options(
            selectinload(EducationArticle.category),
            selectinload(EducationArticle.tags),
            selectinload(EducationArticle.references),
        )
    )
    result = await db.execute(query)
    article = result.scalar_one_or_none()

    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    update_data = data.model_dump(exclude_unset=True)

    # 处理标签更新
    if 'tag_ids' in update_data:
        tag_ids = update_data.pop('tag_ids')
        if tag_ids is not None:
            tags_query = select(EducationTag).where(EducationTag.id.in_(tag_ids))
            tags_result = await db.execute(tags_query)
            article.tags = list(tags_result.scalars().all())

    # 更新其他字段
    for key, value in update_data.items():
        setattr(article, key, value)

    # 如果状态变为已发布且没有发布时间，设置发布时间
    if article.status == 'published' and article.published_at is None:
        article.published_at = datetime.utcnow()

    await db.commit()
    await db.refresh(article)

    return ArticleResponse.model_validate(article)


@router.delete("/articles/{article_id}")
async def delete_article(
    article_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """删除文章"""
    query = select(EducationArticle).where(EducationArticle.id == article_id)
    result = await db.execute(query)
    article = result.scalar_one_or_none()

    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    await db.delete(article)
    await db.commit()

    return {"status": "ok", "message": "Article deleted"}


# ========== 参考资料 API ==========

@router.get("/references", response_model=List[ReferenceResponse])
async def list_references(
    ref_type: Optional[str] = None,
    article_id: Optional[UUID] = None,
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
):
    """获取参考资料列表"""
    query = select(EducationReference)

    if ref_type:
        query = query.where(EducationReference.ref_type == ref_type)

    if article_id:
        query = query.where(EducationReference.article_id == article_id)

    query = query.order_by(EducationReference.created_at.desc()).limit(limit)

    result = await db.execute(query)
    references = result.scalars().all()

    return [ReferenceResponse.model_validate(r) for r in references]


@router.post("/references", response_model=ReferenceResponse)
async def create_reference(
    data: ReferenceCreate,
    db: AsyncSession = Depends(get_db),
):
    """创建参考资料"""
    reference = EducationReference(**data.model_dump())
    db.add(reference)
    await db.commit()
    await db.refresh(reference)

    return ReferenceResponse.model_validate(reference)


@router.patch("/references/{reference_id}", response_model=ReferenceResponse)
async def update_reference(
    reference_id: UUID,
    data: ReferenceUpdate,
    db: AsyncSession = Depends(get_db),
):
    """更新参考资料"""
    query = select(EducationReference).where(EducationReference.id == reference_id)
    result = await db.execute(query)
    reference = result.scalar_one_or_none()

    if not reference:
        raise HTTPException(status_code=404, detail="Reference not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(reference, key, value)

    await db.commit()
    await db.refresh(reference)

    return ReferenceResponse.model_validate(reference)


@router.delete("/references/{reference_id}")
async def delete_reference(
    reference_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """删除参考资料"""
    query = select(EducationReference).where(EducationReference.id == reference_id)
    result = await db.execute(query)
    reference = result.scalar_one_or_none()

    if not reference:
        raise HTTPException(status_code=404, detail="Reference not found")

    await db.delete(reference)
    await db.commit()

    return {"status": "ok", "message": "Reference deleted"}


# ========== 搜索 API ==========

@router.get("/search", response_model=SearchResult)
async def search_articles(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """全文搜索文章"""
    search_filter = or_(
        EducationArticle.title.ilike(f"%{q}%"),
        EducationArticle.summary.ilike(f"%{q}%"),
        EducationArticle.content.ilike(f"%{q}%"),
    )

    query = (
        select(EducationArticle)
        .where(search_filter, EducationArticle.status == 'published')
        .order_by(EducationArticle.published_at.desc())
        .limit(limit)
    )

    result = await db.execute(query)
    articles = result.scalars().all()

    return SearchResult(
        articles=[ArticleBrief.model_validate(a) for a in articles],
        total=len(articles),
    )
