import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import axios from 'axios'

// 定义接口类型
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
  timestamp: string
  isSystemMessage?: boolean
}

export interface AIResponse {
  success: boolean
  response?: string
  error?: string
}

// 流式输出事件类型
export interface StreamEvent {
  type: 'status' | 'tool_start' | 'tool_end' | 'tool_thinking' | 'content' | 'done' | 'error'
  data: any
  timestamp: string
}

// 流式输出回调类型
export type StreamCallback = (event: StreamEvent) => void

export interface MCPTool {
  name: string
  description: string
  inputSchema: any
}

export interface ToolCall {
  name: string
  arguments: any
}

export interface ToolResult {
  tool: string
  result: string
  error?: string
}

/**
 * 智能天气AI助手 - 使用多轮AI分析的现代Agent架构
 *
 * 架构流程：
 * 1. 工具选择Agent：分析用户意图，选择合适的MCP工具
 * 2. 工具执行：执行选定的工具获取数据
 * 3. 响应生成Agent：基于工具结果和对话历史生成智能回答
 */
export class IntelligentWeatherAI {
  private client: Client | null = null
  private deepseekApiKey: string
  private deepseekApiUrl: string = 'https://api.deepseek.com/v1/chat/completions'
  private availableTools: MCPTool[] = []

  constructor(apiKey?: string) {
    this.deepseekApiKey = apiKey || process.env.DEEPSEEK_API_KEY || ''
    if (!this.deepseekApiKey) {
      throw new Error('DeepSeek API Key not set')
    }
  }

  // 连接到 MCP 服务器并获取工具列表
  async initialize(): Promise<void> {
    try {
      const transport = new StdioClientTransport({
        command: 'node',
        args: ['dist/mcp-server.js'],
      })

      this.client = new Client({
        name: 'intelligent-weather-ai',
        version: '2.0.0',
      })

      await this.client.connect(transport)
      console.log('✅ 已连接到天气 MCP 服务器')

      // 获取可用工具列表
      await this.loadAvailableTools()
    } catch (error) {
      console.error('❌ 初始化失败:', error)
      throw error
    }
  }

  // 加载可用的MCP工具
  private async loadAvailableTools(): Promise<void> {
    if (!this.client) {
      throw new Error('MCP 客户端未连接')
    }

    try {
      const tools = await this.client.listTools()
      this.availableTools = tools.tools.map(tool => ({
        name: tool.name,
        description: tool.description || '',
        inputSchema: tool.inputSchema,
      }))

      console.log(`📋 已加载 ${this.availableTools.length} 个可用工具:`)
      this.availableTools.forEach(tool => {
        console.log(`  - ${tool.name}: ${tool.description}`)
      })
    } catch (error) {
      console.error('❌ 加载工具列表失败:', error)
      throw error
    }
  }

