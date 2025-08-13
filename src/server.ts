import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import { ChatMessage, IntelligentWeatherAI } from './ai-service.js'
// 在 ES modules 中，需要手动构建 __dirname
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()

// 创建智能 AI 服务实例 (在 dotenv.config() 之后)
// 从环境变量或命令行参数获取 API Key
const deepseekApiKey = process.env.DEEPSEEK_API_KEY
console.log('Creating intelligent AI service with API key:', deepseekApiKey ? '***已设置***' : '未设置')
const intelligentAI = new IntelligentWeatherAI(deepseekApiKey)

const app = express()
const port = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use(express.static(path.join(__dirname, '../public')))

let aiServiceReady = false

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'Weather AI Service',
  })
})

// 流式对话 API - 使用 SSE
app.post('/api/chat/stream', async (req, res) => {
  try {
    const { messages } = req.body

    let chatMessages: ChatMessage[] = []

    if (messages && Array.isArray(messages)) {
      chatMessages = messages
      console.log(`📝 收到流式对话请求，共 ${chatMessages.length} 条消息`)
    } else {
      return res.status(400).json({
        success: false,
        error: '请提供有效的消息内容或对话历史',
      })
    }

    if (!aiServiceReady) {
      return res.status(503).json({
        success: false,
        error: 'AI 服务尚未就绪，请稍后重试',
      })
    }

    // 设置 SSE 头部
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
    })

    // 发送初始连接确认
    res.write(
      `data: ${JSON.stringify({ type: 'connected', data: { message: '🔗 连接已建立' }, timestamp: new Date().toISOString() })}\n\n`,
    )

    try {
      // 使用流式处理
      await intelligentAI.processConversationStream(chatMessages, event => {
        res.write(`data: ${JSON.stringify(event)}\n\n`)
      })
    } catch (error) {
      console.error('❌ 流式处理错误:', error)
      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          data: { error: `处理失败: ${error}` },
          timestamp: new Date().toISOString(),
        })}\n\n`,
      )
    }

    res.end()
  } catch (error) {
    console.error('❌ SSE API 错误:', error)
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: '服务器内部错误',
      })
    }
  }
  return
})

// 获取示例查询
app.get('/api/examples', (req, res) => {
  const examples = [
    '北京今天的天气怎么样？',
    '我想知道上海未来几天的天气预报',
    '帮我比较一下北京和上海的天气情况',
    '现在哪些城市适合户外运动？',
    '我想找温度比较舒适的城市，大概20多度的',
    '今天想出去玩，哪些地方是晴天？',
    '广州这几天的天气变化怎么样？',
    '明天去深圳出差，天气如何？需要带伞吗？',
    '成都和重庆，哪个更适合这周末去旅游？',
    '最近有台风吗？哪些城市在下雨？',
    '我在杭州，想知道今天适合晨跑吗？',
    '计划下周去三亚，天气会怎么样？',
  ]

  res.json({
    success: true,
    examples: examples,
  })
})

// 错误处理中间件
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('❌ 服务器错误:', err)
  res.status(500).json({
    success: false,
    error: '服务器内部错误',
  })
})

// 404 处理
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: '页面未找到',
  })
})

// 启动服务器
async function startServer() {
  try {
    console.log('🚀 正在启动天气 AI 服务器...')
    if (!deepseekApiKey) {
      throw new Error('DeepSeek API Key not set')
    }

    // 初始化智能 AI 服务（连接到 MCP）
    await intelligentAI.initialize()
    aiServiceReady = true

    app.listen(port, () => {
      console.log(`✅ 服务器已启动`)
      console.log(`🌐 访问地址: http://localhost:${port}`)
      console.log(`📡 API 端点: http://localhost:${port}/api`)
      console.log(`⏰ 启动时间: ${new Date().toLocaleString()}`)
      console.log(`🔧 环境: ${process.env.NODE_ENV || 'development'}`)
    })
  } catch (error) {
    console.error('❌ 服务器启动失败:', error)
    process.exit(1)
  }
}

// 优雅关闭
process.on('SIGINT', async () => {
  console.log('\n🛑 正在关闭服务器...')
  await intelligentAI.close()
  process.exit(0)
})

process.on('SIGTERM', async () => {
  console.log('\n🛑 正在关闭服务器...')
  await intelligentAI.close()
  process.exit(0)
})

startServer()
