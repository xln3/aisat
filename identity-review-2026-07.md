# aisat 星载 AI 条目身份核验报告（2026-07-24）

## 背景与方法

- 对象：`satellite_ai_profiles` 表全部 42 个分组条目（合计 84 个对象），初始 `match_status` 均为 `unmatched`。
- 比对目录：`satellites` 表 16,201 行（CelesTrak 2026-07-23 快照）。该快照为**选择性子集**：全部标 active、无 decay_date，且对部分批次收录不全（如 Transporter-7 的 51 个载荷仅收录 12 个、2022-019 / 2023-007 / 2020-102 等批次整批缺失）。因此"不在表中"不等于"不在轨"。
- 证据标准：一手来源（ESA/NASA/运营商官网、官方新闻稿、联合国登记文件）优先；Gunter's Space Page、nanosats.eu、satnogs、n2yo、satcat、灰机wiki 等作为二级参考。名称相似不构成身份。
- 每条 matched/candidate 的 NORAD 行均用 SQL 在 `satellites` 表中逐一复核存在性（见 JSON 文件）。

## 裁决口径

- **matched**：单星条目，NORAD/COSPAR 有一手或高可信来源明确给出，且 `satellites` 表存在对应行（名称与批次一致）。12 条。
- **candidate**：
  - (a) 分组/集群条目——成员已全部或部分确认到 NORAD 行，但分组条目不应直接绑定单个 `satellite_id`，需先展开为单星行（附 member_norads）；
  - (b) 身份已确认但快照中无对应行（已再入或快照收录缺口）；
  - (c) 行存在但 CelesTrak 名称为占位名（如 `2024-016B`），映射依赖二级来源。30 条。
- **unmatched**：证据不足。0 条。

## 总览

- matched：12 / 42
- candidate：30 / 42（其中分组 11 条、单星 19 条）
- unmatched：0 / 42

## 逐条核验

