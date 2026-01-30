"""填充科普文章内容"""
import asyncio
from datetime import datetime
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from .config import get_settings
from .models import EducationCategory, EducationArticle, EducationTag, EducationReference

settings = get_settings()

database_url = settings.DATABASE_URL
if database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)


# 科普文章内容 - 配合新分类结构
ARTICLES = [
    # ===== 卫星基础 =====
    {
        "category_slug": "satellite-definition",
        "title": "什么是人造卫星？",
        "slug": "what-is-satellite",
        "difficulty": "beginner",
        "cover_image": "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=800",
        "summary": "人造卫星是人类发射到太空、围绕地球或其他天体运行的航天器。本文介绍卫星的基本概念和分类方法。",
        "content": """
# 什么是人造卫星？

人造卫星（Artificial Satellite）是由人类制造并发射到太空，能够围绕地球或其他天体运行的航天器。自1957年苏联发射第一颗人造卫星"斯普特尼克1号"以来，人类已经向太空发射了超过12,000颗卫星。

## 卫星与自然卫星的区别

- **自然卫星**：如月球，是天然形成的天体
- **人造卫星**：由人类制造和发射，有特定的任务目标

## 卫星的基本分类

### 按用途分类

| 类型 | 功能 | 典型代表 |
|-----|------|---------|
| 通信卫星 | 转发通信信号 | Starlink、中星系列 |
| 导航卫星 | 提供定位服务 | GPS、北斗 |
| 遥感卫星 | 地球观测成像 | Landsat、高分系列 |
| 气象卫星 | 天气监测预报 | 风云系列、GOES |
| 科学卫星 | 科学实验研究 | 哈勃望远镜、JWST |

### 按轨道分类

- **低地球轨道（LEO）**：200-2000 km，地球观测、空间站
- **中地球轨道（MEO）**：2000-35786 km，导航卫星
- **地球同步轨道（GEO）**：~35786 km，通信广播
- **高椭圆轨道（HEO）**：高远地点椭圆轨道

## 卫星的重要性

人造卫星已成为现代社会基础设施的重要组成部分：

1. **通信**：支撑全球电视、电话、互联网
2. **导航**：GPS导航已融入日常生活
3. **气象**：天气预报准确度大幅提升
4. **安全**：国防预警和情报收集
5. **科学**：探索宇宙奥秘

## 发展趋势

- 小卫星和立方星快速发展
- 大规模星座（如Starlink）兴起
- 商业航天蓬勃发展
- 星上AI技术应用
""",
        "tags": ["入门知识", "卫星应用"],
        "references": [
            {
                "title": "Satellite - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Satellite",
            },
        ],
    },
    {
        "category_slug": "satellite-structure",
        "title": "卫星的组成与结构",
        "slug": "satellite-structure-intro",
        "difficulty": "beginner",
        "cover_image": "https://images.unsplash.com/photo-1614728894747-a83421e2b9c9?w=800",
        "summary": "一颗完整的卫星由卫星平台和有效载荷两大部分组成，本文介绍卫星各个子系统的功能。",
        "content": """
# 卫星的组成与结构

一颗完整的人造卫星通常由两大部分组成：**卫星平台**（Bus）和**有效载荷**（Payload）。

## 卫星平台

卫星平台是支持有效载荷工作的各种系统的总称，包括：

### 1. 结构子系统
- 承载所有设备和载荷
- 承受发射时的冲击和振动
- 材料通常使用铝合金、复合材料

### 2. 电源子系统
- **太阳能电池阵**：将太阳能转化为电能
- **蓄电池**：在阴影区供电
- **电源控制单元**：稳压、配电

### 3. 姿态与轨道控制子系统
- **姿态敏感器**：星敏感器、太阳敏感器、地球敏感器
- **执行机构**：反作用轮、磁力矩器、推力器
- **轨道控制**：轨道保持、机动变轨

### 4. 推进子系统
- 化学推进（单组元/双组元）
- 电推进（离子推进、霍尔推进）
- 冷气推进

### 5. 热控子系统
- 被动热控：热控涂层、多层隔热材料
- 主动热控：加热器、热管、百叶窗

### 6. 测控与数据管理子系统
- 遥测遥控
- 星载计算机
- 数据存储与传输

## 有效载荷

有效载荷是完成卫星特定任务的设备：

| 卫星类型 | 典型载荷 |
|---------|---------|
| 通信卫星 | 转发器、天线 |
| 导航卫星 | 原子钟、导航信号发射机 |
| 遥感卫星 | 相机、雷达、光谱仪 |
| 气象卫星 | 扫描辐射计、探测器 |

## 立方星标准

现代小卫星常采用立方星（CubeSat）标准：
- **1U**：10×10×10 cm，约1.3 kg
- **3U**：10×10×30 cm
- **6U**：20×10×30 cm
""",
        "tags": ["入门知识", "技术原理"],
        "references": [
            {
                "title": "Spacecraft Bus - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Spacecraft_bus",
            },
        ],
    },
    # ===== 卫星应用 =====
    {
        "category_slug": "communication-satellites",
        "title": "通信卫星：连接世界的太空桥梁",
        "slug": "communication-satellites-intro",
        "difficulty": "beginner",
        "cover_image": "https://images.unsplash.com/photo-1516849677043-ef67c9557e16?w=800",
        "summary": "通信卫星是人类最早也是应用最广泛的卫星类型之一，它们在太空中架起了连接全球的信息桥梁。",
        "content": """
# 什么是通信卫星？

通信卫星（Communications Satellite）是一种用于电信传输的人造卫星，它接收来自地球的无线电信号，经过放大后转发到地球上的其他位置。

## 发展历史

- **1962年**：Telstar 1 实现首次跨大西洋电视传输
- **1965年**：Early Bird 成为首颗商用地球同步轨道通信卫星
- **2010年代**：低轨道大规模星座开始部署

## 主要应用

### 1. 电视广播
卫星电视覆盖面积大，可向数百万家庭传送节目。

### 2. 电话和数据通信
海事卫星（Inmarsat）和铱星（Iridium）为偏远地区提供通信服务。

### 3. 互联网接入
Starlink 和 OneWeb 等新一代星座提供全球宽带接入。

## 轨道选择

| 轨道 | 高度 | 延迟 | 代表系统 |
|-----|------|------|---------|
| GEO | 35,786 km | ~600ms | Intelsat |
| MEO | 2,000-35,786 km | 100-200ms | O3b |
| LEO | 200-2,000 km | 20-40ms | Starlink |

## 关键技术

1. **转发器（Transponder）**：信号接收、放大、转发
2. **高增益天线**：定向波束覆盖
3. **频段分配**：C、Ku、Ka、V 频段
4. **星间链路**：激光通信实现卫星间数据传输

## 未来趋势

- 高通量卫星（HTS）大幅提升容量
- 低轨星座与地面网络融合
- 软件定义卫星提供灵活服务
""",
        "tags": ["入门知识", "卫星应用"],
        "references": [
            {
                "title": "Communications satellite - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Communications_satellite",
            },
            {
                "title": "Starlink",
                "ref_type": "website",
                "url": "https://www.starlink.com/",
            },
        ],
    },
    {
        "category_slug": "navigation-satellites",
        "title": "导航卫星：精确定位的太空灯塔",
        "slug": "navigation-satellites-intro",
        "difficulty": "beginner",
        "cover_image": "https://images.unsplash.com/photo-1569336415962-a4bd9f69cd83?w=800",
        "summary": "导航卫星系统让我们能够在地球上任何地方获得精确的位置信息，从智能手机到飞机都依赖这项技术。",
        "content": """
# 全球导航卫星系统（GNSS）

全球导航卫星系统是能够提供全球覆盖的卫星导航系统的统称。

## 四大全球导航系统

### 1. GPS（美国）
- 卫星数量：31颗在轨
- 轨道高度：约20,200 km
- 民用精度：3-5米

### 2. GLONASS（俄罗斯）
- 卫星数量：24颗
- 轨道高度：约19,100 km
- 特点：高纬度性能好

### 3. 北斗（中国）
- 卫星数量：35颗（BDS-3）
- 轨道：GEO + IGSO + MEO 混合
- 特点：短报文通信功能

### 4. Galileo（欧盟）
- 卫星数量：设计30颗
- 轨道高度：约23,222 km
- 特点：纯民用，精度最高

## 工作原理

导航定位基于 **三边测量** 原理：

1. 卫星广播含时间和位置的信号
2. 接收器测量信号传播时间
3. 计算到每颗卫星的距离
4. 至少4颗卫星确定三维位置和时间

## 误差来源

| 误差类型 | 量级 | 原因 |
|---------|------|------|
| 电离层延迟 | 2-10m | 信号速度变化 |
| 对流层延迟 | 2-3m | 大气折射 |
| 多路径效应 | 1-5m | 信号反射 |
| 卫星钟差 | 1-2m | 原子钟漂移 |

## 应用领域

1. 交通导航：车载、船舶、航空
2. 测量测绘：高精度测量
3. 精准农业：自动驾驶农机
4. 授时服务：通信、金融系统同步
""",
        "tags": ["入门知识", "卫星应用", "技术原理"],
        "references": [
            {
                "title": "GPS.gov",
                "ref_type": "website",
                "url": "https://www.gps.gov/",
            },
            {
                "title": "北斗卫星导航系统",
                "ref_type": "website",
                "url": "http://www.beidou.gov.cn/",
            },
        ],
    },
    {
        "category_slug": "weather-satellites",
        "title": "气象卫星：从太空俯瞰天气",
        "slug": "weather-satellites-intro",
        "difficulty": "beginner",
        "cover_image": "https://images.unsplash.com/photo-1534088568595-a066f410bcda?w=800",
        "summary": "气象卫星让我们能够从太空监测地球的天气变化，是现代天气预报不可或缺的工具。",
        "content": """
# 气象卫星简介

气象卫星是专门用于观测地球大气层和表面的人造卫星，为天气预报、气候研究提供关键数据。

## 两种主要类型

### 极地轨道气象卫星
- 轨道：太阳同步轨道，高度约850 km
- 覆盖：每天绕地球约14圈，逐条扫描全球
- 分辨率：较高（可达250米）
- 代表：NOAA系列、风云-3

### 地球静止轨道气象卫星
- 轨道：地球同步轨道，高度35,786 km
- 覆盖：固定监测某一区域
- 时间分辨率：每10-15分钟成像
- 代表：GOES、风云-4、向日葵

## 主要观测载荷

### 1. 可见光成像仪
观测云层分布，只能在白天工作。

### 2. 红外成像仪
测量云顶温度，昼夜工作。

### 3. 微波探测器
穿透云层观测，测量温湿度廓线。

### 4. 闪电探测仪
实时监测雷暴活动。

## 数据产品

| 产品 | 用途 |
|-----|------|
| 云图 | 直观显示天气系统 |
| 海面温度 | 厄尔尼诺监测 |
| 大气廓线 | 数值预报初始场 |
| 降水估计 | 洪涝预警 |

## 中国风云系列

中国已建立完善的气象卫星体系：
- **风云-1/3**：极轨系列
- **风云-2/4**：静止轨道系列
- **风云-4A**：500米分辨率，15分钟全圆盘成像

风云卫星数据已向全球开放，纳入世界气象组织全球观测系统。
""",
        "tags": ["入门知识", "卫星应用"],
        "references": [
            {
                "title": "国家卫星气象中心",
                "ref_type": "website",
                "url": "http://www.nsmc.org.cn/",
            },
        ],
    },
    # ===== 轨道力学 =====
    {
        "category_slug": "orbit-types",
        "title": "卫星轨道类型详解",
        "slug": "orbit-types-overview",
        "difficulty": "beginner",
        "cover_image": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800",
        "summary": "不同的卫星任务需要不同的轨道。本文介绍常见的卫星轨道类型及其特点。",
        "content": """
# 卫星轨道类型

卫星轨道的选择取决于任务需求。不同轨道有不同的特点和应用场景。

## 按高度分类

### 低地球轨道（LEO）
- **高度**：200-2000 km
- **周期**：约90分钟
- **特点**：延迟低，分辨率高，需要大量卫星覆盖
- **应用**：国际空间站、Starlink、遥感卫星

### 中地球轨道（MEO）
- **高度**：2000-35786 km
- **周期**：2-12小时
- **特点**：中等覆盖范围和延迟
- **应用**：导航卫星（GPS在20,200km）

### 地球同步轨道（GEO）
- **高度**：35,786 km（精确值）
- **周期**：23小时56分4秒（恒星日）
- **特点**：相对地面静止，3颗覆盖全球
- **应用**：通信广播、气象观测

### 高椭圆轨道（HEO）
- **特点**：远地点很高，近地点较低
- **应用**：覆盖高纬度地区（如莫尔尼亚轨道）

## 按倾角分类

### 赤道轨道
- 轨道倾角接近0°
- 始终在赤道上空

### 极地轨道
- 轨道倾角接近90°
- 经过南北极，可观测全球

### 太阳同步轨道（SSO）
- 特殊极轨道，倾角约98°
- 轨道平面与太阳保持固定角度
- 每次过境同一地点光照条件相似
- 遥感卫星首选轨道

## 轨道示意图

```
             GEO (35,786 km)
                 ○
              /     \\
           /           \\
        MEO (2,000-35,786 km)
          ○
        /   \\
      /       \\
    LEO (200-2000 km)
      ○
    ──────────────
       地球表面
```

## 轨道选择考量

| 因素 | LEO | MEO | GEO |
|-----|-----|-----|-----|
| 发射成本 | 低 | 中 | 高 |
| 信号延迟 | 低 | 中 | 高 |
| 覆盖范围 | 小 | 中 | 大 |
| 卫星寿命 | 短(大气阻力) | 长 | 长 |
""",
        "tags": ["入门知识", "轨道力学"],
        "references": [
            {
                "title": "Orbit - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Orbit",
            },
        ],
    },
    {
        "category_slug": "tle",
        "title": "两行轨道数据(TLE)解读",
        "slug": "tle-format-explained",
        "difficulty": "intermediate",
        "cover_image": "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800",
        "summary": "TLE是描述卫星轨道的标准格式，本文详细解读TLE各字段的含义和使用方法。",
        "content": """
# 两行轨道数据（TLE）

TLE（Two-Line Element）是北美防空司令部（NORAD）定义的卫星轨道数据格式，被广泛用于卫星跟踪和轨道预报。

## TLE格式示例

```
ISS (ZARYA)
1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9993
2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815385236527
```

## 第0行：卫星名称

卫星的通用名称，最长24字符。

## 第1行字段解析

| 位置 | 字段 | 示例 | 含义 |
|-----|------|------|------|
| 1 | 行号 | 1 | 固定为1 |
| 3-7 | NORAD ID | 25544 | 卫星编目号 |
| 8 | 分类 | U | U=非保密 |
| 10-17 | 国际代号 | 98067A | 发射年+编号 |
| 19-32 | 历元 | 24001.50000000 | 年+天数小数 |
| 34-43 | 平均运动一阶导数 | .00016717 | 轨道衰减率 |
| 45-52 | 平均运动二阶导数 | 00000-0 | 通常为0 |
| 54-61 | BSTAR阻力系数 | 10270-3 | 大气阻力系数 |
| 63 | 星历类型 | 0 | 通常为0 |
| 65-68 | 元素集编号 | 999 | 数据版本 |
| 69 | 校验和 | 3 | 模10校验 |

## 第2行字段解析

| 位置 | 字段 | 示例 | 含义 |
|-----|------|------|------|
| 1 | 行号 | 2 | 固定为2 |
| 3-7 | NORAD ID | 25544 | 同第1行 |
| 9-16 | 轨道倾角 | 51.6416 | 度 |
| 18-25 | 升交点赤经 | 247.4627 | 度 |
| 27-33 | 偏心率 | 0006703 | 0.0006703 |
| 35-42 | 近地点角距 | 130.5360 | 度 |
| 44-51 | 平近点角 | 325.0288 | 度 |
| 53-63 | 平均运动 | 15.49815385 | 圈/天 |
| 64-68 | 圈数 | 23652 | 累计圈数 |
| 69 | 校验和 | 7 | 模10校验 |

## SGP4轨道预报

TLE配合SGP4（简化通用摄动4）模型使用：

1. 解析TLE获取轨道六要素
2. 考虑地球非球形、大气阻力等摄动
3. 预报未来任意时刻的卫星位置

## 数据来源

- **CelesTrak**：最常用的TLE数据源
- **Space-Track**：官方数据，需注册
- **NORAD**：原始数据发布方

## 注意事项

- TLE精度有限，预报越远误差越大
- 建议使用历元时间14天内的TLE
- 某些敏感卫星TLE不公开
""",
        "tags": ["进阶内容", "轨道力学", "技术原理"],
        "references": [
            {
                "title": "CelesTrak",
                "ref_type": "website",
                "url": "https://celestrak.org/",
            },
            {
                "title": "TLE Format - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Two-line_element_set",
            },
        ],
    },
    {
        "category_slug": "orbital-elements",
        "title": "轨道六要素详解",
        "slug": "orbital-elements-explained",
        "difficulty": "intermediate",
        "cover_image": "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=800",
        "summary": "轨道六要素是完整描述卫星轨道所需的六个参数，是理解轨道力学的基础。",
        "content": """
# 轨道六要素（开普勒轨道根数）

轨道六要素是描述卫星绕地球运动所需的6个独立参数。

## 六要素一览

### 1. 半长轴 (a)
- **定义**：椭圆轨道长轴的一半
- **单位**：km
- **意义**：决定轨道大小和周期
- **关系**：周期 T ∝ a^(3/2)

### 2. 偏心率 (e)
- **定义**：椭圆的扁率
- **范围**：0 ≤ e < 1
- **e = 0**：圆轨道
- **e → 1**：非常扁的椭圆

### 3. 轨道倾角 (i)
- **定义**：轨道平面与赤道面的夹角
- **范围**：0° ≤ i ≤ 180°
- **i = 0°**：赤道轨道
- **i = 90°**：极地轨道
- **i > 90°**：逆行轨道

### 4. 升交点赤经 (Ω)
- **定义**：升交点在赤道面内相对于春分点的角度
- **升交点**：卫星由南向北穿过赤道面的点
- **单位**：度

### 5. 近地点角距 (ω)
- **定义**：从升交点到近地点的角度
- **近地点**：轨道上距地心最近的点
- **单位**：度

### 6. 真近点角 (ν) 或平近点角 (M)
- **定义**：卫星在轨道上的位置
- **真近点角**：实际位置角度
- **平近点角**：假设匀速运动的角度
- **历元**：参考时间点

## 图示说明

```
                    N（北极）
                      |
                      |    轨道平面
                      | ＿＿/
                     /| /
                    / |/
    升交点 ───────○─────────
              Ω  /|
                / | i
               /  |
    春分点方向 ←─────────
```

## 常用轨道参数

### 远地点高度 (ha)
ha = a(1+e) - Re

### 近地点高度 (hp)
hp = a(1-e) - Re

其中 Re 为地球半径（约6371 km）

## 轨道周期公式

$$T = 2\\pi\\sqrt{\\frac{a^3}{\\mu}}$$

其中 μ = GM = 398600.4 km³/s²（地球引力常数）
""",
        "tags": ["进阶内容", "轨道力学", "技术原理"],
        "references": [
            {
                "title": "Orbital elements - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Orbital_elements",
            },
        ],
    },
    # ===== 空间环境 =====
    {
        "category_slug": "van-allen-belts",
        "title": "范艾伦辐射带",
        "slug": "van-allen-belts-intro",
        "difficulty": "intermediate",
        "cover_image": "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=800",
        "summary": "范艾伦辐射带是地球磁场捕获的高能带电粒子区域，对卫星和宇航员构成严重威胁。",
        "content": """
# 范艾伦辐射带

范艾伦辐射带（Van Allen Radiation Belts）是环绕地球的两个甜甜圈状高能带电粒子区域，由地球磁场俘获太阳风粒子和宇宙射线形成。

## 发现历史

1958年，美国物理学家詹姆斯·范艾伦通过分析"探险者1号"卫星的数据发现了这一辐射带，因此以他的名字命名。

## 辐射带结构

### 内辐射带
- **高度范围**：约1,000-6,000 km
- **峰值高度**：约3,000 km
- **主要成分**：高能质子（10-100 MeV）
- **来源**：宇宙射线与大气相互作用产生的中子衰变
- **特点**：相对稳定，变化较小

### 外辐射带
- **高度范围**：约13,000-60,000 km
- **峰值高度**：约16,000-20,000 km
- **主要成分**：高能电子（0.1-10 MeV）
- **来源**：太阳风注入的电子被加速
- **特点**：随太阳活动剧烈变化

## 南大西洋异常区（SAA）

由于地球磁场不对称，内辐射带在南大西洋上空向下凸出，最低处只有约200 km高度。这对低轨道卫星造成额外的辐射威胁。

## 对航天器的影响

### 电子器件损伤
- 单粒子翻转（SEU）
- 单粒子闩锁（SEL）
- 总剂量效应（TID）

### 材料退化
- 太阳能电池效率下降
- 光学器件变暗
- 高分子材料老化

### 人员健康
- 增加航天员癌症风险
- 需要辐射防护措施

## 卫星设计考量

1. **轨道选择**：尽量避开辐射带峰值区域
2. **器件加固**：使用抗辐射器件
3. **冗余设计**：关键系统备份
4. **屏蔽防护**：金属外壳、多层材料
5. **软件容错**：错误检测和纠正

## 穿越辐射带

LEO和GEO卫星可以避开辐射带，但MEO卫星和深空探测器必须穿越。GPS卫星运行在MEO轨道，需要特别的抗辐射设计。
""",
        "tags": ["进阶内容", "空间环境"],
        "references": [
            {
                "title": "Van Allen radiation belt - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Van_Allen_radiation_belt",
            },
            {
                "title": "NASA Van Allen Probes",
                "ref_type": "website",
                "url": "https://www.nasa.gov/mission_pages/rbsp/main/index.html",
            },
        ],
    },
    {
        "category_slug": "solar-activity",
        "title": "太阳活动与空间天气",
        "slug": "solar-activity-space-weather",
        "difficulty": "intermediate",
        "cover_image": "https://images.unsplash.com/photo-1532693322450-2cb5c511067d?w=800",
        "summary": "太阳活动直接影响地球空间环境，是空间天气的主要驱动因素。",
        "content": """
# 太阳活动与空间天气

太阳是地球空间环境变化的主要驱动源。太阳活动会释放大量能量和物质，对地球磁场、大气和人造卫星产生重大影响。

## 太阳活动周期

太阳活动以约11年为周期变化：
- **活动极小期**：太阳黑子少，耀斑稀少
- **活动极大期**：黑子多，耀斑频繁

当前处于第25太阳活动周期（2019年底开始）。

## 主要太阳活动现象

### 1. 太阳黑子
- 太阳表面温度较低的区域
- 是强磁场区域的标志
- 数量反映太阳活动水平

### 2. 太阳耀斑
- 太阳大气中的剧烈爆发
- 释放X射线、紫外线等电磁辐射
- 8分钟后到达地球
- 分级：A、B、C、M、X

### 3. 日冕物质抛射（CME）
- 大量等离子体物质喷射
- 速度300-3000 km/s
- 1-4天后到达地球
- 可引发强烈地磁暴

### 4. 太阳质子事件
- 高能质子流
- 对航天器和宇航员威胁大

## 对卫星的影响

| 影响 | 原因 | 后果 |
|-----|------|------|
| 轨道衰减加速 | 大气膨胀 | LEO卫星寿命缩短 |
| 通信中断 | 电离层扰动 | 信号传播异常 |
| 导航误差增大 | 电离层延迟变化 | 定位精度下降 |
| 器件损伤 | 高能粒子轰击 | 设备故障 |
| 充放电 | 等离子体注入 | 静电放电损坏 |

## 历史性太阳风暴

### 卡林顿事件（1859）
- 最强记录的太阳风暴
- 全球电报系统瘫痪
- 极光延伸至赤道地区

### 1989年魁北克停电
- CME导致强磁暴
- 加拿大电网瘫痪9小时

### 2003年万圣节风暴
- X28级超强耀斑
- 多颗卫星受损

## 空间天气预报

- **监测卫星**：SOHO、SDO、DSCOVR
- **预警时间**：耀斑8分钟，CME1-3天
- **服务机构**：NOAA SWPC、国家空间天气监测预警中心
""",
        "tags": ["进阶内容", "空间环境"],
        "references": [
            {
                "title": "NOAA Space Weather Prediction Center",
                "ref_type": "website",
                "url": "https://www.swpc.noaa.gov/",
            },
        ],
    },
    {
        "category_slug": "space-debris",
        "title": "空间碎片问题",
        "slug": "space-debris-problem",
        "difficulty": "intermediate",
        "cover_image": "https://images.unsplash.com/photo-1454789548928-9efd52dc4031?w=800",
        "summary": "空间碎片已成为航天活动面临的严峻挑战，威胁着在轨卫星和空间站的安全。",
        "content": """
# 空间碎片问题

空间碎片（Space Debris），又称太空垃圾，是指在地球轨道上运行的无用人造物体，包括废弃卫星、火箭残骸、碰撞产生的碎片等。

## 碎片统计

截至2024年：
- **大于10cm**：约36,500个（可跟踪）
- **1-10cm**：约100万个
- **小于1cm**：超过1.3亿个

## 碎片来源

### 1. 废弃航天器
- 任务结束的卫星
- 火箭上面级

### 2. 在轨解体
- 燃料爆炸
- 电池故障

### 3. 碰撞事件
- 2009年：Cosmos-Iridium碰撞产生约2,000个碎片
- 2007年：中国反卫星试验产生约3,500个碎片

### 4. 任务相关碎片
- 分离螺栓
- 镜头盖
- 工具遗失

## 凯斯勒综合征

NASA科学家唐纳德·凯斯勒1978年提出的理论：
- 碎片密度达到临界值后
- 碰撞产生更多碎片
- 引发连锁反应
- 某些轨道可能不可用

## 碎片威胁

### 碰撞能量
相对速度可达10-15 km/s：
- **1cm碎片** ≈ 手榴弹爆炸
- **10cm碎片** ≈ 汽车以100km/h撞击

### 实际案例
- 航天飞机窗户被油漆颗粒撞出凹坑
- 国际空间站多次规避机动

## 应对措施

### 跟踪监测
- 美国空间监视网络
- 中国空间目标监测系统
- 欧洲空间态势感知

### 碰撞规避
- 预测碰撞概率
- 必要时实施规避机动

### 防护设计
- Whipple屏蔽
- 关键部件加固

### 减缓措施
- 25年离轨准则
- 钝化废弃航天器

### 主动清除
- 网捕碎片
- 机械臂捕获
- 激光推动
""",
        "tags": ["进阶内容", "空间环境"],
        "references": [
            {
                "title": "ESA Space Debris Office",
                "ref_type": "website",
                "url": "https://www.esa.int/Space_Safety/Space_Debris",
            },
        ],
    },
    # ===== 航天技术 =====
    {
        "category_slug": "propulsion-systems",
        "title": "卫星推进系统",
        "slug": "satellite-propulsion-systems",
        "difficulty": "intermediate",
        "cover_image": "https://images.unsplash.com/photo-1517976487492-5750f3195933?w=800",
        "summary": "推进系统是卫星实现轨道机动的关键，本文介绍各类推进技术的原理和特点。",
        "content": """
# 卫星推进系统

推进系统为卫星提供轨道调整、姿态控制所需的推力，是航天器的关键子系统之一。

## 化学推进

### 单组元推进
- **原理**：单一推进剂催化分解产生推力
- **推进剂**：肼（N2H4）最常用
- **比冲**：约220秒
- **优点**：系统简单、可靠
- **应用**：姿态控制、小幅轨道调整

### 双组元推进
- **原理**：燃料与氧化剂燃烧
- **推进剂**：MMH/N2O4组合
- **比冲**：约310秒
- **优点**：推力大、效率高
- **应用**：轨道转移、大幅机动

## 电推进

### 离子推进
- **原理**：电场加速离子产生推力
- **比冲**：3000-5000秒
- **推力**：毫牛顿级
- **优点**：比冲高，省燃料
- **缺点**：推力小，机动慢
- **应用**：深空探测、GEO卫星位置保持

### 霍尔推进
- **原理**：磁场约束电子，加速离子
- **比冲**：1500-3000秒
- **推力**：比离子推进大
- **应用**：Starlink卫星轨道提升

### 电弧推进
- **原理**：电弧加热推进剂
- **比冲**：500-1000秒
- **应用**：较少使用

## 推进系统对比

| 类型 | 比冲(s) | 推力 | 优点 | 缺点 |
|-----|--------|------|------|------|
| 单组元 | 220 | N级 | 简单可靠 | 效率低 |
| 双组元 | 310 | N-kN级 | 推力大 | 系统复杂 |
| 离子 | 3000+ | mN级 | 比冲高 | 推力小 |
| 霍尔 | 1500+ | mN-N级 | 平衡性好 | 需大功率 |

## 冷气推进

- **原理**：高压气体直接喷出
- **推进剂**：氮气、氦气
- **比冲**：50-75秒
- **优点**：最简单、最安全
- **应用**：立方星姿态控制

## 新型推进技术

### 绿色推进剂
- 替代有毒肼
- ADN基推进剂
- AF-M315E

### 电动喷雾推进
- 微小卫星适用
- 比冲1000-1500秒

### 太阳帆
- 利用光压
- 无需携带推进剂
""",
        "tags": ["进阶内容", "技术原理"],
        "references": [
            {
                "title": "Spacecraft propulsion - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Spacecraft_propulsion",
            },
        ],
    },
    {
        "category_slug": "onboard-computing",
        "title": "星上计算与AI技术",
        "slug": "onboard-computing-ai",
        "difficulty": "advanced",
        "cover_image": "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=800",
        "summary": "星载计算机和人工智能技术正在改变卫星的运行方式，实现更智能的自主运行。",
        "content": """
# 星上计算与AI技术

随着芯片技术进步和AI算法发展，卫星正从"遥控仪器"向"智能航天器"转变。

## 星载计算机演进

### 传统星载计算机
- **特点**：抗辐射设计、可靠性优先
- **性能**：通常落后地面10-20年
- **原因**：
  - 抗辐射认证耗时
  - 研发周期长
  - 保守设计原则

### 新一代星载计算
- **COTS器件**：商用现货元器件
- **软件容错**：通过算法实现可靠性
- **异构计算**：CPU + GPU + FPGA

## 边缘AI在卫星上的应用

### 1. 智能数据处理
- 云检测：自动识别和剔除云覆盖区域
- 目标检测：在星上识别船舶、飞机
- 变化检测：发现地表变化
- **好处**：减少下行数据量90%+

### 2. 自主任务规划
- 根据地面需求自动调整观测计划
- 应对突发事件快速响应
- 优化资源分配

### 3. 星座协同
- 卫星间通信和任务协调
- 分布式数据处理
- 协同观测

### 4. 异常检测
- 健康状态监测
- 故障预测和诊断
- 自主恢复

## 代表性AI卫星

| 卫星 | 运营方 | 特点 |
|-----|--------|------|
| PhiSat-1/2 | ESA | Intel Movidius VPU云检测 |
| Worldview Legion | Maxar | AI辅助成像 |
| OPS-SAT | ESA | 开放式AI实验平台 |
| Satellogic NewSat | Satellogic | 边缘AI处理 |

## 关键技术挑战

### 1. 抗辐射问题
- 单粒子翻转导致计算错误
- 需要ECC、TMR等防护

### 2. 功耗限制
- 卫星电力有限
- 需要高效能芯片

### 3. 模型部署
- 轻量化模型设计
- 量化和剪枝技术
- 在轨更新能力

### 4. 验证与可信
- 测试覆盖
- 可解释性
- 故障安全设计

## 未来趋势

- **算力提升**：接近地面水平
- **在轨学习**：持续学习和适应
- **多星智能**：星座级智能协同
- **自主程度**：从辅助决策到自主运行
""",
        "tags": ["高级专题", "前沿技术"],
        "references": [
            {
                "title": "ESA PhiSat",
                "ref_type": "website",
                "url": "https://www.esa.int/Applications/Observing_the_Earth/Ph-sat",
            },
        ],
    },
    # ===== 历史与前沿 =====
    {
        "category_slug": "space-milestones",
        "title": "航天史上的里程碑",
        "slug": "space-milestones-history",
        "difficulty": "beginner",
        "cover_image": "https://images.unsplash.com/photo-1457364559154-aa2644600ebb?w=800",
        "summary": "从第一颗人造卫星到国际空间站，回顾人类航天史上的重大事件。",
        "content": """
# 航天史上的里程碑

人类探索太空的历史不到70年，却取得了惊人的成就。

## 太空竞赛时代

### 1957年：第一颗人造卫星
- **斯普特尼克1号**（Sputnik 1）
- 1957年10月4日，苏联发射
- 重量83.6 kg，直径58 cm
- 在轨92天
- 标志着太空时代开始

### 1961年：首次载人航天
- **东方1号**飞船
- 尤里·加加林成为首位太空人
- 绕地球1圈，飞行108分钟

### 1962年：首颗通信卫星
- **Telstar 1**
- 首次跨大西洋电视转播
- 开创卫星通信时代

### 1969年：人类登月
- **阿波罗11号**
- 尼尔·阿姆斯特朗首次踏上月球
- "个人的一小步，人类的一大步"

## 空间站时代

### 1971年：第一座空间站
- **礼炮1号**（Salyut 1）
- 苏联发射
- 开创长期太空驻留

### 1998年：国际空间站开建
- **ISS**
- 16国合作项目
- 人类最大太空结构
- 持续有人驻留超20年

### 2021年：中国空间站
- **天和核心舱**发射
- 中国自主建造
- 常驻3名航天员

## 深空探测里程碑

### 哈勃空间望远镜（1990）
- 改变人类对宇宙的认知
- 观测到宇宙诞生早期

### 旅行者1号（1977-至今）
- 距地球最远的人造物体
- 已飞越太阳系边界

### 詹姆斯·韦布望远镜（2021）
- 最大最强的太空望远镜
- 观测宇宙第一批星系

## 中国航天里程碑

| 年份 | 事件 |
|-----|------|
| 1970 | 东方红一号，首颗卫星 |
| 2003 | 神舟五号，首次载人 |
| 2007 | 嫦娥一号，首次探月 |
| 2019 | 嫦娥四号，首次月背着陆 |
| 2020 | 北斗三号全球组网 |
| 2020 | 嫦娥五号，月球采样返回 |
| 2021 | 天问一号，首次火星着陆 |
| 2022 | 中国空间站全面建成 |

## 商业航天新时代

- **2020年**：SpaceX载人龙飞船首次载人
- **2021年**：蓝色起源、维珍银河亚轨道旅游
- **2024年**：商业登月计划推进
""",
        "tags": ["入门知识", "航天历史"],
        "references": [
            {
                "title": "Timeline of spaceflight - Wikipedia",
                "ref_type": "website",
                "url": "https://en.wikipedia.org/wiki/Timeline_of_spaceflight",
            },
        ],
    },
    {
        "category_slug": "mega-constellations",
        "title": "巨型卫星星座",
        "slug": "mega-constellations-overview",
        "difficulty": "beginner",
        "cover_image": "https://images.unsplash.com/photo-1516339901601-2e1b62dc0c45?w=800",
        "summary": "Starlink、OneWeb等巨型卫星星座正在改变全球通信格局，也带来新的挑战。",
        "content": """
# 巨型卫星星座

巨型卫星星座（Mega-constellation）是指由数百至数万颗卫星组成的大规模卫星系统，主要用于提供全球宽带互联网服务。

## 主要星座计划

### Starlink（SpaceX）
- **规模**：计划12,000颗（已申请42,000颗）
- **轨道**：550 km LEO
- **现状**：已发射超过5,000颗
- **服务**：已在60+国家运营
- **特点**：星间激光链路

### OneWeb
- **规模**：648颗
- **轨道**：1,200 km LEO
- **现状**：首批648颗已完成部署
- **服务**：政府、企业、航空

### Amazon Kuiper
- **规模**：3,236颗
- **轨道**：590-630 km LEO
- **进度**：首批原型星2023年发射

### 中国星网/G60星链
- **规模**：规划约13,000颗
- **目标**：国家级卫星互联网
- **特点**：GEO/LEO混合架构

## 技术特点

### 卫星设计
- 批量生产，成本降低
- 标准化设计
- 设计寿命5-7年
- 自主离轨能力

### 星座运营
- 自动化管控
- 软件定义载荷
- 在轨升级能力

### 用户终端
- 相控阵天线
- 自动跟踪卫星
- "Pizza盒"大小

## 影响与挑战

### 积极影响
- 弥合数字鸿沟
- 偏远地区接入
- 灾害应急通信
- 航空/航海服务

### 面临挑战

#### 1. 频谱协调
- 与地面系统干扰
- 星座间干扰

#### 2. 空间碎片
- 增加碰撞风险
- 需要主动规避

#### 3. 天文观测
- 光污染影响
- 射电干扰

#### 4. 可持续性
- 25年离轨要求
- 故障卫星处理

## 星座对比

| 参数 | Starlink | OneWeb | Kuiper |
|-----|----------|--------|--------|
| 卫星数量 | 12,000+ | 648 | 3,236 |
| 轨道高度 | 550 km | 1,200 km | 590-630 km |
| 带宽/星 | ~20 Gbps | ~5 Gbps | TBD |
| 延迟 | 20-40 ms | ~50 ms | TBD |

## 发展趋势

- 直连手机服务
- 与地面5G融合
- 更高通量能力
- 激光星间链路普及
""",
        "tags": ["入门知识", "前沿技术"],
        "references": [
            {
                "title": "Starlink",
                "ref_type": "website",
                "url": "https://www.starlink.com/",
            },
            {
                "title": "OneWeb",
                "ref_type": "website",
                "url": "https://oneweb.net/",
            },
        ],
    },
]