  // 第一轮：AI分析用户意图，选择合适的工具（流式版本）
  private async analyzeAndSelectToolsStream(
    userQuery: string,
    conversationContext?: ChatMessage[],
    callback?: StreamCallback,
  ): Promise<ToolCall[]> {
    // 构建对话上下文
    let contextText = ''
    if (conversationContext && conversationContext.length > 1) {
      const recentMessages = conversationContext.slice(-5) // 取最近5条消息作为上下文
      contextText = `
对话上下文：
${recentMessages
  .filter(msg => !msg.isSystemMessage)
  .map(msg => `${msg.role}: ${msg.content}`)
  .join('\n')}
`
    }

    const analysisPrompt = `你是一个专业的工具选择助手。用户询问天气相关问题，你需要选择合适的MCP工具来获取真实数据。

可用工具：
${this.availableTools
  .map(
    tool => `
- ${tool.name}: ${tool.description}
  参数: ${JSON.stringify(tool.inputSchema, null, 2)}
`,
  )
  .join('\n')}

${contextText}

当前用户问题："${userQuery}"

分析规则：
1. 如果问当前天气 → 使用 get_current_weather
2. 如果问天气预报/未来天气 → 使用 get_weather_forecast  
3. 如果问历史天气 → 使用 get_historical_weather
4. 如果要对比多个城市 → 使用 compare_cities_weather
5. 如果问适合户外活动的城市 → 使用 get_outdoor_activity_cities
6. 如果按天气条件找城市 → 使用 find_cities_by_weather
7. 如果按温度范围找城市 → 使用 find_cities_by_temperature
8. 如果要城市列表 → 使用 get_available_cities

**重要：根据对话上下文推断城市信息！**
- 如果用户之前提到了某个城市，现在问"需要"、"明天呢"、"预报"等，应该继续使用该城市
- 例如：用户先问"北京今天天气"，然后问"需要"，应该理解为需要北京的更多信息（如预报）

IMPORTANT: 必须返回JSON格式的工具调用数组，不要添加任何解释文字！

示例1 - 用户问"北京今天天气"：
[{"name": "get_current_weather", "arguments": {"city": "北京"}}]

示例2 - 用户先问过"北京今天天气"，现在问"需要"：
[{"name": "get_weather_forecast", "arguments": {"city": "北京", "days": 7}}]

示例3 - 用户问"对比北京上海未来7天天气"：
[{"name": "get_weather_forecast", "arguments": {"city": "北京", "days": 7}}, {"name": "get_weather_forecast", "arguments": {"city": "上海", "days": 7}}]

现在分析用户问题并返回JSON：`

    try {
      if (callback) {
        callback({
          type: 'status',
          data: { message: '🤖 正在向 AI 发送分析请求...' },
          timestamp: new Date().toISOString(),
        })
      }

      const response = await this.callDeepSeekAPIStreamWithCallback(
        [
          {
            role: 'user',
            content: analysisPrompt,
          },
        ],
        callback,
      )

      // 尝试解析JSON响应
      console.log('🔍 DeepSeek API 原始响应:', response)

      // 清理响应内容，移除可能的markdown代码块
      let cleanResponse = response.trim()

      // 移除 markdown 代码块标记
      cleanResponse = cleanResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '')
      cleanResponse = cleanResponse.replace(/^```\s*/, '').replace(/\s*```$/, '')

      console.log('🧹 清理后的响应:', cleanResponse)

      // 尝试多种JSON解析方式
      let toolCalls: ToolCall[] = []

      // 方式1: 直接解析清理后的响应为JSON
      try {
        toolCalls = JSON.parse(cleanResponse)
        if (Array.isArray(toolCalls) && toolCalls.length > 0) {
          console.log('✅ 直接解析成功，AI选择的工具:', toolCalls)
          return toolCalls
        }
      } catch (e) {
        console.log('❌ 直接解析失败，尝试其他方式')
      }

      // 方式2: 查找JSON数组
      const jsonMatch = cleanResponse.match(/\[[\s\S]*?\]/)
      if (jsonMatch) {
        try {
          toolCalls = JSON.parse(jsonMatch[0])
          if (Array.isArray(toolCalls) && toolCalls.length > 0) {
            console.log('✅ 模式匹配解析成功，AI选择的工具:', toolCalls)
            return toolCalls
          }
        } catch (e) {
          console.error('❌ JSON数组解析失败:', e)
        }
      }

      // 方式3: 查找单个工具调用对象
      const objectMatch = cleanResponse.match(/\{[\s\S]*?\}/)
      if (objectMatch) {
        try {
          const singleTool = JSON.parse(objectMatch[0])
          if (singleTool.name && singleTool.arguments) {
            console.log('✅ 单对象解析成功，AI选择的工具:', [singleTool])
            return [singleTool]
          }
        } catch (e) {
          console.error('❌ 单对象JSON解析失败:', e)
        }
      }

      console.log('⚠️  所有解析方式都失败')
      console.log('📄 完整响应内容:', response)
      throw new Error(`AI工具选择失败：无法解析响应内容 - ${response}`)
    } catch (error) {
      console.error('❌ 工具选择失败:', error)
      throw error
    }
  }

  // 流式工具执行方法
  private async executeToolsStream(toolCalls: ToolCall[], callback: StreamCallback): Promise<ToolResult[]> {
    const results: ToolResult[] = []

    for (const toolCall of toolCalls) {
      callback({
        type: 'tool_start',
        data: {
          tool: toolCall.name,
          arguments: toolCall.arguments,
          message: `🛠️ 正在执行工具: ${toolCall.name}`,
        },
        timestamp: new Date().toISOString(),
      })

      try {
        console.log(`🛠️ 执行工具: ${toolCall.name}，参数:`, toolCall.arguments)

        if (!this.client) {
          throw new Error('MCP client 未初始化')
        }

        const result = await this.client.callTool({
          name: toolCall.name,
          arguments: toolCall.arguments || {},
        })

        const resultText = (result.content as any[]).map((item: any) => item.text || '').join('\n')

        results.push({
          tool: toolCall.name,
          result: resultText,
        })

        callback({
          type: 'tool_end',
          data: {
            tool: toolCall.name,
            success: true,
            message: `✅ 工具 ${toolCall.name} 执行成功`,
          },
          timestamp: new Date().toISOString(),
        })

        console.log(`✅ 工具 ${toolCall.name} 执行成功`)
      } catch (error) {
        console.error(`❌ 工具 ${toolCall.name} 执行失败:`, error)

        results.push({
          tool: toolCall.name,
          result: '',
          error: `执行失败: ${error}`,
        })

        callback({
          type: 'tool_end',
          data: {
            tool: toolCall.name,
            success: false,
            error: `执行失败: ${error}`,
            message: `❌ 工具 ${toolCall.name} 执行失败`,
          },
          timestamp: new Date().toISOString(),
        })
      }
    }

    return results
  }

  // 第二轮：执行选定的工具
  private async executeTools(toolCalls: ToolCall[]): Promise<ToolResult[]> {
    if (!this.client) {
      throw new Error('MCP 客户端未连接')
    }

    const results: ToolResult[] = []

    for (const toolCall of toolCalls) {
      try {
        console.log(`🛠️  执行工具: ${toolCall.name}，参数:`, toolCall.arguments)

        const result = await this.client.callTool({
          name: toolCall.name,
          arguments: toolCall.arguments,
        })

        const resultText = (result.content as any[]).map((c: any) => c.text).join('\n')

        results.push({
          tool: toolCall.name,
          result: resultText,
        })

        console.log(`✅ 工具 ${toolCall.name} 执行成功`)
      } catch (error) {
        console.error(`❌ 工具 ${toolCall.name} 执行失败:`, error)
        results.push({
          tool: toolCall.name,
          result: '',
          error: `执行失败: ${error}`,
        })
      }
    }

    return results
  }

  // 流式响应生成方法
  private async generateIntelligentResponseStream(
    userQuery: string,
    toolResults: ToolResult[],
    messages: ChatMessage[],
    callback: StreamCallback,
  ): Promise<void> {
    const conversationHistory = messages
      .filter(msg => !msg.isSystemMessage)
      .slice(-6) // 保留最近6轮对话
      .map(msg => `${msg.role}: ${msg.content}`)
      .join('\n')

    const toolResultsText = toolResults
      .map(result => {
        if (result.error) {
          return `工具 ${result.tool} 执行失败: ${result.error}`
        }
        return `工具 ${result.tool} 的结果:\n${result.result}`
      })
      .join('\n\n')

    const responsePrompt = `你是一个专业的天气助手，能够基于天气数据为用户提供有用的建议和分析。

对话历史：
${conversationHistory}

工具执行结果：
${toolResultsText}

用户当前问题：${userQuery}

请基于工具结果和对话历史，生成一个有用、友好、专业的回答。要求：
1. 用友好、专业的语调回答
2. 基于提供的天气数据给出实用建议  
3. 如果涉及出行建议，考虑天气、温度、降水等因素
4. 用表情符号让回答更生动
5. 如果数据不足，诚实告知并建议用户提供更多信息
6. 保持对话的连贯性，记住之前的对话内容

现在请生成回答：`

    try {
      const startTime = Date.now()
      console.log('🚀 开始调用 DeepSeek API (回答生成阶段)...')

      // 调用 DeepSeek API 获取流式响应
      const response = await axios.post(
        this.deepseekApiUrl,
        {
          model: 'deepseek-chat',
          messages: [{ role: 'user', content: responsePrompt }],
          stream: true,
          temperature: 0.7,
          max_tokens: 1000,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.deepseekApiKey}`,
          },
          responseType: 'stream',
          timeout: 30000, // 30秒超时
        },
      )

      let fullResponse = ''
      let buffer = '' // 用于缓存不完整的数据

      response.data.on('data', (chunk: Buffer) => {
        buffer += chunk.toString()
        const lines = buffer.split('\n')

        // 保留最后一行（可能不完整）
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmedLine = line.trim()

          // 跳过空行和 keep-alive 注释
          if (!trimmedLine || trimmedLine.startsWith(': keep-alive') || trimmedLine.startsWith(':')) {
            continue
          }

          if (trimmedLine.startsWith('data: ')) {
            const data = trimmedLine.slice(6).trim()

            if (data === '[DONE]') {
              return
            }

            // 跳过空的 data 行
            if (!data) {
              continue
            }

            try {
              const parsed = JSON.parse(data)
              const content = parsed.choices?.[0]?.delta?.content

              if (content) {
                fullResponse += content
                callback({
                  type: 'content',
                  data: { content, fullContent: fullResponse },
                  timestamp: new Date().toISOString(),
                })
              }
            } catch (e) {
              console.warn('解析回答生成 SSE 数据失败:', data, e)
            }
          }
        }
      })

      return new Promise((resolve, reject) => {
        response.data.on('end', () => {
          const duration = Date.now() - startTime
          console.log(`🔧 AI生成的完整回答 (耗时: ${duration}ms):`, fullResponse)
          resolve()
        })

        response.data.on('error', (error: any) => {
          console.error('❌ 流式响应错误:', error)
          callback({
            type: 'error',
            data: { error: `生成回答时出错: ${error}` },
            timestamp: new Date().toISOString(),
          })
          reject(error)
        })
      })
    } catch (error) {
      console.error('❌ 生成智能回答失败:', error)
      callback({
        type: 'error',
        data: { error: `生成回答失败: ${error}` },
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  // 第三轮：基于工具结果和对话历史生成智能回答
  private async generateIntelligentResponse(
    userQuery: string,
    toolResults: ToolResult[],
    chatHistory: ChatMessage[],
  ): Promise<string> {
    // 检查是否有实际的天气数据
    const hasActualData = toolResults.some(
      result =>
        !result.error && result.result && result.result.length > 0 && !result.result.includes('可查询天气的城市列表'),
    )

    // 构建上下文，包含对话历史和工具结果
    const contextMessages = [
      ...chatHistory,
      {
        role: 'user' as const,
        content: `当前时间是${new Date().toLocaleString()}，当前用户问题: ${userQuery}

工具执行结果:
${toolResults
  .map(
    result => `
工具: ${result.tool}
${result.error ? `错误: ${result.error}` : `结果: ${result.result}`}
`,
  )
  .join('\n')}

重要说明：
${
  hasActualData
    ? '✅ 已获取到真实天气数据，请基于实际数据回答用户问题。'
    : '❌ 未获取到实际天气数据，请告诉用户需要重新查询，不要编造任何天气信息！'
}

回答要求：
1. 只基于工具返回的真实数据进行回答
2. 如果没有获取到相关数据，诚实告知并提供帮助
3. 绝对不要编造或猜测天气信息
4. 保持友好和有用的语调

请为用户提供准确的回答：`,
      },
    ]

    // 使用流式API但不传递回调，直接获取完整响应
    return await this.callDeepSeekAPIStreamWithCallback(contextMessages)
  }

  // 流式调用 DeepSeek API（用于工具选择，带回调）
  private async callDeepSeekAPIStreamWithCallback(messages: any[], callback?: StreamCallback): Promise<string> {
    if (!this.deepseekApiKey) {
      throw new Error('DeepSeek API Key not set')
    }

    try {
      const startTime = Date.now()
      console.log('🚀 开始调用 DeepSeek API (工具选择阶段)...')

      const response = await axios.post(
        this.deepseekApiUrl,
        {
          model: 'deepseek-reasoner',
          messages: messages,
          temperature: 0.7,
          max_tokens: 1000,
          stream: true,
        },
        {
          headers: {
            Authorization: `Bearer ${this.deepseekApiKey}`,
            'Content-Type': 'application/json',
          },
          responseType: 'stream',
          timeout: 30000, // 30秒超时
        },
      )

      let fullResponse = ''
      let hasStarted = false
      let buffer = '' // 用于缓存不完整的数据

      return new Promise((resolve, reject) => {
        response.data.on('data', (chunk: Buffer) => {
          buffer += chunk.toString()
          const lines = buffer.split('\n')

          // 保留最后一行（可能不完整）
          buffer = lines.pop() || ''

          for (const line of lines) {
            const trimmedLine = line.trim()

            // 跳过空行和 keep-alive 注释
            if (!trimmedLine || trimmedLine.startsWith(': keep-alive') || trimmedLine.startsWith(':')) {
              continue
            }

            if (trimmedLine.startsWith('data: ')) {
              const data = trimmedLine.slice(6).trim()

              if (data === '[DONE]') {
                return
              }

              // 跳过空的 data 行
              if (!data) {
                continue
              }

              try {
                const parsed = JSON.parse(data)
                const content = parsed.choices?.[0]?.delta?.content

                if (content) {
                  if (!hasStarted && callback) {
                    hasStarted = true
                    callback({
                      type: 'status',
                      data: { message: '🧠 AI 开始分析，正在生成工具选择...' },
                      timestamp: new Date().toISOString(),
                    })
                  }
                  fullResponse += content

                  // 将工具选择阶段的思考过程也流式显示给前端
                  if (callback) {
                    callback({
                      type: 'tool_thinking',
                      data: { content, fullContent: fullResponse },
                      timestamp: new Date().toISOString(),
                    })
                  }
                }
              } catch (e) {
                console.warn('解析工具选择 SSE 数据失败:', data, e)
              }
            }
          }
        })

        response.data.on('end', () => {
          const duration = Date.now() - startTime
          console.log(`🔧 工具选择阶段完整响应 (耗时: ${duration}ms):`, fullResponse)
          if (callback) {
            callback({
              type: 'status',
              data: { message: '✅ AI 分析完成，正在解析工具选择...' },
              timestamp: new Date().toISOString(),
            })
          }
          // 如果没有收到任何内容，可能是网络问题或API问题
          if (!fullResponse.trim()) {
            reject(new Error('DeepSeek API 返回空响应，可能是网络问题或API限流'))
          } else {
            resolve(fullResponse)
          }
        })

        response.data.on('error', (error: any) => {
          console.error('❌ 工具选择流式响应错误:', error)
          if (callback) {
            callback({
              type: 'error',
              data: { error: `工具选择阶段出错: ${error}` },
              timestamp: new Date().toISOString(),
            })
          }
          reject(error)
        })
      })
    } catch (error) {
      console.error('DeepSeek API 流式调用失败:', error)
      throw error
    }
  }

  // 流式处理方法：智能多轮对话处理
  async processConversationStream(messages: ChatMessage[], callback: StreamCallback): Promise<void> {
    try {
      if (!this.client) {
        callback({
          type: 'status',
          data: { message: '🔌 正在初始化AI服务...' },
          timestamp: new Date().toISOString(),
        })
        await this.initialize()
      }

      // 获取最新的用户消息
      const latestUserMessage = messages.filter(msg => msg.role === 'user').pop()

      if (!latestUserMessage) {
        callback({
          type: 'error',
          data: { error: '未找到用户消息' },
          timestamp: new Date().toISOString(),
        })
        return
      }

      const userQuery = latestUserMessage.content

      callback({
        type: 'status',
        data: { message: `🔍 正在分析查询: ${userQuery}` },
        timestamp: new Date().toISOString(),
      })

      // 第一轮：AI分析并选择工具
      callback({
        type: 'status',
        data: { message: '📋 分析用户意图并选择工具...' },
        timestamp: new Date().toISOString(),
      })

      const toolCalls = await this.analyzeAndSelectToolsStream(userQuery, messages, callback)

      if (toolCalls.length === 0) {
        callback({
          type: 'status',
          data: { message: '❌ 未找到匹配的工具' },
          timestamp: new Date().toISOString(),
        })
        return
      }

      callback({
        type: 'status',
        data: { message: `🔧 已选择 ${toolCalls.length} 个工具进行执行` },
        timestamp: new Date().toISOString(),
      })

      // 第二轮：执行工具（带流式反馈）
      const toolResults = await this.executeToolsStream(toolCalls, callback)

      // 第三轮：生成智能回答（流式输出）
      callback({
        type: 'status',
        data: { message: '🧠 正在生成智能回答...' },
        timestamp: new Date().toISOString(),
      })

      await this.generateIntelligentResponseStream(userQuery, toolResults, messages, callback)

      callback({
        type: 'done',
        data: { message: '✅ 对话处理完成' },
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      console.error('❌ 流式对话处理失败:', error)
      callback({
        type: 'error',
        data: { error: `处理失败: ${error}` },
        timestamp: new Date().toISOString(),
      })
    }
  }

  // 主要处理方法：智能多轮对话处理
  async processConversation(messages: ChatMessage[]): Promise<AIResponse> {
    try {
      if (!this.client) {
        console.log('🔌 初始化AI服务')
        await this.initialize()
      }

      // 获取最新的用户消息
      const latestUserMessage = messages.filter(msg => msg.role === 'user').pop()

      if (!latestUserMessage) {
        return {
          success: false,
          error: '未找到用户消息',
        }
      }

      const userQuery = latestUserMessage.content
      console.log('🔍 开始处理用户查询:', userQuery)

      // 第一轮：AI分析并选择工具
      console.log('📋 第一轮：分析用户意图并选择工具')
      const toolCalls = await this.analyzeAndSelectToolsStream(userQuery, messages)
      console.log('🔧 AI选择的工具:', toolCalls)
      // 第二轮：执行工具
      console.log('⚙️  第二轮：执行选定的工具')
      const toolResults = await this.executeTools(toolCalls)
      console.log('🔧 AI执行工具的结果:', toolResults)
      // 第三轮：生成智能回答
      console.log('🧠 第三轮：生成智能回答')
      const intelligentResponse = await this.generateIntelligentResponse(userQuery, toolResults, messages)
      console.log('🔧 AI生成的回答:', intelligentResponse)
      console.log('✅ 智能对话处理完成')

      return {
        success: true,
        response: intelligentResponse,
      }
    } catch (error) {
      console.error('❌ 智能对话处理失败:', error)
      return {
        success: false,
        error: `处理失败: ${error}`,
      }
    }
  }

  // 关闭连接
  async close(): Promise<void> {
    if (this.client) {
      await this.client.close()
      this.client = null
      console.log('✅ 智能AI客户端连接已关闭')
    }
  }
}