| # | 条目 | 裁决 | NORAD / 成员 | 关键证据 |
|---|------|------|--------------|----------|
| 1 | Φsat-2 | matched | 60470 | nanosats.eu 与多方编目一致给出 NORAD 60470（2024-149C，Transporter-11，2024-08-16）；ESA/Open Cosmos 官方任务页确认 Φsat-2 为该 6U 卫星、搭载 Myriad 2 星上 AI 应用平台。 |
| 2 | CogniSAT-6 | matched | 59148 | Ubotica 官方新闻稿：CogniSAT-6 任务所用卫星名为 Hammer（Open Cosmos 研制）；nanosats.eu 给出 HAMMER NORAD 59148（2024-043BC，Transporter-10，2024-03-04）。 |
| 3 | Aries SN1 | matched | 59129 | Apex 官方：首颗 Aries 平台即 Serial Number 1（SN1）'Call to Adventure' 任务；Ubotica 官方：SPACE:AI Camera 已在 Apex 'Call to Adventure' 上完成部署调试。 |
| 4 | Kanyini | matched | 60556 | nanosats.eu/n2yo 一致：Kanyini = NORAD 60556（2024-149CS，Transporter-11，SmartSat CRC）。 |
| 5 | TROLL | matched | 62658 | nanosats.eu 与 SatNOGS 一致：TROLL（TRL Space，捷克高光谱星）= NORAD 62658（2025-009BB，Transporter-12，2025-01-14）。 |
| 6 | YAM-6 | matched | 59126 | Loft Orbital 官方：YAM-6 于 Transporter-10 发射；satcat：YAM-6 = 59126 / 2024-043AE，运营方 Loft Orbital。 |
| 7 | YAM-9 | matched | 66694 | Loft Orbital 官方博客：YAM-9 于 SpaceX Transporter-15（2025-11-28）发射；Gunter ION 清单确认 2025-276 批次含 YAM 9。 |
| 8 | Starcloud-1 | matched | 66303 | SatNOGS：STARCLOUD-1 = NORAD 66303（2025-11-02 发射）；NVIDIA 官方博客与 Starcloud 官网确认首颗 H100 在轨卫星。 |
| 9 | LizzieSat-3 | matched | 63233 | satcat/n2yo 一致：LIZZIESAT-3 (LS-3) = 63233 / 2025-052Z，运营方 Sidus Space，2025-03-15 发射。 |
| 10 | OptiSat | matched | 68418 | n2yo/SatNOGS：OPTISAT = 68418 / 2026-067C（2026-03-30，Transporter-16）；TESAT 官方新闻确认 Planetek Hellas OptiSat 于该批次发射。 |
| 11 | Pelican-1 | matched | 58296 | Planet 官方：Pelican-1 为 2023 年发射的技术验证星；Gunter 编目：Pelican 1 随 Transporter-9（2023-174，2023-11-11）发射。 |
| 12 | Dashing Through the Stars / ION | matched | 50993 | Gunter：ION-SCV 004 (Elysian Eleonora) 任务名即 'Dashing Through The Stars'，2022-002K，2022-01-13 发射；联合国登记文件 ST/SG/SER.E/1228 一致。 |
| 13 | GHOSt-4/5 | candidate | 成员:59133,59130 | 分组条目（2 星）。 |
| 14 | LizzieSat-1/2 | candidate | 成员:59132,62383 | 分组条目（2 星）。 |
| 15 | PIESAT-2 09—12 | candidate | 成员:62333,62334,62335,62336 | 分组条目（4 星）。 |
| 16 | Pelican-2—6 | candidate | 成员:62631,65315,65316,66667,66703 | 分组条目（5 星）。 |
| 17 | Kepler Tranche 1 | candidate | 成员:67374,67375,67376,67377,67378,67379,67380,67381,67382,67383 | 分组条目（10 星）。 |
| 18 | 三体计算星座首批 | candidate | 成员:63982,63983,63984,63985,63986,63987,63988,63989,63990,63991,63992,63993 | 分组条目（12 星）。 |
| 19 | 吉林一号光谱01/02 | candidate | 成员:43943,43946 | 分组条目（2 星）。 |
| 20 | OTC-P1 | candidate | 成员:63351,63352,63353,63354,63355,63356,63357,63358 | 分组条目（8 星）。 |
| 21 | GHOSt-1/2/3 | candidate | 成员:56958 | 分组条目（3 星）。 |
| 22 | AIRSAT-03/04 | candidate | 成员:66055,66056 | 分组条目（2 星）。 |
| 23 | AIX-1p/1/1+ | candidate | 成员:62630,62628,64575,64545,67483,66682 | 三个 D-Orbit ION 托管任务（非独立卫星）。 |
| 24 | Φsat-1 | candidate | 46293 | Φsat-1 是 FSSCat 任务中 3Cat-5/B（HyperScout-2 高光谱 + Myriad 2 AI 实验）上的载荷；UPC 论文给出 3Cat-5/B = 2020-061X / NORAD 46293（3Cat-5/A = 46292）。 |
| 25 | OPS-SAT | candidate | 44878 | OPS-SAT = NORAD 44878（2019-092F），2024-05-22 再入烧毁（n2yo 标注 'no longer on orbit'）。 |
| 26 | Intuition-1 | candidate | 58565 | n2yo：INTUITION-1 = 58565（2023-174CW，Transporter-9，KP Labs），'no longer on orbit'（已再入）。 |
| 27 | TechEdSat-13 | candidate | 51095 | NASA 官方：TES-13 于 2022-01-13 由 Virgin Orbit LauncherOne（2022-002）发射，搭载 Intel Loihi；JE9PEL 频率表给出 NORAD 51095 并标注已再入（r）。 |
| 28 | Wild Ride / ION托管平台 | candidate | 48912 | Gunter：ION-SCV 003 (Dauntless David) 任务名即 'Wild Ride'，2021-059AK，2021-06-30 发射；Unibap iX5-100 首飞在该平台。 |
| 29 | Optimus-1 | candidate | — | 澳大利亚航天局/SpaceNews：Space Machines Optimus-1 于 2024-03-04 Transporter-10（2024-043）入轨；BrainChip 官方称 Akida 随 Optimus-1 上天。 |
| 30 | Aethero Deimos | candidate | 60526 | satellites 表存在 DEIMOS/60526（24149BL，Transporter-11，2024-08-16）；satcat：美国、EnduroSat 制造 1.5U；Gunter Transporter-11 清单含 'Deimos'；源报告另载 Aethero 与 EnduroSat 合作（FRAME 系列）。 |
| 31 | Aethero Phobos | candidate | — | Gunter 的 Transporter-16（2026-067，2026-03-30）载荷清单含 'PHOBOS'，与条目'2026 已入轨'吻合；但 CelesTrak 快照 26067 批次中无 PHOBOS 名称行（或在 TRANSPORTER-16 OBJECT * 占位名中），无法绑定具体行。 |
| 32 | 天智一号 | candidate | 43710 | 灰机wiki/中科院软件所：天智一号 = 2018-094A / NORAD 43710（2018-11-20 长二丁发射）；spacemapper 标注'已陨落'。 |
| 33 | 海丝一号 | candidate | 47297 | 灰机wiki：海丝一号（HISEA-1）= 2020-102B / NORAD 47297（2020-12-22 长八首飞）；MDPI 论文佐证任务。 |
| 34 | 巢湖一号 | candidate | 51843 | 灰机wiki：巢湖一号 = 2022-019V / NORAD 51843（2022-02-27 长八遥二）；UCS 数据库亦记 Chaohu-1 = 2022-019V。 |
| 35 | 珞珈三号01 | candidate | 55255 | 灰机wiki：珞珈三号01星 = 2023-007H / NORAD 55255（2023-01-15 长二丁，武汉大学）；多官方新闻佐证。 |
| 36 | 地卫智能应急一号 | candidate | 57582 | 灰机wiki：地卫智能应急一号（STAR.VISION）= 2023-117C / NORAD 57582（2023-08-10 谷神星一号遥七）；星测未来官网佐证 80 TOPS AI 载荷。 |
| 37 | 泰景三号02 | candidate | 58821 | 灰机wiki：泰景三号02星 = 2024-016B / NORAD 58821（2024-01-23 力箭一号遥三）。 |
| 38 | 泰景三号04 | candidate | — | 微纳星空官方：泰景三号04 于 2025-05-21 由力箭一号遥七（2025-108）发射，同箭 6 星。 |
| 39 | 星河号 XSD-1 | candidate | — | 四川省政府/深创投：星河号（Scorpio-1，国星宇航'星时代'首星）2018-10-29 由长二丙（2018-083，与 CFOSAT 同箭）发射。 |
| 40 | 香港青年科创号 XSD-15 | candidate | — | 科技日报/文汇网：香港青年科创号（星时代-15，国星宇航×港中大）2024-09-24 由捷龙三号遥四（2024-173）发射，同箭含星时代-15/21/22 共 8 星。 |
| 41 | CUHK Sat-1 | candidate | — | 新华社：港中大一号（CUHK 首星，DeepSeek 大模型在轨）2026-02-12 由捷龙三号于阳江海域'一箭七星'发射，并与香港青年科创号组网——与条目 [17] 描述完全吻合，可确认 CUHK Sat-1 = 港中大一号。 |
| 42 | 吉林一号01A01 | candidate | 54751 | 长光卫星官方：'吉林一号'平台01A01星搭载中科院计算所'极光1000'（Aurora 1000）智能计算机——与条目硬件待核项完全对应，身份确认为平台01A01星 = 2022-167Q / NORAD 54751（2022-12-09 捷龙三号遥一发射）。 |


