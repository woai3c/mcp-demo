import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { Database } from './database.js'

// 创建数据库实例（不自动初始化）
const weatherDb = new Database('weather.db')

// 创建 MCP 服务器
const server = new McpServer({
  name: 'weather-server',
  version: '1.0.0',
})

// 获取当前天气工具
server.registerTool(
  'get_current_weather',
  {
    title: '获取当前天气',
    description: '获取指定城市的当前天气信息',
    inputSchema: {
      city: z.string().describe('城市名称，如：北京、上海、广州等'),
    },
  },
  async ({ city }) => {
    try {
      const weather = await weatherDb.getCurrentWeather(city)
      if (!weather) {
        return {
          content: [{ type: 'text', text: `未找到城市"${city}"的天气信息` }],
        }
      }

      const result = `${weather.city_name}当前天气:
🌡️ 温度: ${weather.temperature}°C
🌤️ 天气: ${weather.weather_condition}
💧 湿度: ${weather.humidity}%
🌪️ 风速: ${weather.wind_speed} km/h，${weather.wind_direction}
👁️ 能见度: ${weather.visibility} km
☀️ 紫外线指数: ${weather.uv_index}
🌧️ 降水量: ${weather.precipitation} mm
🗓️ 日期: ${weather.date}`

      return {
        content: [{ type: 'text', text: result }],
      }
    } catch (error) {
      return {
        content: [{ type: 'text', text: `获取天气信息失败: ${error}` }],
      }
    }
  },
)

// 获取天气预报工具
server.registerTool(
  'get_weather_forecast',
  {
    title: '获取天气预报',
    description: '获取指定城市未来几天的天气预报',
    inputSchema: {
      city: z.string().describe('城市名称'),
      days: z.number().optional().describe('预报天数，默认7天'),
    },
  },
  async ({ city, days = 7 }) => {
    try {
      const forecast = await weatherDb.getWeatherForecast(city, days)
      if (forecast.length === 0) {
        return {
          content: [{ type: 'text', text: `未找到城市"${city}"的天气预报` }],
        }
      }

      let result = `${forecast[0]?.city_name || '未知城市'}未来${days}天天气预报:\n\n`
      forecast.forEach((day, index) => {
        result += `📅 ${day.forecast_date}:
🌡️ 温度: ${day.min_temperature}°C ~ ${day.max_temperature}°C
🌤️ 天气: ${day.weather_condition}
🌧️ 降水概率: ${day.precipitation_probability}%
🌪️ 风速: ${day.wind_speed} km/h
${index < forecast.length - 1 ? '\n' : ''}`
      })

      return {
        content: [{ type: 'text', text: result }],
      }
    } catch (error) {
      return {
        content: [{ type: 'text', text: `获取天气预报失败: ${error}` }],
      }
    }
  },
)

// 获取历史天气工具
server.registerTool(
  'get_historical_weather',
  {
    title: '获取历史天气',
    description: '获取指定城市最近几天的历史天气数据',
    inputSchema: {
      city: z.string().describe('城市名称'),
      days: z.number().optional().describe('历史天数，默认7天'),
    },
  },
  async ({ city, days = 7 }) => {
    try {
      const history = await weatherDb.getHistoricalWeather(city, days)
      if (history.length === 0) {
        return {
          content: [{ type: 'text', text: `未找到城市"${city}"的历史天气数据` }],
        }
      }

      let result = `${history[0]?.city_name || '未知城市'}最近${days}天历史天气:\n\n`
      history.forEach((day, index) => {
        result += `📅 ${day.date}:
🌡️ 温度: ${day.temperature}°C
🌤️ 天气: ${day.weather_condition}
💧 湿度: ${day.humidity}%
🌪️ 风速: ${day.wind_speed} km/h
🌧️ 降水量: ${day.precipitation} mm
${index < history.length - 1 ? '\n' : ''}`
      })

      return {
        content: [{ type: 'text', text: result }],
      }
    } catch (error) {
      return {
        content: [{ type: 'text', text: `获取历史天气失败: ${error}` }],
      }
    }
  },
)

// 比较多个城市天气工具
server.registerTool(
  'compare_cities_weather',
  {
    title: '比较城市天气',
    description: '比较多个城市的当前天气情况',
    inputSchema: {
      cities: z.array(z.string()).describe('城市名称列表，如：["北京", "上海", "广州"]'),
    },
  },
  async ({ cities }) => {
    try {
      const weatherData = await weatherDb.compareCurrentWeather(cities)
      if (weatherData.length === 0) {
        return {
          content: [{ type: 'text', text: `未找到指定城市的天气信息` }],
        }
      }

      let result = `🌍 城市天气对比:\n\n`
      weatherData.forEach((weather, index) => {
        result += `📍 ${weather.city_name}:
🌡️ 温度: ${weather.temperature}°C
🌤️ 天气: ${weather.weather_condition}
💧 湿度: ${weather.humidity}%
🌪️ 风速: ${weather.wind_speed} km/h
${index < weatherData.length - 1 ? '\n' : ''}`
      })

      return {
        content: [{ type: 'text', text: result }],
      }
    } catch (error) {
      return {
        content: [{ type: 'text', text: `比较城市天气失败: ${error}` }],
      }
    }
  },
)