async def seed_articles():
    """填充科普文章"""
    engine = create_async_engine(database_url, echo=False)
    async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        # 获取所有分类
        categories = {}
        result = await session.execute(select(EducationCategory))
        for cat in result.scalars().all():
            categories[cat.slug] = cat

        if not categories:
            print("没有找到分类，请先运行 init_education.py")
            await engine.dispose()
            return

        # 获取所有标签
        tags = {}
        result = await session.execute(select(EducationTag))
        for tag in result.scalars().all():
            tags[tag.name] = tag

        # 检查是否已有文章
        count = await session.execute(select(EducationArticle))
        existing_articles = {a.slug for a in count.scalars().all()}

        created_count = 0
        for article_data in ARTICLES:
            if article_data["slug"] in existing_articles:
                print(f"文章已存在，跳过: {article_data['title']}")
                continue

            category = categories.get(article_data["category_slug"])
            if not category:
                print(f"分类不存在，跳过: {article_data['category_slug']}")
                continue

            # 创建文章
            article = EducationArticle(
                title=article_data["title"],
                slug=article_data["slug"],
                summary=article_data["summary"],
                content=article_data["content"].strip(),
                cover_image=article_data.get("cover_image"),
                category_id=category.id,
                difficulty=article_data["difficulty"],
                status="published",
                published_at=datetime.utcnow(),
                view_count=0,
            )

            # 关联标签
            for tag_name in article_data.get("tags", []):
                if tag_name in tags:
                    article.tags.append(tags[tag_name])

            session.add(article)
            await session.flush()

            # 添加参考资料
            for ref_data in article_data.get("references", []):
                ref = EducationReference(
                    article_id=article.id,
                    **ref_data
                )
                session.add(ref)

            created_count += 1
            print(f"创建文章: {article_data['title']}")

        await session.commit()
        print(f"\n完成！共创建 {created_count} 篇文章")

    await engine.dispose()


async def main():
    print("开始填充科普文章内容...\n")
    await seed_articles()


if __name__ == "__main__":
    asyncio.run(main())
