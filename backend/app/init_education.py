"""初始化科普系统数据库和默认数据"""
import asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from .config import get_settings
from .models import EducationCategory, EducationTag
from .database import Base

settings = get_settings()

# 转换数据库 URL
database_url = settings.DATABASE_URL
if database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)


# 默认分类数据
DEFAULT_CATEGORIES = [
    # 卫星种类
    {
        "name": "卫星种类",
        "slug": "satellite-types",
        "description": "按功能分类的各种卫星类型介绍",
        "icon": "rocket",
        "sort_order": 1,
        "children": [
            {"name": "通信卫星", "slug": "communication-satellites", "description": "用于电话、电视、互联网等通信服务"},
            {"name": "导航卫星", "slug": "navigation-satellites", "description": "GPS、北斗、GLONASS等定位导航系统"},
            {"name": "气象卫星", "slug": "weather-satellites", "description": "观测天气和气候变化"},
            {"name": "侦察卫星", "slug": "reconnaissance-satellites", "description": "用于军事和情报收集"},
            {"name": "科学卫星", "slug": "science-satellites", "description": "科学研究和太空探索"},
        ],
    },
    # 轨道种类
    {
        "name": "轨道种类",
        "slug": "orbit-types",
        "description": "各种卫星轨道类型及其特点",
        "icon": "global",
        "sort_order": 2,
        "children": [
            {"name": "近地轨道 (LEO)", "slug": "leo", "description": "高度200-2000km，用于地球观测、空间站等"},
            {"name": "中地球轨道 (MEO)", "slug": "meo", "description": "高度2000-35786km，用于导航卫星"},
            {"name": "地球同步轨道 (GEO)", "slug": "geo", "description": "高度约35786km，用于通信和气象卫星"},
            {"name": "高椭圆轨道 (HEO)", "slug": "heo", "description": "远地点高度很高的椭圆轨道"},
            {"name": "极地轨道", "slug": "polar-orbit", "description": "经过南北极的轨道，可观测全球"},
            {"name": "太阳同步轨道", "slug": "sun-sync-orbit", "description": "始终保持与太阳固定角度的轨道"},
        ],
    },
    # 卫星参数
    {
        "name": "轨道参数",
        "slug": "orbital-parameters",
        "description": "描述卫星轨道的关键参数",
        "icon": "calculator",
        "sort_order": 3,
        "children": [
            {"name": "两行轨道数据 (TLE)", "slug": "tle", "description": "标准的轨道数据格式"},
            {"name": "轨道六要素", "slug": "orbital-elements", "description": "描述轨道的六个基本参数"},
            {"name": "远地点与近地点", "slug": "apogee-perigee", "description": "轨道距离地球最远和最近的点"},
        ],
    },
    # 辐射影响
    {
        "name": "空间辐射环境",
        "slug": "radiation-environment",
        "description": "太空辐射对卫星和人员的影响",
        "icon": "thunderbolt",
        "sort_order": 4,
        "children": [
            {"name": "范艾伦辐射带", "slug": "van-allen-belts", "description": "地球磁场捕获的高能带电粒子区域"},
            {"name": "太阳风暴", "slug": "solar-storms", "description": "太阳耀斑和日冕物质抛射的影响"},
            {"name": "宇宙射线", "slug": "cosmic-rays", "description": "来自深空的高能粒子"},
            {"name": "单粒子效应", "slug": "single-event-effects", "description": "高能粒子击中电子器件导致的故障"},
            {"name": "总剂量效应", "slug": "total-ionizing-dose", "description": "辐射累积对电子器件的损害"},
            {"name": "位移损伤", "slug": "displacement-damage", "description": "辐射导致的晶体结构损伤"},
        ],
    },
]

# 默认标签
DEFAULT_TAGS = [
    {"name": "入门知识", "slug": "beginner", "color": "green"},
    {"name": "技术原理", "slug": "technical", "color": "blue"},
    {"name": "空间环境", "slug": "space-environment", "color": "purple"},
    {"name": "卫星应用", "slug": "satellite-applications", "color": "orange"},
    {"name": "轨道力学", "slug": "orbital-mechanics", "color": "cyan"},
    {"name": "通信技术", "slug": "communication", "color": "magenta"},
    {"name": "遥感技术", "slug": "remote-sensing", "color": "lime"},
]


async def init_education_tables(drop_existing: bool = False):
    """初始化科普系统数据库表"""
    engine = create_async_engine(database_url, echo=True)

    async with engine.begin() as conn:
        if drop_existing:
            # 删除现有表（按依赖顺序）
            await conn.execute(text("DROP TABLE IF EXISTS article_tags CASCADE"))
            await conn.execute(text("DROP TABLE IF EXISTS education_references CASCADE"))
            await conn.execute(text("DROP TABLE IF EXISTS education_articles CASCADE"))
            await conn.execute(text("DROP TABLE IF EXISTS education_tags CASCADE"))
            await conn.execute(text("DROP TABLE IF EXISTS education_categories CASCADE"))

        # 创建所有表
        await conn.run_sync(Base.metadata.create_all)

    await engine.dispose()
    print("Education tables created successfully!")


async def init_default_data():
    """初始化默认分类和标签数据"""
    engine = create_async_engine(database_url, echo=False)
    async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        # 检查是否已有数据
        from sqlalchemy import select, func
        count = await session.execute(select(func.count()).select_from(EducationCategory))
        if count.scalar() > 0:
            print("Default data already exists, skipping...")
            await engine.dispose()
            return

        # 创建分类
        for cat_data in DEFAULT_CATEGORIES:
            children = cat_data.pop("children", [])
            parent = EducationCategory(**cat_data)
            session.add(parent)
            await session.flush()  # 获取 parent.id

            for child_data in children:
                child = EducationCategory(
                    parent_id=parent.id,
                    sort_order=0,
                    **child_data
                )
                session.add(child)

        # 创建标签
        for tag_data in DEFAULT_TAGS:
            tag = EducationTag(**tag_data)
            session.add(tag)

        await session.commit()
        print("Default categories and tags created successfully!")

    await engine.dispose()


async def main():
    """主函数"""
    print("Initializing education system...")
    await init_education_tables(drop_existing=False)
    await init_default_data()
    print("Done!")


if __name__ == "__main__":
    asyncio.run(main())
