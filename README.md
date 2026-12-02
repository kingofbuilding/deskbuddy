<div align="center">

<img src="docs/previews/icon.png" alt="别摸鱼 NoSlacking Logo" width="112" height="112" />

# 别摸鱼 · NoSlacking

**平时软萌陪你学习工作，一摸鱼就掏四十米大砍刀与真实裂屏的 Windows 鲸鱼娘桌宠**  
透明无边框 · 始终置顶 · 纯本地零 API · 一键专注与 7 日趋势 · 扫描防摸鱼 · 老板键隐身

[![Version](https://img.shields.io/badge/version-v1.4.0-5498f5?style=flat-square)](https://github.com/kingofbuilding/deskbuddy/releases)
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

![别摸鱼 NoSlacking 六种状态一览](docs/previews/sheet.png)

</div>

> [!TIP]
> **不想配置开发环境？直接下载开玩：** 前往 [GitHub Releases](https://github.com/kingofbuilding/deskbuddy/releases) 获取 **Windows 免安装运行包**，解压后即可运行（无需 Node.js；受限环境可使用包内 `兼容启动.cmd`）。图文教程与创作说明见 [submission/README.md](submission/README.md)。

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
      <sub><b>💬 软萌头顶气泡</b> — 专注提醒、喝水关怀与连戳彩蛋直接在鱼鱼头顶冒出</sub>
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

### 🐾 真正「住」在桌面上的活桌宠
- **纯角色透明悬浮**：无边框、无底板、无矩形阴影；基于像素 Alpha 通道判定鼠标命中，角色外透明区域直接穿透桌面。
- **贴边拖动与轻量高清资源**：角色插画经高质量重采样优化（体积缩减近 **80%**，启动更快更省内存）；拖动按角色不透明轮廓贴边，菜单/气泡展开时自动向屏内避让。
- **全局老板键 & 永不丢失找回**：
  - `Ctrl + Alt + H`：**老板键**一键隐身 / 唤醒（开会投屏瞬间清场）
  - `Ctrl + Alt + P`：一键复原 100% 大小与默认位置
  - 独立任务栏蓝鲸入口 + 系统托盘单击 + 桌面找回快捷方式多重兜底
- **趣味彩蛋与实用拖放**：
  - **摸头 / 连戳彩蛋**：快速连戳鱼鱼 3 下害羞挥手，连戳 6 下气鼓鼓掏刀警告「别摸鱼啦！」
  - **拖放建任务**：直接把桌面文件或选中文字拖到鱼鱼身上，一键记入今日待办清单！

### ⏱ 任务与专注完整闭环
- **全功能今日清单**：支持添加任务与**快捷截止时间**（1 小时内 / 今天 18:00 / 今晚 23:00）、**双击标题原地编辑**、**单条任务右侧 `▶` 一键绑定专注**、以及**一键清空已完成**。
- **绝对时间防漂移专注钟**：以 `endsAt` 绝对时间戳计算剩余时长，支持在专注面板随时下拉切换关联任务，休眠与失焦均不漂移。
- **7 日活跃趋势 & 持久化统计**：任务、倒计时、连续打卡天数与近 7 天完成/专注趋势图全部原子落盘，重启无缝衔接。

在「设置与督促 → 数据」中点击「备份」，可将任务、设置和专注记录保存到本地 JSON 文件。「恢复」会先检查备份，确认后替换当前数据。任务清单和专注面板均支持标记完成与撤销，撤销会扣回原完成日的计数。

### 💧 主动健康关怀 & 智能防摸鱼督促
- **按真实使用时长关心你**：累计活跃 30 分钟提醒喝水、连续使用 50 分钟提醒起身活动；离开 3 分钟或休眠自动重置久坐计时。
- **一键扫描运行应用，轻松配防摸鱼**：设置页内置 **「🔍 扫描运行中应用」** 与 **「+ 常见游戏 / + 影音播放」** 预设包，无需翻任务管理器手打 `.exe` 进程名。
- **反差萌督促**：开启后，有未完成任务且连续娱乐满宽限时间（默认 10 分钟）时，鱼鱼走到屏幕前交替挥出**四十米砍刀**或**一拳裂屏**，并支持一键切回专注、延后 5 分钟、收起或二次确认关闭窗口。
- **柔和风铃合成音效**：WebAudio 现场合成基频 + 八度泛音的木琴/风铃质感提示音，零外部音频文件依赖，支持免打扰一键静音。

### 🗡 夸张但绝对安全的全屏演出
- **本体与覆盖层实时锚点联动**：角色动作只由桌宠本体演绎，全屏透明穿透层仅绘制随双手坐标同步的超长钢刃、玻璃径向断口与彩纸粒子。
- **零侵入自动清理**：覆盖层 `setIgnoreMouseEvents(true)` + `focusable: false`，绝不抢焦点、不改壁纸、不伪造系统崩溃，结束自动清理 DOM 与定时器。

---

## 🚀 快速开始

### 环境要求

| 项目 | 最低要求 |
|---|---|
| 操作系统 | Windows 10 / Windows 11（64 位） |
| Node.js | `>= 20.19`（仅源码运行与测试需要） |
| npm | `>= 9` |
| 磁盘空间 | 约 380 MB（含 Electron 运行时） |

### 源码运行

```bash
# 1. 克隆仓库
git clone https://github.com/kingofbuilding/deskbuddy.git
cd deskbuddy

# 2. 安装依赖
npm install

# 3. 启动「别摸鱼 · NoSlacking」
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
| `npm run verify` | 一键全量验收（单元 + DOM 集成 + 真机冒烟 + 端到端流程） |
| `npm run test:e2e` | 仅运行真实 Electron 端到端流程测试 |
| `npm run icons` | 从源 PNG 素材重新生成托盘图标与六态预览表 |
| `npm run preview` | 导出全屏特效实景截图并检查透明度与清理状态 |
| `node scripts/package-portable.js` | 从本地 Electron 运行时组装 `NoSlacking.exe` 免安装便携版 |

---

## 🎮 怎么玩

### 鼠标、拖拽与快捷键

| 操作 | 效果 |
|---|---|
| **单击宠物** | 弹出 / 收起快捷菜单（连续快速戳 3 下 / 6 下触发隐藏彩蛋！） |
| **双击宠物** | 直接打开「今日任务」面板 |
| **右键宠物** | 直接打开「设置与督促」面板 |
| **左键按住拖动** | 自由摆放位置（按角色轮廓贴合工作区并自动记住） |
| **拖入文件 / 文字** | 直接拖到鱼鱼身上，自动生成今日待办任务 |
| **`Ctrl + Alt + H`** | **老板键**：一键隐身 / 唤醒桌宠并立即隐藏特效 |
| **`Ctrl + Alt + P`** | 全局一键找回桌宠（复原 100% 大小与默认位置） |
| **`Esc`** | 关闭快捷菜单、关闭面板或让主动来访的鱼鱼退回原位 |

### 30 秒完整体验动线

1. **快速建待办**：双击鱼鱼打开任务面板（或直接把桌面文件拖到鱼鱼身上），可选截止时间一键添加，双击标题随时修改。
2. **单条任务开专注**：点击某条任务右侧的 `▶` 按钮，直接绑定该任务开启 25 分钟专注，并在专注面板查看近 7 天趋势图。
3. **专注验收 & 撒花**：倒计时结束自动弹出提醒气泡，点击「我完成了」即刻撒花，全部完成触发专属烟花礼赞。
4. **配置防摸鱼**：右键鱼鱼 → 打开「游戏与娱乐督促」→ 点击 **「🔍 扫描运行中应用」** 一键点选即可防摸鱼。
5. **特效演示**：单击鱼鱼 → 选择「抓到你了」或「裂屏特效」，体验全屏穿透演出。

---

## 🏗 架构与设计

### 模块拓扑与单向数据流

采用 **单一真相源（Single Source of Truth）** 架构：宠物主窗口是唯一的状态持有者与计时驱动器，所有子面板只是无状态远程视图；所有文件系统读写、原生窗口控制与活动采样严格收口在主进程模块化服务中。

```mermaid
flowchart LR
    subgraph Main["Electron 主进程 (src/main/)"]
        Entry["main.js<br/>生命周期 · 快捷键 · 编排"]
        IPC["ipc-handlers.js<br/>白名单路由与参数校验"]
        Storage["storage.js<br/>原子写入与损坏自愈"]
        WinMgr["pet-window.js & pet-visits.js<br/>窗口管理与全屏走位"]
        Tray["tray.js<br/>托盘菜单与快捷找回"]
        Activity["activity-service.js & windows-activity.js<br/>空闲采样 · 应用扫描 · 受限操作"]
        FxWin["effects-window.js<br/>全屏穿透覆盖层"]
    end

    subgraph Bridge["安全隔离桥 (src/preload/)"]
        Preload["preload.js<br/>contextIsolation + sandbox"]
        FxPreload["overlay-preload.js"]
    end

    subgraph Renderer["渲染进程 (src/renderer/)"]
        Core["core/app-state.js<br/>纯函数 Reducer (可 Node 直测)"]
        PetCtrl["app.js (宠物主控)<br/>Tick · 风铃音效 · 彩蛋 · 落盘"]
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
    Activity -- "activity/sample & list_apps" --> PetCtrl
```

### 项目目录结构

```text
noslacking/
├── package.json
├── README.md
├── src/
│   ├── main/                       # Electron 主进程（唯一可访问文件系统与原生能力）
│   │   ├── main.js                 # 生命周期、单实例锁、全局快捷键与服务编排
│   │   ├── constants.js            # 品牌常量与受保护系统进程名单
│   │   ├── ipc-handlers.js         # 白名单 IPC 通道注册与参数校验
│   │   ├── pet-window.js           # 桌宠 / 四大面板 / 任务栏窗口与缩放夹取
│   │   ├── pet-visits.js           # 跨显示器游走与主动来访动画
│   │   ├── effects-window.js       # 全屏透明点击穿透覆盖层管理
│   │   ├── tray.js                 # 系统托盘菜单与桌面找回快捷方式
│   │   ├── storage.js              # 原子读写、单文件按需加载与损坏备份恢复
│   │   ├── activity-service.js     # 空闲采样、应用扫描、娱乐督促与 Escape 退场
│   │   ├── windows-activity.js     # 受限 PowerShell 守护进程通信客户端
│   │   ├── windows-activity.ps1    # 进程采样、运行窗口扫描与校验后窗口操作
│   │   └── selftest.js             # 真机应用内自检（npm run smoke）
│   ├── preload/
│   │   ├── preload.js              # 主渲染层白名单桥接
│   │   └── overlay-preload.js      # 全屏覆盖层最小桥接
│   └── renderer/                   # 界面、动效与纯逻辑核心
│       ├── index.html              # 宠物窗口与四大子面板统一模板
│       ├── styles.css              # 主题样式、动画与趋势图样式
│       ├── app.js                  # 宠物主控（含彩蛋与拖放）& 面板控制器
│       ├── ui.js                   # 宠物窗口增量视图渲染
│       ├── panels.js               # 任务 / 专注（含 7 日趋势）/ 设置 / 陪伴视图
│       ├── pet-life.js             # 眨眼、歪头、挥手、走路帧调度
│       ├── pet-performance.js      # 本体演出与手部锚点实时追踪
│       ├── pet-input.js            # 基于 Canvas Alpha 的像素级点击穿透
│       ├── effects.js              # 窗口内特效与兜底控制
│       ├── effects-overlay.*       # 全屏覆盖层页面、样式与渲染脚本
│       ├── glass-fracture.js       # 程序化玻璃径向断口与碎屑生成器
│       ├── audio.js                # 零外部文件的 WebAudio 风铃/木琴合成器
│       ├── taskbar.*               # 独立任务栏蓝鲸找回控制台
│       ├── core/                   # 零 DOM / 零 Electron 依赖的纯逻辑层
│       │   ├── app-state.js        # 核心 Reducer、连戳彩蛋与会话恢复 hydrate
│       │   ├── timers.js           # 绝对时间专注与休息计时引擎
│       │   ├── pet-state.js        # 带优先级与独占锁的宠物状态机
│       │   ├── reminder-queue.js   # 单一去重防轰炸提醒队列
│       │   ├── initiative.js       # 喝水、久坐与娱乐督促策略
│       │   ├── tasks.js            # 任务增删改、批量清理与截止时间状态
│       │   ├── settings.js         # 设置归一化与越界夹取
│       │   ├── stats.js            # 按日聚合统计、连续天数与近 7 天趋势
│       │   ├── copy.js             # 台词、冷笑话、夸夸与摸头彩蛋库
│       │   └── util.js             # 通用格式化与时间工具
│       └── assets/                 # 轻量化高清鲸鱼娘 PNG、巨型砍刀 SVG 与托盘图标
├── test/                           # node:test 单元测试、回归测试与 jsdom DOM 集成测试
├── scripts/                        # 启动器、便携打包、图标生成与全量验收脚本
├── docs/                           # 预览图、角色美术说明与自动验收报告
└── submission/                     # 图文使用教程与创作说明
```

---

## 🔒 隐私与安全设计

| 维度 | 实现保障 |
|---|---|
| **进程沙箱与隔离** | 所有窗口启用 `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false` |
| **最小暴露 Preload** | 渲染进程无 `fs` / `child_process` 权限，仅通过白名单 IPC 访问固定数据与固定能力 |
| **严格内容安全策略** | CSP 锁定 `default-src 'none'; connect-src 'none'`，禁止远程脚本与任意网络请求 |
| **零云端零采集** | **不联网、不接入账号或遥测**；扫描运行应用与前台监测均**只读 `.exe` 进程名**，绝不读取窗口标题、网页正文或键盘输入 |
| **透明的本地数据** | 数据原子写入本地 `userData` 目录（`tasks.json` / `settings.json` / `session.json`），损坏自动备份自愈 |
| **受限窗口操作** | 系统进程硬编码保护；关闭娱乐窗口前必须弹窗二次确认，仅发送正常 `WM_CLOSE` 消息 |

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
| **纯逻辑单元测试** | 工具函数、设置归一化、任务增删改与批量清理、绝对计时、状态机独占锁、防轰炸队列、7 日统计趋势与全桌面游走 |
| **回归与新特性测试** | 存储损坏不重复叠加、统计重启恢复、专注结束不被闲聊吞掉、回家途中高优先级抢占、连戳彩蛋与任务编辑/清理 |
| **真实 DOM 集成测试（jsdom）** | 完整加载 `index.html` 与全部脚本：点击/拖拽/拖放建任务、双击原地编辑、单条一键专注、7 日趋势图、运行应用扫描、覆盖层锚点与清理 |
| **真机冒烟与端到端（Electron）** | 透明像素比例、置顶无边框、多屏覆盖层穿透清理、重启恢复、专注闭环、休息防轰炸与任务栏找回 |

---

## 🗺 路线图 (Roadmap)

- [x] 模块化主进程架构与全量 Bug 修复
- [x] 单条任务一键专注、截止时间快捷选择、双击编辑与清空已完成
- [x] 近 7 天专注与任务完成趋势图
- [x] 一键扫描运行中应用 & 预设名单包
- [x] 全局老板键 `Ctrl+Alt+H`、连戳彩蛋与拖放文件/文字建任务
- [x] 角色 PNG 体积优化（瘦身近 80%）与柔和风铃音效升级
- [ ] **可选本地 / 云端 LLM 对话接入**：让鱼鱼结合当前任务实时吐槽与鼓励
- [ ] **多皮肤与自定义角色包**：支持一键切换不同二次元桌宠主题
- [ ] **标准安装程序与自动更新**：集成 `electron-builder` + GitHub Actions 自动构建 Release

---

## 📄 开源协议

本项目基于 [MIT License](package.json) 开源，欢迎 Star、Fork 与提交 Pull Request！
