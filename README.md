<div align="center">
  <img src="public/icon.svg" alt="Wishday Logo" width="84" height="84" />

  <h1>心愿有期 · Wishday</h1>

  <p>
    <strong>每一个心愿，都有值得期待的日子。</strong>
  </p>

  <p>
    专为情侣与夫妻打造的开源自托管私密心愿清单与双人生活空间。<br />
    把日常心动、共同计划、秘密惊喜与重要纪念日，安放在只属于你们两个人的小世界里。
  </p>

  <p>
    <a href="https://github.com/Gainslary/WishDay/stargazers">
      <img src="https://img.shields.io/github/stars/Gainslary/WishDay?style=flat-square&color=C86D51&labelColor=FAF7F2" alt="GitHub Stars" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-16-1F1A17?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/React-19-1F1A17?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/Prisma-SQLite-6B8E78?style=flat-square&logo=prisma&logoColor=white" alt="Prisma SQLite" />
    <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Ready" />
    <img src="https://img.shields.io/badge/Self--Hosted-2%20Members%20Only-C86D51?style=flat-square" alt="Self-Hosted for Couples" />
  </p>

  <p>
    <a href="#-为什么做-wishday">初衷</a> •
    <a href="#-核心功能">核心功能</a> •
    <a href="#-秘密送礼零剧透机制">秘密送礼机制</a> •
    <a href="#-快速开始">快速开始</a> •
    <a href="#-数据备份与自主权">数据备份</a> •
    <a href="#-技术栈与架构">技术栈</a>
  </p>
</div>

---

## 💌 为什么做 Wishday？

在一起久了，很多温柔的念头常常散落在琐碎的日常里：

- 逛街或刷手机时随口说了一句**“这个好喜欢”**，真到生日、纪念日想送礼物时却怎么也想不起来；
- 想要的东西分散在淘宝、京东、小红书、拼多多的收藏夹里，另一半根本不知道你真正心仪的**款式、色号和尺码**；
- 想偷偷给 TA 准备一份惊喜，却不敢问得太细，生怕一开口就**提前剧透**；
- 家里快用完的日用品、想一起攒钱换新的家电、每次收到礼物时的开心瞬间，零零散散躺在聊天记录和备忘录里，过一阵子就找不到了。

**心愿有期（Wishday）** 的初衷很简单——给每一对情侣和夫妻，提供一个**安静、私密、没有广告与社交噪音**的双人小空间。  
你可以把它部署在自己的 NAS、轻量服务器或家里的电脑上，**数据完全归你们自己所有**。日常把心动悄悄放进心愿单，在重要的日子里不动声色地彼此实现，然后把每一份被认真记住的心意，留成一页页温暖的回忆。

---

## ✨ 核心功能

### 🏡 只属于两个人的私密小世界
- **严格锁定 2 人空间**：默认关闭公开注册。首位成员创建空间后生成专属 **8 位邀请码**，伴侣凭码加入，满 2 人后自动关闭注册通道。
- **公网防抢注保护**：支持可选配置 `SETUP_ACCESS_KEY` 空间初始化口令，公网部署也不必担心被陌生人抢先初始化。
- **温暖的首页概览**：根据时间段展示温柔问候、最近重要日期倒计时、双方最新心愿、家庭待添置清单与近期共同回忆。

### 🎁 我的心愿 & TA 的心愿
- **粘贴商品链接或整段分享文案**，支持淘宝（含天猫）、拼多多、京东、抖音商城和小红书。先从文案提取信息，再从公开页面补充名称、参考价、规格、分类和封面，保留原始购买链接。识别结果可修改，手填内容优先。封面下载成功后转存到本地。
- **遇到登录验证、失效链接或隐藏价格**，建议粘贴带有名称的完整分享文案。只有网址时可点「先存链接」，稍后再补。共同添置可自动填写预算，秘密送礼仅提示参考价，实付金额由本人填写。
- **把喜好说清楚**：记录价格区间、想要程度（`有点心动` / `比较想要` / `非常想要` / `梦中情物`）、需求类型（`礼物心愿` / `日常刚需` / `品质升级` / `共同添置` / `灵感备选`）、颜色尺码规格与心动理由。
- **支持私密草稿**：不想先让对方看到的心愿可设为「仅自己可见」，悄悄比价收藏，随时切换公开给伴侣。
- **多维视图与筛选**：支持卡片/列表双视图，按状态、分类、需求类型、预算区间与想要程度自由筛选排序。