## 证据与理由（逐条）

### 1. Φsat-2 — matched

- NORAD：60470；COSPAR：2024-149C
- 理由：nanosats.eu 与多方编目一致给出 NORAD 60470（2024-149C，Transporter-11，2024-08-16）；ESA/Open Cosmos 官方任务页确认 Φsat-2 为该 6U 卫星、搭载 Myriad 2 星上 AI 应用平台。satellites 表存在 PHISAT 2 / 60470 / 24149C 行，名称、批次、日期全部一致。
- 来源：
  - https://www.nanosats.eu/sat/phi-sat-2.html
  - https://www.open-cosmos.com/news/phisat-2-launch

### 2. CogniSAT-6 — matched

- NORAD：59148；COSPAR：2024-043BC
- 理由：Ubotica 官方新闻稿：CogniSAT-6 任务所用卫星名为 Hammer（Open Cosmos 研制）；nanosats.eu 给出 HAMMER NORAD 59148（2024-043BC，Transporter-10，2024-03-04）。satellites 表存在 HAMMER / 59148 行。
- 来源：
  - https://ubotica.com/cognisat-6-launch-spacex-transporter-10/
  - https://www.nanosats.eu/sat/hammer

### 3. Aries SN1 — matched

- NORAD：59129；COSPAR：2024-043AH
- 理由：Apex 官方：首颗 Aries 平台即 Serial Number 1（SN1）'Call to Adventure' 任务；Ubotica 官方：SPACE:AI Camera 已在 Apex 'Call to Adventure' 上完成部署调试。CelesTrak 编目名 APEX ARIES 1 = NORAD 59129（2024-043AH，Transporter-10）。satellites 表存在该行。
- 来源：
  - https://www.businesswire.com/news/home/20240325113367/en/
  - https://ubotica.com/uboticas-spaceai-camera-fully-commissioned-on-apexs-call-to-adventure-mission/
  - https://db.satnogs.org/satellite/NYZJ-8632-3700-9779-7966/

### 4. Kanyini — matched

- NORAD：60556；COSPAR：2024-149CS
- 理由：nanosats.eu/n2yo 一致：Kanyini = NORAD 60556（2024-149CS，Transporter-11，SmartSat CRC）。satellites 表存在 KANYINI / 60556 行。
- 来源：
  - https://www.nanosats.eu/sat/sasat1.html
  - https://www.n2yo.com/satellite/?s=60556

### 5. TROLL — matched

- NORAD：62658；COSPAR：2025-009BB
- 理由：nanosats.eu 与 SatNOGS 一致：TROLL（TRL Space，捷克高光谱星）= NORAD 62658（2025-009BB，Transporter-12，2025-01-14）。satellites 表存在 TROLL / 62658 行。
- 来源：
  - https://www.nanosats.eu/sat/troll.html
  - https://db.satnogs.org/satellite/VYDU-6291-3888-2654-1098/

### 6. YAM-6 — matched

- NORAD：59126；COSPAR：2024-043AE
- 理由：Loft Orbital 官方：YAM-6 于 Transporter-10 发射；satcat：YAM-6 = 59126 / 2024-043AE，运营方 Loft Orbital。satellites 表存在该行。
- 来源：
  - https://loftorbital.com/yam-6-the-rise-of-the-virtual-mission/
  - https://www.satcat.com/sats/59126

### 7. YAM-9 — matched

- NORAD：66694；COSPAR：2025-276AE
- 理由：Loft Orbital 官方博客：YAM-9 于 SpaceX Transporter-15（2025-11-28）发射；Gunter ION 清单确认 2025-276 批次含 YAM 9。satellites 表存在 YAM-9 / 66694 / 25276AE 行。
- 来源：
  - https://loftorbital.com/yam-9-benchmarking-the-future-of-ai-enabled-space-infrastructure/
  - https://space.skyrocket.de/doc_sdat/ion-scv-2.htm

### 8. Starcloud-1 — matched

- NORAD：66303；COSPAR：2025-248L
- 理由：SatNOGS：STARCLOUD-1 = NORAD 66303（2025-11-02 发射）；NVIDIA 官方博客与 Starcloud 官网确认首颗 H100 在轨卫星。satellites 表存在 STARCLOUD-1 / 66303 / 25248L 行。
- 来源：
  - https://db.satnogs.org/satellite/MEKC-1774-6115-5644-8771/
  - https://blogs.nvidia.com/blog/starcloud/
  - https://www.starcloud.com/starcloud-1

### 9. LizzieSat-3 — matched

- NORAD：63233；COSPAR：2025-052Z
- 理由：satcat/n2yo 一致：LIZZIESAT-3 (LS-3) = 63233 / 2025-052Z，运营方 Sidus Space，2025-03-15 发射。satellites 表存在该行。
- 来源：
  - https://www.satcat.com/sats/63233
  - https://www.n2yo.com/satellite/?s=63233

### 10. OptiSat — matched

