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


# 默认分类数据 - 按航天科普的科学体系组织
DEFAULT_CATEGORIES = [
    # 1. 卫星基础知识
    {
        "name": "卫星基础",
        "slug": "satellite-basics",
        "description": "了解人造卫星的基本概念、组成结构和工作原理",
        "icon": "rocket",
        "sort_order": 1,
        "children": [
            {"name": "卫星的定义与分类", "slug": "satellite-definition", "description": "什么是人造卫星，卫星的基本分类方法"},
            {"name": "卫星的组成与结构", "slug": "satellite-structure", "description": "卫星平台、有效载荷等主要组成部分"},
            {"name": "卫星的发射与入轨", "slug": "satellite-launch", "description": "运载火箭、发射窗口、入轨过程"},
            {"name": "卫星的寿命与退役", "slug": "satellite-lifecycle", "description": "在轨寿命、退役方式、空间碎片问题"},
        ],
    },
    # 2. 卫星应用
    {
        "name": "卫星应用",
        "slug": "satellite-applications",
        "description": "卫星在通信、导航、遥感等领域的应用",
        "icon": "appstore",
        "sort_order": 2,
        "children": [
            {"name": "通信卫星", "slug": "communication-satellites", "description": "卫星通信原理、星座系统、Starlink等"},
            {"name": "导航卫星", "slug": "navigation-satellites", "description": "GPS、北斗、GLONASS、Galileo系统"},
            {"name": "遥感卫星", "slug": "remote-sensing-satellites", "description": "光学遥感、雷达遥感、高分辨率成像"},
            {"name": "气象卫星", "slug": "weather-satellites", "description": "静止轨道和极轨气象卫星、天气预报"},
            {"name": "科学探测卫星", "slug": "science-satellites", "description": "空间望远镜、太阳观测、深空探测"},
            {"name": "侦察与军事卫星", "slug": "reconnaissance-satellites", "description": "光学/雷达侦察、电子侦察、预警卫星"},
        ],
    },
    # 3. 轨道力学
    {
        "name": "轨道力学",
        "slug": "orbital-mechanics",
        "description": "卫星轨道的物理原理和数学描述",
        "icon": "global",
        "sort_order": 3,
        "children": [
            {"name": "开普勒定律", "slug": "kepler-laws", "description": "行星运动三大定律及其在卫星轨道中的应用"},
            {"name": "轨道类型", "slug": "orbit-types", "description": "LEO/MEO/GEO/HEO、极轨道、太阳同步轨道"},
            {"name": "轨道六要素", "slug": "orbital-elements", "description": "半长轴、偏心率、倾角、升交点等"},
            {"name": "两行轨道数据(TLE)", "slug": "tle", "description": "TLE格式解读、SGP4算法、轨道预报"},
            {"name": "轨道机动", "slug": "orbital-maneuvers", "description": "变轨、交会对接、离轨、空间交通管理"},
        ],
    },
    # 4. 空间环境
    {
        "name": "空间环境",
        "slug": "space-environment",
        "description": "太空中的物理环境及其对航天器的影响",
        "icon": "thunderbolt",
        "sort_order": 4,
        "children": [
            {"name": "范艾伦辐射带", "slug": "van-allen-belts", "description": "内外辐射带的形成、分布和特征"},
            {"name": "太阳活动", "slug": "solar-activity", "description": "太阳黑子周期、耀斑、日冕物质抛射"},
            {"name": "地磁环境", "slug": "geomagnetic-environment", "description": "地球磁场、磁暴、极光"},
            {"name": "空间辐射效应", "slug": "radiation-effects", "description": "单粒子效应、总剂量效应、位移损伤"},
            {"name": "空间碎片", "slug": "space-debris", "description": "碎片来源、跟踪监测、防护与清除"},
            {"name": "大气阻力", "slug": "atmospheric-drag", "description": "热层大气、卫星轨道衰减、再入烧毁"},
        ],
    },
    # 5. 航天技术
    {
        "name": "航天技术",
        "slug": "space-technology",
        "description": "卫星和运载火箭的关键技术",
        "icon": "tool",
        "sort_order": 5,
        "children": [
            {"name": "推进系统", "slug": "propulsion-systems", "description": "化学推进、电推进、离子推进"},
            {"name": "电源系统", "slug": "power-systems", "description": "太阳能电池、蓄电池、核电源"},
            {"name": "姿态控制", "slug": "attitude-control", "description": "三轴稳定、自旋稳定、姿态敏感器"},
            {"name": "热控系统", "slug": "thermal-control", "description": "热设计、散热器、热管"},
            {"name": "星上计算与AI", "slug": "onboard-computing", "description": "星载计算机、边缘AI、自主运行"},
        ],
    },
    # 6. 历史与前沿
    {
        "name": "历史与前沿",
        "slug": "history-and-frontier",
        "description": "航天历史里程碑和前沿发展",
        "icon": "history",
        "sort_order": 6,
        "children": [
            {"name": "航天史上的里程碑", "slug": "space-milestones", "description": "Sputnik、Apollo、ISS等重大事件"},
            {"name": "商业航天", "slug": "commercial-space", "description": "SpaceX、蓝色起源、商业卫星服务"},
            {"name": "巨型星座", "slug": "mega-constellations", "description": "Starlink、OneWeb、国网星座"},
            {"name": "深空探测", "slug": "deep-space-exploration", "description": "月球、火星、小行星探测"},
        ],
    },
]

# 默认标签
DEFAULT_TAGS = [
    {"name": "入门知识", "slug": "beginner", "color": "green"},
    {"name": "进阶内容", "slug": "intermediate", "color": "blue"},
    {"name": "高级专题", "slug": "advanced", "color": "purple"},
    {"name": "技术原理", "slug": "technical", "color": "geekblue"},
    {"name": "空间环境", "slug": "space-environment", "color": "volcano"},
    {"name": "卫星应用", "slug": "applications", "color": "orange"},
    {"name": "轨道力学", "slug": "orbital-mechanics", "color": "cyan"},
    {"name": "航天历史", "slug": "space-history", "color": "gold"},
    {"name": "前沿技术", "slug": "frontier", "color": "magenta"},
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


async def init_default_data(force_recreate: bool = False):
    """初始化默认分类和标签数据"""
    engine = create_async_engine(database_url, echo=False)
    async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        # 检查是否已有数据
        from sqlalchemy import select, func
        count = await session.execute(select(func.count()).select_from(EducationCategory))
        existing_count = count.scalar() or 0

        if existing_count > 0 and not force_recreate:
            # 检查分类结构是否变化（通过对比顶级分类数量）
            expected_top_count = len(DEFAULT_CATEGORIES)
            top_count_result = await session.execute(
                select(func.count()).select_from(EducationCategory).where(EducationCategory.parent_id.is_(None))
            )
            actual_top_count = top_count_result.scalar() or 0

            if actual_top_count == expected_top_count:
                print("Default data already exists, skipping...")
                await engine.dispose()
                return
            else:
                print(f"Category structure changed (expected {expected_top_count} top categories, found {actual_top_count}), recreating...")
                force_recreate = True

        if force_recreate and existing_count > 0:
            # 删除现有分类（文章保留，但会失去分类关联）
            print("Removing old categories...")
            await session.execute(text("DELETE FROM education_categories"))
            await session.execute(text("DELETE FROM education_tags"))
            await session.commit()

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