### 🤫 秘密送礼手账（后端级零剧透隔离）
- **一键转为秘密计划**：逛「TA 的心愿」时，看到合适的礼物可直接加入自己的秘密送礼手账，全程追踪：`灵感收藏 → 计划购买 → 已经购买 → 已送出`。
- **完整筹备笔记**：记录实付金额、购买渠道、订单链接、计划赠送日期、藏礼物的悄悄话与私密照片。
- **真·惊喜守护**：你的计划对伴侣**彻底不可见**，直到你在送出礼物后主动点击**「确认送出并公开回忆」**，才会温柔地揭晓惊喜，同步标记心愿已实现并生成双人回忆。

### 🛋️ 共同生活清单
- 独立维护两个人一起过日子需要的物品：家里缺的日用品、待补货的耗材、想换新的家电与大件攒钱计划。
- 支持区分优先级（`急需补货` / `常规待购` / `共同梦想`）与状态（`待添置` / `攒钱中` / `已买回家`），自动汇总待添置预估预算。

### 📅 重要日期 & 规则选礼推荐
- 集中管理双方生日、恋爱纪念日、结婚纪念日、情人节及自定义纪念日，支持每年自动循环倒计时。
- 临近纪念日不知从何挑起？内置**规则选礼筛选**，结合节日预算提示、想要程度与需求类型，一键从 TA 的心愿单中挑出最合拍的礼物。

### 📖 我们的回忆
- 每一个实现的心愿（`伴侣赠送` / `自己实现` / `共同达成`）都能归档为专属回忆卡片，记录达成日期、现场照片、赠言与当下心情。
- 支持**时间线**与**照片墙**双视图，让每一次被宠爱、每一个一起攒钱实现的小目标，都有迹可循。

### 🎨 双人空间外观 · 桌面与移动端原生质感
- 精选**雾白浅色**与**暖炭夜读深色**双主题，支持跟随系统或一键切换。
- 响应式布局设计，移动端配备原生 App 风格的底部导航栏，手机浏览器打开即可顺滑使用（也支持添加到主屏幕像 App 一样打开）。

---

## 🔒 秘密送礼零剧透机制

为了让“准备惊喜”这件事既从容又绝对安全，Wishday 在**服务端和存储层**做了严格的权限隔离，而非仅仅在前端隐藏界面：

```mermaid
flowchart LR
    A["TA 写下心愿<br/>(伴侣可见)"] --> B["你一键加入秘密送礼<br/>灵感 → 计划 → 已买"]
    B --> C{"服务端严格隔离<br/>giverId === currentUser.id"}
    C -. "绝不泄露给伴侣" .-> D["TA 的视角完全无感知<br/>心愿状态 / 首页 / 导出 / 私密图均隔离"]
    B --> E["送出当天点击<br/>「确认送出并公开回忆」"]
    E --> F["心愿标记已实现<br/>正式归档至双人回忆墙"]
```

- **接口级隔离**：所有秘密送礼接口在服务端强制校验 `giverId === currentUser.id`，对方无法通过任何 API 查询到你的计划。
- **心愿状态脱敏**：即使你已经买好了礼物，TA 的心愿单依然保持原样，绝不会因为状态变化提前露馅。
- **私密图片鉴权**：秘密手账上传的图片带有独立 `SECRET` 作用域标记，图片读取接口校验上传者身份，外人与伴侣均无法访问。
- **导出数据安全**：在设置页导出个人/空间 JSON 备份时，仅导出当前登录者自己的秘密计划，不会夹带伴侣的惊喜。

---

## 👀 内置双人演示模式

想先亲自体验两个人的不同视角？项目内置了「**阿言 & 小满**」双人演示数据：

- 演示账号：`ayan` / `xiaoman`（密码均为 `wishday2026`）
- 开启 `NEXT_PUBLIC_DEMO_MODE="true"` 后，顶部导航栏会出现**「切至伴侣」**快捷按钮，一键在两位成员视角间切换，直观感受心愿单联动与秘密送礼的双向完全隔离。