- NORAD：68418；COSPAR：2026-067C
- 理由：n2yo/SatNOGS：OPTISAT = 68418 / 2026-067C（2026-03-30，Transporter-16）；TESAT 官方新闻确认 Planetek Hellas OptiSat 于该批次发射。satellites 表存在 OPTISAT / 68418 行。
- 来源：
  - https://www.n2yo.com/satellite/?s=68418
  - https://www.tesat.de/news/blog/1038-tesat-launches-scot20-onboard-planetek-hellas-optisat
  - https://www.nanosats.eu/sat/optisat.html

### 11. Pelican-1 — matched

- NORAD：58296；COSPAR：2023-174AS
- 理由：Planet 官方：Pelican-1 为 2023 年发射的技术验证星；Gunter 编目：Pelican 1 随 Transporter-9（2023-174，2023-11-11）发射。satellites 表存在 PELICAN-1 / 58296 / 23174AS 行。注：DB catalog_year=2024 与实际发射 2023-11 不符，建议修正为 2023。
- 来源：
  - https://www.planet.com/pulse/planet-launches-high-resolution-pelican-2-satellite-36-superdoves/
  - https://space.skyrocket.de/doc_sdat/ion-scv-2.htm

### 12. Dashing Through the Stars / ION — matched

- NORAD：50993；COSPAR：2022-002K
- 理由：Gunter：ION-SCV 004 (Elysian Eleonora) 任务名即 'Dashing Through The Stars'，2022-002K，2022-01-13 发射；联合国登记文件 ST/SG/SER.E/1228 一致。satellites 表存在 ION SCV-004 / 50993 行。
- 来源：
  - https://space.skyrocket.de/doc_sdat/ion-scv-2.htm
  - https://daccess-ods.un.org/access.nsf/get?open&DS=ST/SG/SER.E/1228&Lang=S

### 13. GHOSt-4/5 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[59133, 59130]
- 理由：分组条目（2 星）。Gunter：GHOSt 4 = 2024-043AM、GHOSt 5 = 2024-043AJ（Transporter-10，2024-03-04），与 satellites 表 GHOST-4/59133、GHOST-5/59130 逐字母一致。成员已全部确认，建议展开为两条单星行后绑定。
- 来源：
  - https://space.skyrocket.de/doc_sdat/ghost-1.htm
  - https://www.eoportal.org/satellite-missions/ghost

### 14. LizzieSat-1/2 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[59132, 62383]
- 理由：分组条目（2 星）。LIZZIESAT-1 = 59132（24043AL，Transporter-10）、LIZZIESAT-2 = 62383（24247G，Bandwagon-2），satcat 运营方均为 Sidus Space。成员已全部确认，建议展开绑定。
- 来源：
  - https://www.satcat.com/sats/62383
  - https://space.skyrocket.de/doc_sdat/lizziesat-1.htm

### 15. PIESAT-2 09—12 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[62333, 62334, 62335, 62336]
- 理由：分组条目（4 星）。satellites 表存在 PIESAT-2 09/10/11/12（62333-62336，2024-241A-D，2024-12 发射），CelesTrak 名称与条目逐字一致、运营方航天宏图（PIESAT）。成员已全部确认，建议展开绑定。
- 来源：
  - https://celestrak.org/

### 16. Pelican-2—6 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[62631, 65315, 65316, 66667, 66703]
- 理由：分组条目（5 星）。satellites 表存在 PELICAN-2/62631（25009Y）、PELICAN-3/65315（25188A）、PELICAN-4/65316（25188B）、PELICAN-5/66667（25276B）、PELICAN-6/66703（25276AP），名称与 Planet 官方 Pelican 序列逐字一致；Planet 官方确认 Pelican-2 起搭载 NVIDIA Jetson。成员已全部确认，建议展开绑定。
- 来源：
  - https://www.planet.com/pulse/planet-launches-high-resolution-pelican-2-satellite-36-superdoves/
  - https://www.planet.com/constellations/pelican/

### 17. Kepler Tranche 1 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[67374, 67375, 67376, 67377, 67378, 67379, 67380, 67381, 67382, 67383]
- 理由：分组条目（10 星）。Kepler 官方：Tranche 1 = 10 颗 300kg 级光中继星，2026-01-11 由 Falcon 9 Twilight 任务（2026-004）发射；Gunter aether-3 页确认 Tranche 1 即 10 颗生产星。satellites 表恰有 AETHER-3…AETHER-12 共 10 行（67374-67383，26004M-W）。成员已全部确认，建议展开绑定；注意 AETHER-2/58299 是 2023 年探路星，不属于 Tranche 1。
- 来源：
  - https://kepler.space/2025/11/17/
  - https://www.satellitetoday.com/connectivity/2026/01/09/twilight-rideshare-mission-set-to-deploy-first-tranche-of-keplers-optical-network/
  - https://space.skyrocket.de/doc_sdat/aether-3.htm

### 18. 三体计算星座首批 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[63982, 63983, 63984, 63985, 63986, 63987, 63988, 63989, 63990, 63991, 63992, 63993]
- 理由：分组条目（12 星）。官方/新华社：2025-05-14 12:12 长二丁（遥107）在酒泉发射'太空计算星座 021 任务'12 星（星时代27-38，国星宇航/之江实验室）。CelesTrak 编目为 SCS-01 A…M 共 12 个对象（63982-63993，2025-100A-M），数量、日期、发射场全部吻合，俄航天媒体独立核对一致。satellites 表 12 行全部存在。建议展开绑定。
- 来源：
  - http://www.sc.news.cn/20250514/0cd170658f5846dda8594bd37cfa4d7e/c.html
  - https://parsec.ro/l/2025-100.html
  - https://novosti-kosmonavtiki.ru/articles/207920/