// 获取适合户外活动的城市工具
server.registerTool(
  'get_outdoor_activity_cities',
  {
    title: '获取适合户外活动的城市',
    description: '找出当前适合户外活动的城市（晴天/多云，温度适宜，风速较小，无降水）',
    inputSchema: {},
  },
  async () => {
    try {
      const cities = await weatherDb.getCitiesForOutdoorActivities()
      if (cities.length === 0) {
        return {
          content: [{ type: 'text', text: `今天没有特别适合户外活动的城市` }],
        }
      }

      let result = `🏃‍♂️ 今天适合户外活动的城市:\n\n`
      cities.forEach((city, index) => {
        result += `📍 ${city.city_name}:
🌡️ 温度: ${city.temperature}°C
🌤️ 天气: ${city.weather_condition}
🌪️ 风速: ${city.wind_speed} km/h
💧 湿度: ${city.humidity}%
${index < cities.length - 1 ? '\n' : ''}`
      })

      return {
        content: [{ type: 'text', text: result }],
      }
    } catch (error) {
      return {
        content: [{ type: 'text', text: `获取户外活动城市失败: ${error}` }],
      }
    }
  },
)

// 根据天气条件查找城市工具
server.registerTool(
  'find_cities_by_weather',
  {
    title: '根据天气条件查找城市',
    description: '根据指定的天气条件（如晴天、雨天等）查找城市',
    inputSchema: {
      condition: z.string().describe('天气条件，如：晴天、雨天、雪天等'),
    },
  },
  async ({ condition }) => {
    try {
      const cities = await weatherDb.getCitiesByWeatherCondition(condition)
      if (cities.length === 0) {
        return {
          content: [{ type: 'text', text: `今天没有城市出现"${condition}"天气` }],
        }
      }

      let result = `🔍 今天天气为"${condition}"的城市:\n\n`
      cities.forEach((city, index) => {
        result += `📍 ${city.city_name}:
🌡️ 温度: ${city.temperature}°C
🌤️ 天气: ${city.weather_condition}
💧 湿度: ${city.humidity}%
🌪️ 风速: ${city.wind_speed} km/h
${index < cities.length - 1 ? '\n' : ''}`
      })

      return {
        content: [{ type: 'text', text: result }],
      }
    } catch (error) {
      return {
        content: [{ type: 'text', text: `查找城市失败: ${error}` }],
      }
    }
  },
)

// 根据温度范围查找城市工具
server.registerTool(
  'find_cities_by_temperature',
  {
    title: '根据温度范围查找城市',
    description: '根据指定的温度范围查找城市',
    inputSchema: {
      min_temp: z.number().describe('最低温度'),
      max_temp: z.number().describe('最高温度'),
    },
  },
  async ({ min_temp, max_temp }) => {
    try {
      const cities = await weatherDb.getCitiesByTemperatureRange(min_temp, max_temp)
      if (cities.length === 0) {
        return {
          content: [{ type: 'text', text: `今天没有城市的温度在${min_temp}°C到${max_temp}°C范围内` }],
        }
      }

      let result = `🌡️ 今天温度在${min_temp}°C-${max_temp}°C的城市:\n\n`
      cities.forEach((city, index) => {
        result += `📍 ${city.city_name}:
🌡️ 温度: ${city.temperature}°C
🌤️ 天气: ${city.weather_condition}
💧 湿度: ${city.humidity}%
🌪️ 风速: ${city.wind_speed} km/h
${index < cities.length - 1 ? '\n' : ''}`
      })

      return {
        content: [{ type: 'text', text: result }],
      }
    } catch (error) {
      return {
        content: [{ type: 'text', text: `查找城市失败: ${error}` }],
      }
    }
  },
)

// 获取所有城市列表工具
server.registerTool(
  'get_available_cities',
  {
    title: '获取可用城市列表',
    description: '获取数据库中所有可查询的城市列表',
    inputSchema: {},
  },
  async () => {
    try {
      const cities = await weatherDb.getCities()
      const cityNames = cities.map(city => city.name).join('、')

      return {
        content: [{ type: 'text', text: `📍 可查询天气的城市列表:\n${cityNames}` }],
      }
    } catch (error) {
      return {
        content: [{ type: 'text', text: `获取城市列表失败: ${error}` }],
      }
    }
  },
)

// 主函数启动服务器
async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('🌤️  天气 MCP 服务器已启动...')
  console.error(
    '📡 可用工具: get_current_weather, get_weather_forecast, get_historical_weather, compare_cities_weather, get_outdoor_activity_cities, find_cities_by_weather, find_cities_by_temperature, get_available_cities',
  )
  console.error('⏰ 服务器启动时间:', new Date().toLocaleTimeString())
}

main().catch(error => {
  console.error('服务器错误:', error)
  process.exit(1)
})
