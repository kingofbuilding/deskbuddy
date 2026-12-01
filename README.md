<div align="center">

<img src="docs/previews/icon.png" alt="DeskBuddy Logo" width="112" height="112" />

# DeskBuddy · 鱼鱼桌面伙伴

**一只真正住在 Windows 桌面上的二次元鲸鱼娘桌宠**  
透明无边框 · 始终置顶 · 纯本地零 API · 专注计时与任务陪伴 · 全屏真实裂屏与四十米大砍刀

[![Version](https://img.shields.io/badge/version-v1.3.0-5498f5?style=flat-square)](https://github.com/kingofbuilding/deskbuddy/releases/tag/v1.3.0)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-0078D6?style=flat-square&logo=windows&logoColor=white)](#环境要求)
[![Electron](https://img.shields.io/badge/Electron-40.10.2-47848F?style=flat-square&logo=electron&logoColor=white)](package.json)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.19-339933?style=flat-square&logo=node.js&logoColor=white)](#源码运行)
[![Privacy](https://img.shields.io/badge/Local--First-%E9%9B%B6%20API%20%C2%B7%20%E4%B8%8D%E4%B8%8A%E4%BC%A0-52e5a0?style=flat-square)](#隐私与安全设计)
[![License](https://img.shields.io/badge/license-MIT-9d86ff?style=flat-square)](#开源协议)

<p>
  <a href="#-视觉预览">视觉预览</a> •
  <a href="#-核心能力">核心能力</a> •
  <a href="#-快速开始">快速开始</a> •
  <a href="#-怎么玩">怎么玩</a> •
  <a href="#-架构与设计">架构与设计</a> •
  <a href="#-隐私与安全设计">隐私安全</a> •
  <a href="#-测试与验收">测试验收</a>
</p>

<br />

![DeskBuddy 六种状态一览](docs/previews/sheet.png)

</div>

> [!TIP]
> **不想配置开发环境？直接下载开玩：** 前往 [Releases v1.3.0](https://github.com/kingofbuilding/deskbuddy/releases/tag/v1.3.0) 获取 **Windows 免安装运行包**，解压后双击 `DeskBuddy.exe` 即可运行（无需 Node.js；受限环境可使用包内 `兼容启动.cmd`）。图文教程与创作说明见 [submission/README.md](submission/README.md)。

---

## ✨ 视觉预览

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/previews/pet-natural-desktop.png" alt="自然桌面透明悬浮" width="100%" />
      <br />
      <sub><b>🌊 自然透明悬浮</b> — 无底板、无矩形阴影，透明像素直接点击穿透桌面</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/previews/cute-bubble.png" alt="软萌气泡互动" width="100%" />
      <br />
      <sub><b>💬 软萌头顶气泡</b> — 专注提醒、喝水关怀与快捷操作直接在角色头顶展开</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/previews/effect-slash.png" alt="四十米大砍刀" width="100%" />
      <br />
      <sub><b>🗡 四十米大砍刀</b> — 260vmax 超长钢刃跟随桌宠双手挥砍，全屏穿透不抢焦点</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/previews/effect-crack.png" alt="真实玻璃裂屏" width="100%" />
      <br />
      <sub><b>💥 真实玻璃裂屏</b> — 径向断口与碎屑从出拳点扩散，桌面真实透出、4.2s 自动复原</sub>
    </td>
  </tr>
</table>

<div align="center">
  <img src="docs/previews/life-animation.png" alt="鱼鱼日常动态预览" width="88%" />
  <br />
  <sub><b>🐟 日常小动作与全桌面游走（APNG 实录）</b> — 眨眼、歪头、挥手打招呼、跨显示器散步</sub>
</div>

<details>
<summary><b>📸 展开查看更多功能实景截图（主动递水 / 娱乐督促 / 陪伴聊天 / 任务栏找回 / 撒花庆祝）</b></summary>
<br />
<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/previews/initiative-water.png" alt="主动递水" width="100%" />
      <br /><sub>💧 按实际活跃时间提醒喝水</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/previews/initiative-guard.png" alt="娱乐督促" width="100%" />
      <br /><sub>🎯 摸鱼超时主动走来抓任务</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/previews/cute-chat.png" alt="陪伴聊天" width="100%" />
      <br /><sub>☕ 陪伴模式与冷笑话 / 夸夸互动</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/previews/taskbar-control.png" alt="任务栏控制窗" width="100%" />
      <br /><sub>🏠 独立任务栏蓝鲸入口，随时一键找回</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/previews/effect-confetti.png" alt="任务完成撒花" width="70%" />
      <br /><sub>🎉 每划掉一项任务就跳起来撒花，清单全清触发特别庆祝</sub>
    </td>
  </tr>
</table>
</details>

---

## 🌟 核心能力

### 🐾 真正「住」在桌面上的自然体验
- **纯角色透明悬浮**：无边框、无底板、无矩形阴影；基于像素 Alpha 通道判定鼠标命中，角色轮廓外直接穿透操作桌面。
- **贴边拖动与智能避让**：拖动按角色不透明轮廓贴合屏幕边缘，弹出菜单或气泡时自动向屏内避让，收起后丝滑归位。
- **永不丢失的找回机制**：独立任务栏小蓝鲸窗口 + 系统托盘单击 + 全局快捷键 `Ctrl+Alt+P` + 首次启动自动创建的桌面「找回鱼鱼桌宠」快捷方式，随时复原默认大小与位置。
- **鲜活日常与全屏散步**：平时自动眨眼、歪头、靠近打招呼；空闲、娱乐或任务清空后，每隔 1–2 分钟在所有显示器的工作区内自由散步，开始专注或拖动时立即回家。

### ⏱ 专注计时、每日任务与数据持久化
- **绝对时间防漂移引擎**：以绝对时间戳 `endsAt` 计算剩余时长，窗口失焦、高负载或休眠后倒计时依然分秒不差。
- **任务清单闭环**：支持添加、勾选完成、删除与截止时间状态；每完成一项任务即撒花庆祝，全部完成触发专属烟花礼赞。
- **重启无缝恢复**：任务、专注倒计时、统计数据（今日完成数 / 专注轮次 / 专注分钟 / 连续天数）与用户偏好全部通过原子写入保存在本地 `userData` 目录，重启不断档。

### 💧 主动健康关怀与娱乐督促
- **按真实使用时长关心你**：累计活跃 30 分钟提醒喝水、连续使用 50 分钟提醒起身活动；离开 3 分钟或休眠自动重置久坐计时，绝不因锁屏误报。
- **可开关的娱乐督促**：默认关闭，开启后仅在本机检查前台进程名；有未完成任务且连续娱乐达到宽限时间（默认 10 分钟）时，鱼鱼走上前来交替挥出「四十米砍刀」或「一拳裂屏」，并支持一键绑定第一条任务开专注、再打 5 分钟、收起窗口或二次确认关闭窗口。
- **防轰炸与免打扰**：单一提醒队列 + 最小提醒间隔 + 独占状态锁，同一时刻绝不堆叠多个气泡；开启免打扰立即静音并暂停一切自动打扰。

### 🗡 夸张但绝对安全的全屏演出
- **本体与覆盖层同步**：角色动作只由桌宠本体演绎，全屏透明穿透层只绘制随双手坐标联动的超长钢刃、玻璃断口与彩纸粒子。
- **零侵入自动清理**：覆盖层 `setIgnoreMouseEvents(true)` + `focusable: false`，绝不抢焦点、不改壁纸、不伪造系统崩溃；动画结束自动清理 DOM 与定时器，并在关闭「动画特效」时全部静默关闭。

---

## 🚀 快速开始

### 环境要求

| 项目 | 最低要求 |
|---|---|
| 操作系统 | Windows 10 / Windows 11（64 位） |
| Node.js | `>= 20.19`（仅源码运行与测试需要） |
| npm | `>= 9` |
| 磁盘空间 | 约 400 MB（含 Electron 运行时） |

### 源码运行

```bash
# 1. 克隆仓库
git clone https://github.com/kingofbuilding/deskbuddy.git
cd deskbuddy

# 2. 安装依赖
npm install

# 3. 启动 DeskBuddy
npm start
```

> [!NOTE]
> **国内网络加速提示**：如果安装时卡在下载 Electron 二进制，可先配置镜像后重试：
> ```bash
> npm config set electron_mirror https://npmmirror.com/mirrors/electron/
> npm install --registry=https://registry.npmmirror.com
> ```

### 常用开发命令

| 命令 | 说明 |
|---|---|
| `npm start` | 启动桌面应用（受限环境下自动回退兼容模式） |
| `npm run dev` | 开发模式（面板失焦不自动隐藏，允许打开 DevTools） |
| `npm test` | 运行全部单元测试、回归测试与 jsdom 真实 DOM 集成测试 |
| `npm run smoke` | 启动真实 Electron 窗口执行应用内自检并导出截图 |
| `npm run verify` | 一键全量验收（单元 + DOM 集成 + 真机冒烟 + 端到端流程）并更新验收报告 |
| `npm run test:e2e` | 仅运行真实 Electron 端到端流程测试 |
| `npm run icons` | 从源 PNG 素材重新校验并生成托盘图标与六态预览表 |
| `npm run preview` | 导出全屏特效实景截图并检查透明度与清理状态 |
| `npm run preview:life` | 重新编码日常小动作 APNG 预览图 |
| `node scripts/package-portable.js` | 从本地 Electron 运行时组装免安装便携版目录 |

---

## 🎮 怎么玩

### 鼠标与快捷键

| 操作 | 效果 |
|---|---|
| **单击宠物** | 弹出 / 收起快捷菜单（支持点击「收起」、移开自动隐藏、失焦或 `Esc` 关闭） |
| **双击宠物** | 直接打开「今日任务」面板 |
| **右键宠物** | 直接打开「设置」面板 |
| **左键按住拖动** | 自由摆放位置（自动按角色轮廓贴合工作区并记住位置） |
| **单击托盘 / 任务栏图标** | 唤醒桌宠或一键复原默认大小与位置 |
| **`Ctrl + Alt + P`** | 全局一键找回桌宠（复原 100% 大小与右下角默认位置） |
| **`Esc`** | 关闭快捷菜单、关闭面板或让主动来访的鱼鱼退回原位 |

### 30 秒完整体验动线

1. **添加任务**：双击鱼鱼打开任务面板，输入「完成核心模块重构」回车添加。
2. **启动专注**：单击鱼鱼选择「开始专注」（默认 25 分钟），鱼鱼戴上眼镜进入专注态，悬停可查看倒计时胶囊。
3. **专注验收**：倒计时结束自动弹出提醒气泡，点击「我完成了」（未绑定任务时会贴心询问完成了哪一条）。
4. **撒花庆祝**：勾选完成任务即刻撒花，任务全清时触发全屏礼花与专属夸奖。
5. **特效演示**：单击鱼鱼 → 选择「抓到你了」或「裂屏特效」，或在系统托盘右键菜单中体验全屏演出。

### 提醒触发机制一览

| 提醒类型 | 默认条件 | 交互与控制 |
|---|---|---|
| ⏱ 专注结束 | 倒计时到达 `endsAt` | 「我完成了 / 再专注一会儿 / 稍后提醒 / 先休息」 |
| 💧 喝水关怀 | 累计活跃 30 分钟 | 「喝过啦 / 等会儿喝」，离开或锁屏暂停累计 |
| ☕ 久坐休息 | 连续活跃 50 分钟 | 「已休息 / 10 分钟后提醒 / 今天不再提醒」，离开 ≥3 分钟重置 |
| 🗡 娱乐督促 | 默认关闭；开启后前台命中娱乐名单满 10 分钟且有未完成任务 | 交替触发砍刀 / 裂屏（默认冷却 15 分钟）；可一键专注、延后 5 分钟、最小化或确认关闭窗口 |

---

## 🏗 架构与设计

### 模块拓扑与单向数据流

DeskBuddy 采用 **单一真相源（Single Source of Truth）** 架构：宠物主窗口是唯一的状态持有者与计时驱动器，所有子面板只是无状态远程视图；所有文件系统读写、原生窗口控制与活动采样严格收口在主进程模块化服务中。

```mermaid
flowchart LR
    subgraph Main["Electron 主进程 (src/main/)"]
        Entry["main.js<br/>生命周期与编排"]
        IPC["ipc-handlers.js<br/>白名单路由与校验"]
        Storage["storage.js<br/>原子写入与损坏恢复"]
        WinMgr["pet-window.js & pet-visits.js<br/>窗口管理与全屏走位"]
        Tray["tray.js<br/>托盘菜单与快捷找回"]
        Activity["activity-service.js & windows-activity.js<br/>空闲采样与受限窗口操作"]
        FxWin["effects-window.js<br/>全屏穿透覆盖层"]
    end

    subgraph Bridge["安全隔离桥 (src/preload/)"]
        Preload["preload.js<br/>contextIsolation + sandbox"]
        FxPreload["overlay-preload.js"]
    end

    subgraph Renderer["渲染进程 (src/renderer/)"]
        Core["core/app-state.js<br/>纯函数 Reducer (可 Node 直测)"]
        PetCtrl["app.js (宠物主控)<br/>Tick · 音效 · 动画 · 落盘调度"]
        PanelCtrl["app.js + panels.js<br/>任务 / 专注 / 设置 / 陪伴视图"]
        FxView["effects-overlay.js & glass-fracture.js<br/>钢刃 · 玻璃断口 · 彩纸渲染"]
    end

    PanelCtrl -- "dispatch(action)" --> Preload
    Preload -- "IPC" --> IPC
    IPC -- "forwardToPet" --> PetCtrl
    PetCtrl -- "reduce(state, action)" --> Core
    Core -- "{ state, effects }" --> PetCtrl
    PetCtrl -- "broadcastState(snapshot)" --> IPC
    IPC -- "app:snapshot" --> PanelCtrl
    PetCtrl -- "saveTasks / Settings / Session" --> IPC
    IPC --> Storage
    PetCtrl -- "fullscreenFx & actorAnchor" --> IPC
    IPC --> FxWin --> FxPreload --> FxView
    Activity -- "activity/sample" --> PetCtrl
```

### 关键工程设计

- **零漂移计时**：`timers.js` 仅保存绝对时间戳 `endsAt / nextDueAt`，任何卡顿、后台休眠或重启均以当前时间差重算；重启时最多补发 1 条过期未超 6 小时的专注提醒，杜绝提醒风暴。
- **状态机独占锁**：`pet-state.js` 定义清晰优先级（`effect > reminder > celebration > do_not_disturb > focus > companion > idle`），独占状态期间低优先级请求会被安全拒绝。
- **原子落盘与损坏自愈**：`storage.js` 采用「临时文件 → `fsync` → `rename`」原子写，写入失败自动清理 `.tmp` 并给出可见 Toast 提示与自动重试；检测到 JSON 损坏时自动备份为 `*.corrupt-<timestamp>.json` 并回退安全默认值。

### 项目目录结构

```text
deskbuddy/
├── package.json
├── README.md
├── src/
│   ├── main/                       # Electron 主进程（唯一可访问文件系统与原生能力）
│   │   ├── main.js                 # 生命周期、单实例锁与服务编排
│   │   ├── constants.js            # 共享常量与受保护系统进程名单
│   │   ├── ipc-handlers.js         # 白名单 IPC 通道注册与参数校验
│   │   ├── pet-window.js           # 桌宠 / 面板 / 任务栏窗口创建与贴边夹取
│   │   ├── pet-visits.js           # 跨显示器游走与主动来访动画
│   │   ├── effects-window.js       # 全屏透明点击穿透覆盖层管理
│   │   ├── tray.js                 # 系统托盘菜单与桌面找回快捷方式
│   │   ├── storage.js              # 原子读写、单文件按需加载与损坏备份恢复
│   │   ├── activity-service.js     # 系统空闲采样、娱乐督促策略与 Escape 退场
│   │   ├── windows-activity.js     # 受限 PowerShell 守护进程通信客户端
│   │   ├── windows-activity.ps1    # 前台进程采样与校验后窗口最小化/正常关闭
│   │   └── selftest.js             # 真机应用内自检（npm run smoke）
│   ├── preload/
│   │   ├── preload.js              # 主渲染层白名单桥接（window.deskbuddy）
│   │   └── overlay-preload.js      # 全屏覆盖层最小桥接（window.deskbuddyOverlay）
│   └── renderer/                   # 界面、动效与纯逻辑核心
│       ├── index.html              # 宠物窗口与四大子面板统一模板
│       ├── styles.css              # 主题样式与角色动画
│       ├── app.js                  # 宠物控制器 & 面板控制器入口
│       ├── ui.js                   # 宠物窗口增量视图渲染
│       ├── panels.js               # 任务 / 专注 / 设置 / 陪伴面板视图
│       ├── pet-life.js             # 眨眼、歪头、挥手、走路帧调度
│       ├── pet-performance.js      # 本体演出与手部锚点实时追踪
│       ├── pet-input.js            # 基于 Canvas Alpha 的像素级点击穿透
│       ├── effects.js              # 窗口内特效与兜底控制
│       ├── effects-overlay.*       # 全屏覆盖层页面、样式与渲染脚本
│       ├── glass-fracture.js       # 程序化玻璃径向断口与碎屑生成器
│       ├── audio.js                # 零外部音频的 WebAudio 实时合成器
│       ├── taskbar.*               # 独立任务栏蓝鲸找回控制台
│       ├── core/                   # 零 DOM / 零 Electron 依赖的纯逻辑层
│       │   ├── app-state.js        # 核心 Reducer 与会话恢复 hydrate
│       │   ├── timers.js           # 绝对时间专注与休息计时引擎
│       │   ├── pet-state.js        # 带优先级与独占锁的宠物状态机
│       │   ├── reminder-queue.js   # 单一去重防轰炸提醒队列
│       │   ├── initiative.js       # 喝水、久坐与娱乐督促策略
│       │   ├── tasks.js            # 任务校验、去重与统计模型
│       │   ├── settings.js         # 设置归一化与越界夹取
│       │   ├── stats.js            # 按日聚合统计与连续天数计算
│       │   ├── copy.js             # 角色台词、冷笑话与夸夸库
│       │   └── util.js             # 通用格式化与时间工具
│       └── assets/                 # 鲸鱼娘插画 PNG、巨型砍刀 SVG 与托盘图标
├── test/                           # node:test 单元测试、回归测试与 jsdom DOM 集成测试
├── scripts/                        # 启动器、便携打包、图标生成与全量验收脚本
├── docs/                           # 预览图、角色美术说明、环境笔记与自动验收报告
└── submission/                     # 图文使用教程与创作说明
```

---

## 🔒 隐私与安全设计

| 维度 | 实现保障 |
|---|---|
| **进程沙箱与隔离** | 所有窗口启用 `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false` |
| **最小暴露 Preload** | 渲染进程无 `fs` / `child_process` 权限，仅通过白名单 IPC 访问固定 3 个数据文件 |
| **导航与内容安全** | 严格 CSP（`default-src 'none'; connect-src 'none'`），禁止外部脚本与网络请求；外链交由系统浏览器 |
| **零云端零采集** | **不联网、不接入账号或遥测**；不读取网页正文、窗口标题、聊天记录，不记录键盘、不录屏 |
| **透明的本地数据** | 数据全部存放在 `%APPDATA%\DeskBuddy\`（`tasks.json` / `settings.json` / `session.json`），设置面板一键直达 |
| **受限窗口操作** | 娱乐督促默认关闭；开启后仅在本机读取前台进程名/PID/句柄且只存内存，系统进程硬编码保护，关闭前必须弹窗二次确认且仅发送 `WM_CLOSE` |

---

## 🧪 测试与验收

```bash
# 运行全部单元 + 回归 + jsdom 真实 DOM 集成测试
npm test

# 运行完整真机验收流水线（生成 docs/acceptance-report.md）
npm run verify
```

| 测试层级 | 覆盖范围 |
|---|---|
| **纯逻辑单元测试** | 工具函数、设置归一化、任务模型、绝对计时引擎、状态机独占锁、防轰炸队列、统计聚合、主动陪伴与全桌面游走 |
| **回归测试套件** | 存储损坏不重复叠加告警、统计数据重启恢复、专注结束不被闲聊吞掉、回家途中允许高优先级来访、关闭陪伴不弹空气泡 |
| **真实 DOM 集成测试（jsdom）** | 完整加载 `index.html` 与渲染脚本：点击/拖拽、菜单自动退场、表单校验、免打扰 Toast 方向、静音重开音效、面板增量渲染、覆盖层锚点与清理 |
| **真机冒烟与端到端（Electron）** | 透明像素比例、置顶无边框、多屏覆盖层穿透与清理、重启恢复、专注闭环、休息防轰炸、任务栏找回与自动出招 |

最新自动化验收明细见 [docs/acceptance-report.md](docs/acceptance-report.md)。

---

## ⚠ 已知限制 & 🗺 路线图

<details>
<summary><b>已知限制说明</b></summary>

1. **分发形式**：当前提供 Windows 免安装便携包（`node scripts/package-portable.js`），暂未制作 NSIS 安装向导与代码签名。
2. **开机启动**：仅在打包后的应用生效，开发模式自动跳过以避免将 `electron.exe` 注册进开机项。
3. **娱乐识别粒度**：娱乐督促基于前台进程文件名（`.exe`）匹配，不解析网页内容；若将浏览器手动加入名单，所有网页均会视为娱乐。独占全屏游戏可能会遮挡置顶桌宠，无边框窗口模式体验最佳。
4. **音频合成**：音效由 WebAudio 实时合成，零外部音频依赖但偏电子质感。

</details>

### 下一步规划 (Roadmap)

- [ ] **可选本地 / 云端 LLM 对话接入**：替换 `copy.js` 静态台词，让鱼鱼结合当前任务给出更灵动的吐槽与鼓励
- [ ] **任务截止时间选择器 UI**：底层 `dueAt` 与过期/今日状态已就绪，补充前端时间选择交互
- [ ] **可视化周报与趋势图**：基于 `stats.js` 按日聚合数据绘制专注时长与完成率曲线
- [ ] **多皮肤与角色包切换**：抽象角色资源清单，支持一键切换不同桌宠主题
- [ ] **标准安装包与自动更新**：集成 `electron-builder` 产出安装程序

---

## 📄 开源协议

本项目基于 [MIT License](package.json) 开源，欢迎 Star、Fork 与提交 Pull Request！