### 19. 吉林一号光谱01/02 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[43943, 43946]
- 理由：分组条目（2 星）。新华社/USGS：光谱01/02（吉林林草一号/文昌超算一号）2019-01-21 由长十一（2019-005）发射；该批次仅含 2 颗吉林一号卫星，CelesTrak 编目即 JILIN-1 09/43943（19005B）与 JILIN-1 10/43946（19005E），两行均在 satellites 表。建议展开绑定。
- 来源：
  - https://www.gov.cn/xinwen/2019-01/21/content_5359856.htm
  - https://pubs.usgs.gov/circ/1500/circ1500.pdf

### 20. OTC-P1 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[63351, 63352, 63353, 63354, 63355, 63356, 63357, 63358]
- 理由：分组条目（8 星）。Spire 官方：为 OroraTech 建造的 8 颗 LEMUR 卫星由 Rocket Lab 专属 Electron 任务（2025-03-26，COSPAR 2025-061）一次发射，该批次 8 个编目对象全部为 LEMUR-2-*。satellites 表 25061A-H（63351-63358）恰好 8 行 LEMUR-2。组级证据充分，但单星名↔OTC 编号映射未公开，建议展开绑定并保留映射不确定性注记。
- 来源：
  - https://spire.com/liftoff/8-spire-built-satellites-launch-with-ororatech-infrared-cameras-for-wildfire-detection-from-space/
  - https://www.rocketlabusa.com/updates/rocket-lab-to-launch-global-wildfire-detection-and-monitoring-mission-for-ororatech-2/

### 21. GHOSt-1/2/3 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[56958]
- 理由：分组条目（3 星）。Gunter：GHOSt-1 = 2023-054T、GHOSt-2 = 2023-054V（Transporter-7，2023-04-15），GHOSt-3 = 2023-084AC（Transporter-8）。satellites 表仅存在 GHOST-3/56958（23084AC）；GHOSt-1/2 不在快照中（该快照对 Transporter-7 批次收录不全）。成员部分确认：GHOST-3 可绑定，GHOSt-1/2 身份明确但无行可绑。
- 来源：
  - https://space.skyrocket.de/doc_sdat/ghost-1.htm
  - https://www.orbitalsidekick.com/news-blog/osk-debuts-initial-hyperspectral-insights-from-ghost

### 22. AIRSAT-03/04 — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[66055, 66056]
- 理由：分组条目（2 星）。中科卫星官网/空天院：AIRSAT-03（TerraX-1）与 AIRSAT-04（北部湾1号）2025-10-19 由力箭一号遥八（2025-234）发射；灰机wiki：中科卫星03星 = 2025-234C / NORAD 66055，04 星按批次关联为 66056（2025-234D）。satellites 表 66055/66056 存在但名称为 '2025-234C/D'（编目占位名）。映射依据为二级来源，建议展开绑定并标注证据等级。
- 来源：
  - https://space.skyrocket.de/doc_sdat/airsat-03.htm
  - https://www.airsat.com.cn/
  - https://aircas.ac.cn/dtxw/kydt/202512/t20251214_8027173.html

### 23. AIX-1p/1/1+ — candidate

- NORAD：None；COSPAR：None
- 成员 NORAD：[62630, 62628, 64575, 64545, 67483, 66682]
- 理由：三个 D-Orbit ION 托管任务（非独立卫星）。Planetek 官方：AIX-1p 于 2025-01-14（Transporter-12）、AIX-1 于 2025-06-23（Transporter-14）、AIX-1+ 于 2025-11-28（Transporter-15）发射，均为 ION SCV 托管载荷。satellites 表候选宿主行：SCV-014/62630 或 SCV-016/62628（25009）、SCV-018/64575 或 SCV-020/64545（25135）、SCV-021/67483 或 SCV-022/66682（25276）。缺'哪个 AIX 在哪台 SCV 上'的一手映射，暂不绑定。
- 来源：
  - http://www.planetek.it/en/news_events/news_archive/2025/01/planetek_italia_launches_caution_edge_ahead_a_cornerstone_of_eo_digital_transformation
  - http://www.planetek.it/progetti/aix_smart_in_orbit_data_processing
  - https://www.spacedaily.com/reports/AI_eXpress_1_Plus_completes_first_generation_in_orbit_AI_satellite_trio_999.html

### 24. Φsat-1 — candidate

- NORAD：46293；COSPAR：2020-061X
- 理由：Φsat-1 是 FSSCat 任务中 3Cat-5/B（HyperScout-2 高光谱 + Myriad 2 AI 实验）上的载荷；UPC 论文给出 3Cat-5/B = 2020-061X / NORAD 46293（3Cat-5/A = 46292）。双星按 TLE 源仍在轨，但均不在 satellites 快照中（快照对 cubesat 收录不全）。身份明确、无行可绑。
- 来源：
  - https://www.eoportal.org/satellite-missions/phisat-1
  - https://upcommons.upc.edu/bitstream/handle/2117/385353/FSSCat_The_Federated_Satellite_Systems_3Cat_Mission_Demonstrating_the_capabilities_of_CubeSats_to_monitor_essential_climate_variables_of_the_water_cycle_Instruments_and_Missions.pdf?sequence=1
  - https://www.n2yo.com/satellite/?s=46292

### 25. OPS-SAT — candidate

