"""科普教育内容数据模型"""
from datetime import datetime
from sqlalchemy import (
    Column, String, Integer, Boolean, DateTime,
    Text, ForeignKey, Table
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from ..database import Base


# 文章-标签关联表
article_tags = Table(
    'article_tags',
    Base.metadata,
    Column('article_id', UUID(as_uuid=True), ForeignKey('education_articles.id', ondelete='CASCADE'), primary_key=True),
    Column('tag_id', UUID(as_uuid=True), ForeignKey('education_tags.id', ondelete='CASCADE'), primary_key=True),
)


class EducationCategory(Base):
    """科普分类表（支持树形结构）"""
    __tablename__ = "education_categories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(100), nullable=False)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text)
    icon = Column(String(50))  # 图标名称
    sort_order = Column(Integer, default=0)

    # 树形结构
    parent_id = Column(UUID(as_uuid=True), ForeignKey('education_categories.id', ondelete='SET NULL'))
    parent = relationship('EducationCategory', remote_side=[id], backref='children')

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    articles = relationship('EducationArticle', back_populates='category')


class EducationArticle(Base):
    """科普文章表"""
    __tablename__ = "education_articles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(255), nullable=False)
    slug = Column(String(255), unique=True, nullable=False, index=True)
    summary = Column(Text)  # 摘要
    content = Column(Text, nullable=False)  # Markdown 内容
    cover_image = Column(String(500))  # 封面图片 URL

    # 分类
    category_id = Column(UUID(as_uuid=True), ForeignKey('education_categories.id', ondelete='SET NULL'))
    category = relationship('EducationCategory', back_populates='articles')

    # 难度级别: beginner, intermediate, advanced
    difficulty = Column(String(20), default='beginner')

    # 状态: draft, published, archived
    status = Column(String(20), default='draft')

    # 统计
    view_count = Column(Integer, default=0)

    # 作者（可选，预留扩展）
    author = Column(String(100))

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
    published_at = Column(DateTime(timezone=True))

    # 关系
    tags = relationship('EducationTag', secondary=article_tags, back_populates='articles')
    references = relationship('EducationReference', back_populates='article')


class EducationTag(Base):
    """科普标签表"""
    __tablename__ = "education_tags"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(50), nullable=False)
    slug = Column(String(50), unique=True, nullable=False, index=True)
    color = Column(String(20))  # 标签颜色

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    # 关系
    articles = relationship('EducationArticle', secondary=article_tags, back_populates='tags')


class EducationReference(Base):
    """参考资料表（论文、数据集）"""
    __tablename__ = "education_references"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(500), nullable=False)
    description = Column(Text)

    # 类型: paper, dataset, website, book
    ref_type = Column(String(20), nullable=False)

    # 链接信息
    url = Column(String(1000))
    doi = Column(String(100))  # DOI 标识符（论文）

    # 论文特有字段
    authors = Column(Text)  # 作者列表
    journal = Column(String(255))  # 期刊名
    publish_year = Column(Integer)

    # 数据集特有字段
    data_format = Column(String(50))  # 数据格式描述
    data_size = Column(String(50))  # 数据大小

    # 关联文章（可选）
    article_id = Column(UUID(as_uuid=True), ForeignKey('education_articles.id', ondelete='SET NULL'))
    article = relationship('EducationArticle', back_populates='references')

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
