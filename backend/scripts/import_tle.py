"""TLE 数据导入脚本"""
import asyncio
import sys
sys.path.insert(0, '/app')

from sqlalchemy import text
from app.database import AsyncSessionLocal
from app.services.tle_fetcher import TLEFetcher


async def import_satellites(clear_existing: bool = False):
    """导入卫星数据"""
    fetcher = TLEFetcher()

    # 要导入的类别（按优先级排序）
    categories = [
        "stations",    # 空间站
        "gps-ops",     # GPS
        "glo-ops",     # GLONASS
        "galileo",     # Galileo
        "beidou",      # 北斗
        "starlink",    # Starlink
        "oneweb",      # OneWeb
        "iridium-NEXT", # Iridium
        "planet",      # Planet Labs
        "spire",       # Spire
        "geo",         # 地球同步轨道
        "weather",     # 气象卫星
        "science",     # 科学卫星
        "active",      # 其他活跃卫星
    ]

    if clear_existing:
        print("清空现有数据...")
        async with AsyncSessionLocal() as db:
            await db.execute(text("TRUNCATE TABLE satellites CASCADE"))
            await db.commit()
        print("数据已清空")

    print(f"\n开始导入卫星数据，类别: {len(categories)} 个")

    all_satellites = []
    seen_norad_ids = set()

    for category in categories:
        print(f"正在获取 {category}...")
        try:
            satellites = await fetcher.fetch_category(category, format="tle")
            new_count = 0
            for sat in satellites:
                if sat["norad_id"] not in seen_norad_ids:
                    seen_norad_ids.add(sat["norad_id"])
                    all_satellites.append(sat)
                    new_count += 1
            print(f"  {category}: 获取 {len(satellites)} 颗，新增 {new_count} 颗")
        except Exception as e:
            print(f"  {category}: 获取失败 - {e}")

        # 请求间隔，避免被限流
        await asyncio.sleep(1)

    print(f"\n总计获取 {len(all_satellites)} 颗不重复的卫星")
    print("正在写入数据库...")

    async with AsyncSessionLocal() as db:
        stats = await fetcher.update_database(db, all_satellites)

    print(f"\n导入完成！")
    print(f"  新增: {stats['added']} 颗")
    print(f"  更新: {stats['updated']} 颗")
    print(f"  跳过: {stats['skipped']} 颗")

    # 更新星座统计
    print("\n更新星座统计...")
    async with AsyncSessionLocal() as db:
        await db.execute(text("""
            UPDATE constellations c
            SET satellite_count = (
                SELECT COUNT(*) FROM satellites s
                WHERE s.constellation = c.id
            )
        """))
        await db.commit()
    print("星座统计已更新")


if __name__ == "__main__":
    clear = "--clear" in sys.argv or "-c" in sys.argv
    asyncio.run(import_satellites(clear_existing=clear))