- NORAD：44878；COSPAR：2019-092F
- 理由：OPS-SAT = NORAD 44878（2019-092F），2024-05-22 再入烧毁（n2yo 标注 'no longer on orbit'）。身份一手确认，但因已再入不在 active 快照中，无行可绑。
- 来源：
  - https://www.nanosats.eu/sat/ops-sat.html
  - https://www.n2yo.com/satellite/?s=44878

### 26. Intuition-1 — candidate

- NORAD：58565；COSPAR：2023-174CW
- 理由：n2yo：INTUITION-1 = 58565（2023-174CW，Transporter-9，KP Labs），'no longer on orbit'（已再入）。身份确认，无行可绑。
- 来源：
  - https://www.n2yo.com/satellite/?s=58565
  - https://www.kplabs.space/projects-and-missions/phi-sat-2

### 27. TechEdSat-13 — candidate

- NORAD：51095；COSPAR：2022-002E
- 理由：NASA 官方：TES-13 于 2022-01-13 由 Virgin Orbit LauncherOne（2022-002）发射，搭载 Intel Loihi；JE9PEL 频率表给出 NORAD 51095 并标注已再入（r）。3U cubesat 低轨短命，active 快照中无行。
- 来源：
  - https://www.nasa.gov/ames/techedsat
  - https://www.ne.jp/asahi/hamradio/je9pel/satslist.htm

### 28. Wild Ride / ION托管平台 — candidate

- NORAD：48912；COSPAR：2021-059AK
- 理由：Gunter：ION-SCV 003 (Dauntless David) 任务名即 'Wild Ride'，2021-059AK，2021-06-30 发射；Unibap iX5-100 首飞在该平台。n2yo：ION SCV-003 = NORAD 48912，2024-12-09 再入。身份确认，已再入无行可绑。
- 来源：
  - https://www.n2yo.com/satellite/?s=48912
  - https://dorbit.space/wild-ride-june-2021/
  - https://space.skyrocket.de/doc_sdat/ion-scv-2.htm

### 29. Optimus-1 — candidate

- NORAD：None；COSPAR：2024-043
- 理由：澳大利亚航天局/SpaceNews：Space Machines Optimus-1 于 2024-03-04 Transporter-10（2024-043）入轨；BrainChip 官方称 Akida 随 Optimus-1 上天。但公开编目中未查到 OPTIMUS 名称行（satellites 表 24043 批次无对应名），具体 NORAD 未能确证，不绑定。
- 来源：
  - https://www.space.gov.au/news-and-media/australias-largest-private-satellite-reaches-orbit
  - https://space.skyrocket.de/doc_sdat/optimus-otv.htm

### 30. Aethero Deimos — candidate

- NORAD：60526；COSPAR：2024-149BL
- 理由：satellites 表存在 DEIMOS/60526（24149BL，Transporter-11，2024-08-16）；satcat：美国、EnduroSat 制造 1.5U；Gunter Transporter-11 清单含 'Deimos'；源报告另载 Aethero 与 EnduroSat 合作（FRAME 系列）。名称、批次、制造商多重吻合，但未检索到 Aethero 一手来源给出 NORAD，降级为 candidate+。
- 来源：
  - https://www.satcat.com/sats/60526
  - https://space.skyrocket.de/doc_sdat/ion-scv-2.htm

### 31. Aethero Phobos — candidate

- NORAD：None；COSPAR：2026-067
- 理由：Gunter 的 Transporter-16（2026-067，2026-03-30）载荷清单含 'PHOBOS'，与条目'2026 已入轨'吻合；但 CelesTrak 快照 26067 批次中无 PHOBOS 名称行（或在 TRANSPORTER-16 OBJECT * 占位名中），无法绑定具体行。
- 来源：
  - https://space.skyrocket.de/doc_sdat/ion-scv-2.htm

### 32. 天智一号 — candidate

- NORAD：43710；COSPAR：2018-094A
- 理由：灰机wiki/中科院软件所：天智一号 = 2018-094A / NORAD 43710（2018-11-20 长二丁发射）；spacemapper 标注'已陨落'。身份确认，已再入无行可绑。
- 来源：
  - https://sat.huijiwiki.com/wiki/%E5%A4%A9%E6%99%BA%E4%B8%80%E5%8F%B7
  - https://spacemapper.cn/show/constellation/tianzhi
  - http://www.is.cas.cn/xwdt2016/rdxw2016/202305/W020230523529147601343.pdf

### 33. 海丝一号 — candidate

- NORAD：47297；COSPAR：2020-102B
- 理由：灰机wiki：海丝一号（HISEA-1）= 2020-102B / NORAD 47297（2020-12-22 长八首飞）；MDPI 论文佐证任务。satellites 表无任何 2020-102 批次行，无行可绑。
- 来源：
  - https://sat.huijiwiki.com/wiki/%E6%B5%B7%E4%B8%9D%E4%B8%80%E5%8F%B7
  - https://www.mdpi.com/2072-4292/13/11/2076

### 34. 巢湖一号 — candidate

- NORAD：51843；COSPAR：2022-019V
- 理由：灰机wiki：巢湖一号 = 2022-019V / NORAD 51843（2022-02-27 长八遥二）；UCS 数据库亦记 Chaohu-1 = 2022-019V。satellites 表缺失整个 2022-019 批次，无行可绑。
- 来源：
  - https://sat.huijiwiki.com/wiki/%E5%B7%A2%E6%B9%96%E4%B8%80%E5%8F%B7
  - https://cn.spacety.com/news/detail/39

### 35. 珞珈三号01 — candidate