> 正式自用部署时，建议将 `NEXT_PUBLIC_DEMO_MODE` 设为 `"false"` 以隐藏演示入口。

---

## 🚀 快速开始

### 方式一：Docker Compose 一键部署（推荐）

只需一台支持 Docker 的主机、NAS 或轻量云服务器，3 分钟即可拥有你们的专属空间：

```bash
# 1. 克隆仓库
git clone https://github.com/Gainslary/WishDay.git
cd WishDay

# 2. 复制环境变量模板
cp .env.example .env
```

编辑 `.env` 文件，填入高强度随机密钥（可用 `openssl rand -hex 32` 生成）：

```env
AUTH_SECRET="替换为你生成的64位随机密钥"
NEXT_PUBLIC_DEMO_MODE="false"
# 可选：首次创建空间时的口令，防止公网陌生人抢先注册
SETUP_ACCESS_KEY=""
# 可选：若想先体验演示数据，可设为 true
AUTO_SEED="false"
```

启动服务：

```bash
docker compose up -d --build
```

启动后访问 `http://你的服务器IP:3000`，点击**「开启我们的空间」**创建第一位成员并获取 8 位邀请码，发给另一半注册加入即可开始使用！

> 容器会自动初始化 SQLite 数据库结构，并将数据库文件与上传图片持久化在宿主机的 `./storage` 目录，更新镜像或重启容器不会丢失任何数据。

---

### 方式二：本地源码运行

**环境要求**：Node.js 20+（推荐 Node.js 22 LTS）

