# 🌤️ 智能天气AI助手

基于 **ReAct Agent 架构**的现代化天气查询系统，集成了 **Model Context Protocol (MCP)**、**流式AI响应** 和 **Markdown渲染**。

## ✨ 核心特性

### 🤖 **ReAct Agent 架构**

- **多步推理**：AI分析 → 工具选择 → 数据获取 → 智能回答
- **上下文理解**：记住对话历史，支持连续对话
- **流式响应**：实时显示AI思考和生成过程

### 🛠️ **MCP工具生态**

- **8个专业工具**：当前天气、预报、历史数据、城市对比等
- **SQLite数据库**：17个城市的模拟天气数据
- **工具编排**：智能选择最合适的工具组合

### 🎨 **现代化UI**

- **Markdown渲染**：支持表格、代码块、列表等丰富格式
- **流式显示**：类似ChatGPT的逐字生成效果
- **响应式设计**：支持桌面和移动端

## 🏗️ 架构设计

```
用户查询 → AI分析意图 → 选择MCP工具 → 执行获取数据 → AI生成回答 → 流式输出
    ↑                                                           ↓
    └─────────────── 对话历史维护 ←─────────────────────────────────┘
```

### 核心组件

- **`ai-service.ts`** - ReAct Agent核心逻辑，DeepSeek API集成
- **`mcp-server.ts`** - MCP工具服务器，8个天气查询工具
- **`server.ts`** - Express服务器，SSE流式API
- **`sqlite-database.ts`** - SQLite数据库操作
- **`index.html`** - React前端，Markdown渲染

## 🚀 快速开始

### 1. 环境准备

```bash
# Node.js >= 18
node --version

# 安装 pnpm
npm install -g pnpm
```

### 2. 项目设置

```bash
# 克隆项目
git clone <your-repo-url>
cd mcp-demo

# 安装依赖 (会自动构建和初始化数据库)
pnpm install
```

### 3. 配置API密钥

创建 `.env` 文件：

```env
DEEPSEEK_API_KEY=your_deepseek_api_key_here
PORT=3000
```

> 💡 **获取API密钥**：访问 [DeepSeek官网](https://platform.deepseek.com/) 注册并获取API Key

### 4. 启动服务

```bash
# 开发模式 (自动重启)
pnpm dev

# 生产模式
pnpm start
```

访问：**http://localhost:3000**

## 📚 可用工具

| 工具名称                      | 功能描述           | 参数                               |
| ----------------------------- | ------------------ | ---------------------------------- |
| `get_current_weather`         | 获取当前天气       | `city`: 城市名                     |
| `get_weather_forecast`        | 天气预报           | `city`: 城市名, `days`: 天数(1-30) |
| `get_historical_weather`      | 历史天气           | `city`: 城市名, `days`: 天数(1-7)  |
| `compare_cities_weather`      | 城市天气对比       | `cities`: 城市数组                 |
| `get_outdoor_activity_cities` | 适合户外活动的城市 | 无参数                             |
| `find_cities_by_weather`      | 按天气条件找城市   | `condition`: 天气条件              |
| `find_cities_by_temperature`  | 按温度范围找城市   | `minTemp`, `maxTemp`: 温度范围     |
| `get_available_cities`        | 获取支持的城市列表 | 无参数                             |

## 🌍 Mock 数据城市

**17个主要城市**：北京、上海、广州、深圳、杭州、南京、武汉、成都、重庆、西安、青岛、大连、厦门、三亚、哈尔滨、长春、天津

## 💬 使用示例

### 基础查询

```
用户：北京今天天气怎么样？
AI：🌧️ 根据最新数据，北京当前18.9°C，小雨...
```

### 对比分析

```
用户：对比一下北京和上海的天气
AI：📊 北京vs上海天气对比：
| 城市 | 温度 | 天气 | 湿度 |
|------|------|------|------|
| 北京 | 18.9°C | 小雨 | 39% |
| 上海 | 25.3°C | 多云 | 62% |
```

### 智能推荐

```
用户：哪个城市适合户外运动？
AI：🏃‍♂️ 推荐以下城市：
- **深圳**: 26°C，晴朗，微风
- **厦门**: 24°C，多云，适宜
```

### 连续对话

```
用户：北京明天天气
AI：明天北京多云转晴，20-28°C...

用户：需要带伞吗？  // AI会理解这是问北京
AI：根据明天北京的天气预报，降水概率很低...
```

## 🔧 开发脚本

```bash
# 构建项目
pnpm build

# 类型检查
pnpm type-check

# 代码格式化
pnpm format

# 清理构建文件
pnpm clean

# 重新初始化数据库
pnpm init-db
```

## 📁 项目结构

```
mcp-demo/
├── src/
│   ├── ai-service.ts      # ReAct Agent核心
│   ├── server.ts          # Express服务器
│   ├── mcp-server.ts      # MCP工具服务器
│   ├── sqlite-database.ts # 数据库操作
│   ├── init-db.ts         # 数据初始化
│   └── database.ts        # 数据库接口
├── public/
│   └── index.html         # React前端
├── dist/                  # 构建输出
├── weather.db            # SQLite数据库
├── package.json
├── tsconfig.json
└── .env                  # 环境变量
```

## 🎯 技术栈

### 后端

- **TypeScript** - 类型安全
- **Express.js** - Web框架
- **Model Context Protocol** - 工具协议
- **SQLite + better-sqlite3** - 数据库
- **DeepSeek API** - AI推理
- **Server-Sent Events** - 流式响应

### 前端

- **React 18** - UI框架
- **Marked.js** - Markdown渲染
- **原生CSS** - 样式设计
- **Fetch API** - HTTP请求

## 🔄 工作流程

1. **用户输入** → 前端发送到 `/api/chat/stream`
2. **AI分析** → DeepSeek分析意图，选择MCP工具
3. **工具执行** → 调用相应的天气查询工具
4. **数据获取** → 从SQLite数据库获取天气信息
5. **AI生成** → 基于数据生成智能回答
6. **流式输出** → 通过SSE实时推送到前端
7. **Markdown渲染** → 前端渲染为美观格式

## 🚨 注意事项

1. **API密钥**：需要有效的DeepSeek API Key
2. **数据库**：首次运行会自动创建并初始化
3. **端口**：默认3000端口，可通过环境变量修改
4. **网络**：需要访问DeepSeek API服务