- NORAD：55255；COSPAR：2023-007H
- 理由：灰机wiki：珞珈三号01星 = 2023-007H / NORAD 55255（2023-01-15 长二丁，武汉大学）；多官方新闻佐证。satellites 表无任何 2023-007 批次行，无行可绑。
- 来源：
  - https://sat.huijiwiki.com/wiki/%E7%8F%9E%E7%8F%88%E4%B8%89%E5%8F%B701%E6%98%9F
  - http://www.jyb.cn/rmtzcg/xwy/wzxw/202301/t20230116_2110993627.html

### 36. 地卫智能应急一号 — candidate

- NORAD：57582；COSPAR：2023-117C
- 理由：灰机wiki：地卫智能应急一号（STAR.VISION）= 2023-117C / NORAD 57582（2023-08-10 谷神星一号遥七）；星测未来官网佐证 80 TOPS AI 载荷。satellites 表存在 57582 行但名称为占位名 '2023-117C'。可按 NORAD 绑定，建议同时修正该行星名。
- 来源：
  - https://sat.huijiwiki.com/wiki/%E5%9C%B0%E5%8D%AB%E6%99%BA%E8%83%BD%E5%BA%94%E6%80%A5%E4%B8%80%E5%8F%B7%E5%8D%AB%E6%98%9F
  - http://www.stardetect.cn/h-nd-162.html

### 37. 泰景三号02 — candidate

- NORAD：58821；COSPAR：2024-016B
- 理由：灰机wiki：泰景三号02星 = 2024-016B / NORAD 58821（2024-01-23 力箭一号遥三）。satellites 表存在 58821 行但名称为占位名 '2024-016B'（n2yo 亦显示 OBJECT B）。映射依据为二级来源（wiki），建议绑定并标注。
- 来源：
  - https://sat.huijiwiki.com/wiki/%E6%B3%B0%E6%99%AF%E4%B8%89%E5%8F%B702%E6%98%9F
  - https://baike.baidu.com/item/%E6%B3%B0%E6%99%AF%E4%B8%89%E5%8F%B702%E6%98%9F/63993092

### 38. 泰景三号04 — candidate

- NORAD：None；COSPAR：2025-108
- 理由：微纳星空官方：泰景三号04 于 2025-05-21 由力箭一号遥七（2025-108）发射，同箭 6 星。satellites 表有 2025-108A-F（64087-64092）6 行占位名对象，但无公开来源给出泰景三号04 ↔ 具体字母的映射，不绑定。
- 来源：
  - https://sat.huijiwiki.com/wiki/%E6%B3%B0%E6%99%AF%E4%B8%89%E5%8F%B704%E6%98%9F
  - https://www.minospace.cn/news_detail.html?id=146

### 39. 星河号 XSD-1 — candidate

- NORAD：None；COSPAR：2018-083
- 理由：四川省政府/深创投：星河号（Scorpio-1，国星宇航'星时代'首星）2018-10-29 由长二丙（2018-083，与 CFOSAT 同箭）发射。未检索到可靠 NORAD 映射；6U cubesat 至今近 8 年，很可能已再入。不绑定。
- 来源：
  - https://www.szvc.com.cn/article/813
  - https://www.sc.gov.cn/10462/10464/10797/2018/10/30/10461758.shtml

### 40. 香港青年科创号 XSD-15 — candidate

- NORAD：None；COSPAR：2024-173
- 理由：科技日报/文汇网：香港青年科创号（星时代-15，国星宇航×港中大）2024-09-24 由捷龙三号遥四（2024-173）发射，同箭含星时代-15/21/22 共 8 星。satellites 表该批次仅 XINGSHIDAI 21 (SCA-2)/61232 有实名，其余为 2024-173A/C/D/E 占位名，无公开逐星映射，不绑定。
- 来源：
  - https://www.stdaily.com/web/gdxw/2024-09/24/content_234248.html
  - https://www.wenweipo.com/epaper/view/newsDetail/1838649388692541440.html

### 41. CUHK Sat-1 — candidate

- NORAD：None；COSPAR：2026-027
- 理由：新华社：港中大一号（CUHK 首星，DeepSeek 大模型在轨）2026-02-12 由捷龙三号于阳江海域'一箭七星'发射，并与香港青年科创号组网——与条目 [17] 描述完全吻合，可确认 CUHK Sat-1 = 港中大一号。satellites 表 2026-027A-G（67746-67752）恰为 7 个占位名对象，高度疑似该批次，但无逐星映射，不绑定。
- 来源：
  - http://www.ce.cn/xwzx/gnsz/gdxw/202602/t20260212_2771940.shtml
  - https://www.stdaily.com/web/gdxw/2026-02/12/content_473671.html

### 42. 吉林一号01A01 — candidate

- NORAD：54751；COSPAR：2022-167Q
- 理由：长光卫星官方：'吉林一号'平台01A01星搭载中科院计算所'极光1000'（Aurora 1000）智能计算机——与条目硬件待核项完全对应，身份确认为平台01A01星 = 2022-167Q / NORAD 54751（2022-12-09 捷龙三号遥一发射）。satellites 表无 54751 行（快照缺失）。另：DB catalog_year=2023 与实际发射 2022-12 不符，建议修正。
- 来源：
  - https://www.jl1.cn/about_view.aspx?id=3318
  - https://sat.huijiwiki.com/wiki/%E2%80%9C%E5%90%89%E6%9E%97%E4%B8%80%E5%8F%B7%E2%80%9D%E5%B9%B3%E5%8F%B001A01%E6%98%9F

## 数据库更新建议（不在本次执行）