```bash
# 1. 克隆并安装依赖
git clone https://github.com/Gainslary/WishDay.git
cd WishDay
npm install

# 2. 配置环境变量（记得修改 AUTH_SECRET）
cp .env.example .env

# 3. 同步 SQLite 数据库结构（默认生成在 ./storage/wishday.db）
npx prisma db push

# 4.（可选）填充「阿言 & 小满」双人演示数据
npm run db:seed

# 5. 启动开发服务器
npm run dev
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000)。

> **清空演示数据、开启你们自己的空白空间**：删除 `./storage/wishday.db` 后重新运行 `npx prisma db push`，刷新页面即可从零创建属于你们两个人的空间。

---

### ⚙️ 环境变量说明

| 变量名 | 必填 | 默认值 | 说明 |
| --- | :---: | --- | --- |
| `AUTH_SECRET` | ✅ | — | JWT 会话签名密钥，建议至少 32 位随机字符串（`openssl rand -hex 32`） |
| `DATABASE_URL` | ✅ | `file:../storage/wishday.db` | Prisma SQLite 数据库路径（Docker 内默认 `/app/storage/wishday.db`） |
| `UPLOAD_DIR` | ❌ | `./storage/uploads` | 本地上传图片与商品封面转存目录 |
| `SETUP_ACCESS_KEY` | ❌ | `""` | 首次初始化空间口令；留空则允许首位访问者直接创建空间 |
| `NEXT_PUBLIC_DEMO_MODE` | ❌ | `false`（Docker）/ `true`（本地模板） | 是否在登录页与顶栏显示演示账号快捷切换入口 |
| `WISHDAY_FAKE_IP_PROXY` | ❌ | `false` | 仅在服务端使用可信 Fake-IP 代理且 DNS 返回 198.18.0.0/15 时开启，限五个平台及指定图片域名的 HTTPS 请求 |
| `AUTO_SEED` | ❌ | `false` | Docker 启动时若数据库为空，是否自动填充演示数据 |
| `PORT` | ❌ | `3000` | Docker 宿主机映射端口 |

---

## 💾 数据备份与自主权

情侣之间的每一张照片、每一句赠言都是无法复制的记忆。Wishday 将所有持久化数据统一存放在 `./storage` 目录中（包含 SQLite 数据库与所有图片资源），备份与迁移极其简单：

### 完整打包备份（推荐）
```bash
tar -czf wishday-backup-$(date +%Y%m%d).tar.gz ./storage
```

### 网页端一键导出
登录网页后前往 **「设置 → 数据导出与备份」**，随时一键导出完整 JSON 数据快照。

### 从备份恢复
```bash
docker compose down
tar -xzf wishday-backup-YYYYMMDD.tar.gz
docker compose up -d
```

---

## 🛠️ 技术栈与架构

| 层次 | 技术选型 |
| --- | --- |
| **前端框架** | Next.js 16 (App Router) · React 19 · TypeScript 5 |
| **样式与动效** | Tailwind CSS 4 · Motion · Lucide Icons |
| **数据与 ORM** | Prisma 6 · SQLite（零外部依赖，开箱即用） |
| **认证与校验** | Jose (HttpOnly JWT Cookie) · bcryptjs · Zod 4 |
| **部署方式** | 多阶段 Alpine Docker 镜像 · Docker Compose 一键编排 |

<details>
<summary><strong>📂 查看项目目录结构与常用命令</strong></summary>

```text
.
├── prisma/
│   ├── schema.prisma          # 数据模型（空间、用户、心愿、秘密送礼、共同清单、日期、回忆、上传资源）
│   └── seed.ts                # 幂等演示数据填充脚本（阿言 & 小满）
├── public/
│   ├── avatars/               # 内置暖色生活风格插画头像
│   ├── demo/                  # 演示静物摄影配图
│   └── icon.svg               # 品牌图标
├── src/
│   ├── app/
│   │   ├── api/               # 认证、心愿、秘密送礼、共同清单、日期、回忆、导出、链接解析、鉴权上传
│   │   ├── page.tsx           # 首页 · 我们的小世界
│   │   ├── wishes/page.tsx    # 我的心愿
│   │   ├── partner/page.tsx   # TA 的心愿
│   │   ├── shared/page.tsx    # 共同生活清单
│   │   ├── secret/page.tsx    # 秘密送礼手账（仅本人可见）
│   │   ├── dates/page.tsx     # 重要日期与选礼推荐
│   │   ├── memories/page.tsx  # 我们的回忆
│   │   └── settings/page.tsx  # 个人资料、伴侣绑定、主题、导出与安全
│   ├── components/            # AppShell 导航、主题/认证/Toast、心愿表单与详情弹窗、基础 UI
│   └── lib/                   # Prisma、JWT 鉴权、倒计时计算、电商链接解析、安全上传校验
├── Dockerfile                 # 多阶段生产构建镜像
├── docker-compose.yml         # 一键持久化部署编排
├── docker-entrypoint.sh       # 容器启动自动同步数据库结构
└── .env.example               # 环境变量模板
```

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 本地开发热更新启动 |
| `npm run build` | TypeScript 类型检查与 Next.js 生产构建 |
| `npm run start` | 启动生产构建产物 |
| `npm run lint` | 运行 ESLint 代码检查 |
| `npm run db:push` | 将 Prisma Schema 同步到本地 SQLite 数据库 |
| `npm run db:seed` | 幂等填充双人演示数据 |
| `npm run db:reset` | 清空并重置演示数据 |

</details>

---

## 🗺️ 路线图

- [x] 双人私密空间（8 位邀请码 + 严格 2 人上限）
- [x] 淘宝 / 京东 / 拼多多 / 抖音商城 / 小红书分享文案智能识别与图片本地转存
- [x] 服务端强隔离的秘密送礼手账与一键揭晓回忆
- [x] 共同生活清单、重要日期循环倒计时与规则选礼
- [x] 雾白 / 暖炭双主题与移动端原生风格底部导航
- [x] Docker Compose 一键持久化自托管部署
- [ ] PWA 支持（手机桌面独立图标与更流畅的原生体验）
- [ ] 纪念日提前提醒（支持邮件 / Bark / 企业微信 / Webhook 推送）
- [ ] 愿望实现年度报告与回忆相册导出
- [ ] 更多电商平台链接解析适配与多语言支持

---

## 🤝 参与共建

如果你也喜欢这个小空间，或者在和伴侣一起使用时有了更好的点子，非常欢迎：

- 提交 [Issue](https://github.com/Gainslary/WishDay/issues) 分享你的使用体验、新想法或问题反馈；
- 提交 Pull Request 一起完善功能、适配更多平台或优化移动端体验；
- 给这个项目点一颗 ⭐️ **Star**，让更多情侣和夫妻找到属于他们的小世界。

---

<div align="center">
  <p>愿每一个平凡日子里的小小心愿，最终都能被温柔以待 🧡</p>
</div>