1. **matched（12 条）**：按下述模板逐条更新，建议由人工复核 JSON 后执行：
   ```sql
   UPDATE satellite_ai_profiles
   SET satellite_id = (SELECT id FROM satellites WHERE norad_id = <NORAD>),
       match_status = 'matched',
       match_method = 'manual_review_2026-07',
       match_confidence = 0.95,
       last_verified_at = now()
   WHERE catalog_name = '<条目名>';
   ```
2. **分组条目（candidate-a，11 条）**：先按 `member_norads` 展开为单星行（每个成员一行 `satellite_ai_profiles`，继承 hardware/compute_claim 或按单星口径修订），再逐行绑定 `satellite_id`；原分组行可保留为 `object_scope='group'` 的聚合视图或标记 superseded。GHOSt-1/2/3 只能展开 GHOST-3，GHOSt-1/2 需等快照补录或换全量目录。
3. **占位名行（地卫智能应急一号 57582、泰景三号02 58821、AIRSAT-03/04 66055/66056、SCS-01 系列之外的中国占位名对象）**：绑定依据为二级来源（灰机wiki 等），建议 `match_method='manual_review_secondary'`、`match_confidence ≤ 0.8`，并在 notes 记录来源；待 CelesTrak 补名后复核。同时建议修正 `satellites.name`（如 57582 → 地卫智能应急一号/DIWEI-1）。
4. **已再入条目（OPS-SAT 44878、Intuition-1 58565、TechEdSat-13 51095、Wild Ride/ION SCV-003 48912、天智一号 43710）**：身份已确认但无 active 行。保持 `unmatched`，在 notes 写入已确认 NORAD + 再入日期；若后续引入历史/全量目录（含 decayed）再绑定。
5. **快照缺失但很可能在轨（Φsat-1/3Cat-5B 46293、海丝一号 47297、巢湖一号 51843、珞珈三号01 55255、吉林一号平台01A01 54751）**：NORAD 已确认，等 `satellites` 表下次全量刷新后按 NORAD 绑定。当前 satellites 快照对 cubesat 与部分中国批次收录不全，建议查明刷新来源（`satellite_catalog_refreshes`）。
6. **条目元数据勘误**：Pelican-1 `catalog_year` 2024→2023（实际 2023-11-11 发射）；吉林一号01A01 2023→2022（2022-12-09 发射）；CUHK Sat-1 建议 catalog_name 补充别名"港中大一号"。
7. **绝对不要做的事**：不要按名称模糊匹配绑定占位名对象（如 2025-108A-F、2024-173A/C/D/E、2026-027A-G）；不要把 Aethero Deimos(60526) 在一手来源补齐前升为 matched；不要把 ION SCV-014/016 等宿主平台直接绑给 AIX 三个任务中的某一个。

## 附：matched 清单（12）

| 条目 | NORAD | COSPAR | satellites 表行名 |
|------|-------|--------|-------------------|
| Φsat-2 | 60470 | 2024-149C | PHISAT 2 |
| CogniSAT-6 | 59148 | 2024-043BC | HAMMER |
| Aries SN1 | 59129 | 2024-043AH | APEX ARIES 1 |
| Kanyini | 60556 | 2024-149CS | KANYINI |
| TROLL | 62658 | 2025-009BB | TROLL |
| YAM-6 | 59126 | 2024-043AE | YAM-6 |
| YAM-9 | 66694 | 2025-276AE | YAM-9 |
| Starcloud-1 | 66303 | 2025-248L | STARCLOUD-1 |
| LizzieSat-3 | 63233 | 2025-052Z | LIZZIESAT-3 (LS-3) |
| OptiSat | 68418 | 2026-067C | OPTISAT |
| Pelican-1 | 58296 | 2023-174AS | PELICAN-1 |
| Dashing Through the Stars / ION | 50993 | 2022-002K | ION SCV-004 |

---

## 2026-07-25 落库记录

依据本报告裁决已执行：

- 绑定：matched 12 条按 verified（9）/corroborated（3）绑定；Φsat-1、巢湖一号经
  CATNR 补采补行后分别 verified/corroborated 绑定；GHOST-3 展开 verified 绑定；
  AIRSAT-03/04 与地卫智能应急一号（57582）、泰景三号02（58821）按占位名行以
  corroborated 0.8 绑定（二级来源映射，待一手证据升级）；
- 展开：8 个全确认分组展开为 45 条单星行（含 GHOSt-4/5、LIZZIESAT-1/2、
  PIESAT-2 09-12、PELICAN-2—6、AETHER-3..12、SCS-01 A..M、JILIN-1 09/10、
  LEMUR-2 ×8），另 GHOST-3、AIRSAT ×2 展开，合计 48 条成员行；
- 目录补采：CelesTrak GROUP=active 快照为策划子集（不含 46293 等有 GP 数据的
  对象），已补采 46293/51843 并标记 provenance；55255/54751 CelesTrak 无数据，
  标记 no-celestrak-data；
- 再入 5 条（OPS-SAT 44878、Intuition-1 58565、TechEdSat-13 51095、
  ION SCV-003 48912、天智一号 43710）：notes 记录 NORAD 与再入日期，
  external_blockers=reentered，待引入历史目录再绑；
- 勘误：Pelican-1 catalog_year 2024→2023；吉林一号01A01 2023→2022；
- 派生：is_special=true 共 64 颗（绑定 verified/corroborated 的卫星行）。

终态：verified 26 / corroborated 38 / candidate 26。剩余 candidate 均附
rationale 与 blockers，继续推进需要新的一手证据（逐星映射或官方 NORAD 确认）。
