/**
 * 数据库初始化脚本 - 生成模拟天气数据
 */
import { City, SQLiteDatabase as Database, WeatherData, WeatherForecast } from './database.js'

// 天气条件和风向常量
const WEATHER_CONDITIONS = ['晴天', '多云', '阴天', '小雨', '中雨', '大雨', '雷阵雨', '雪', '雾', '沙尘']
const WIND_DIRECTIONS = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风']

/**
 * 生成城市数据
 */
export function generateCities(): City[] {
  return [
    { id: 1, name: '北京', country: '中国', latitude: 39.9042, longitude: 116.4074, timezone: 'Asia/Shanghai' },
    { id: 2, name: '上海', country: '中国', latitude: 31.2304, longitude: 121.4737, timezone: 'Asia/Shanghai' },
    { id: 3, name: '广州', country: '中国', latitude: 23.1291, longitude: 113.2644, timezone: 'Asia/Shanghai' },
    { id: 4, name: '深圳', country: '中国', latitude: 22.3193, longitude: 114.1694, timezone: 'Asia/Shanghai' },
    { id: 5, name: '杭州', country: '中国', latitude: 30.2741, longitude: 120.1551, timezone: 'Asia/Shanghai' },
    { id: 6, name: '成都', country: '中国', latitude: 30.5728, longitude: 104.0668, timezone: 'Asia/Shanghai' },
    { id: 7, name: '西安', country: '中国', latitude: 34.3416, longitude: 108.9398, timezone: 'Asia/Shanghai' },
    { id: 8, name: '南京', country: '中国', latitude: 32.0603, longitude: 118.7969, timezone: 'Asia/Shanghai' },
    { id: 9, name: '武汉', country: '中国', latitude: 30.5928, longitude: 114.3055, timezone: 'Asia/Shanghai' },
    { id: 10, name: '重庆', country: '中国', latitude: 29.563, longitude: 106.5516, timezone: 'Asia/Shanghai' },
    { id: 11, name: '天津', country: '中国', latitude: 39.3434, longitude: 117.3616, timezone: 'Asia/Shanghai' },
    { id: 12, name: '青岛', country: '中国', latitude: 36.0671, longitude: 120.3836, timezone: 'Asia/Shanghai' },
    { id: 13, name: '大连', country: '中国', latitude: 38.9128, longitude: 121.6026, timezone: 'Asia/Shanghai' },
    { id: 14, name: '厦门', country: '中国', latitude: 24.4798, longitude: 118.0894, timezone: 'Asia/Shanghai' },
    { id: 15, name: '三亚', country: '中国', latitude: 20.0308, longitude: 109.5112, timezone: 'Asia/Shanghai' },
    { id: 16, name: '哈尔滨', country: '中国', latitude: 45.8019, longitude: 126.5315, timezone: 'Asia/Shanghai' },
    { id: 17, name: '长春', country: '中国', latitude: 43.8169, longitude: 125.3255, timezone: 'Asia/Shanghai' },
  ]
}

/**
 * 生成随机天气数据
 */
function generateRandomWeatherData(weatherId: number, cityId: number, date: string, createdAt: string): WeatherData {
  const temperature = Math.round((Math.random() * 30 + 5) * 10) / 10 // 5-35度
  const humidity = Math.round(Math.random() * 60 + 30) // 30-90%
  const pressure = Math.round((Math.random() * 50 + 1000) * 10) / 10 // 1000-1050 hPa
  const weatherCondition = WEATHER_CONDITIONS[Math.floor(Math.random() * WEATHER_CONDITIONS.length)] || '晴天'
  const windSpeed = Math.round((Math.random() * 15 + 1) * 10) / 10 // 1-16 km/h
  const windDirection = WIND_DIRECTIONS[Math.floor(Math.random() * WIND_DIRECTIONS.length)] || '北风'
  const visibility = Math.round((Math.random() * 15 + 5) * 10) / 10 // 5-20 km
  const uvIndex = Math.floor(Math.random() * 11) // 0-10
  const precipitation = Math.round(Math.random() * 10 * 10) / 10 // 0-10 mm

  return {
    id: weatherId,
    city_id: cityId,
    date,
    temperature,
    humidity,
    pressure,
    weather_condition: weatherCondition,
    wind_speed: windSpeed,
    wind_direction: windDirection,
    visibility,
    uv_index: uvIndex,
    precipitation,
    created_at: createdAt,
  }
}

/**
 * 生成历史和当前天气数据
 */
export function generateWeatherData(cities: City[]): WeatherData[] {
  const weatherData: WeatherData[] = []
  let weatherId = 1
  const createdAt = new Date().toISOString()

  for (let cityIndex = 0; cityIndex < cities.length; cityIndex++) {
    const cityId = cityIndex + 1 // SQLite的AUTO_INCREMENT从1开始

    // 生成历史天气数据（过去7天）
    for (let dayOffset = -7; dayOffset < 0; dayOffset++) {
      const date = new Date()
      date.setDate(date.getDate() + dayOffset)
      const dateStr = date.toISOString().split('T')[0]!

      weatherData.push(generateRandomWeatherData(weatherId++, cityId, dateStr, createdAt))
    }

    // 生成今天的天气数据
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]!
    weatherData.push(generateRandomWeatherData(weatherId++, cityId, todayStr, createdAt))
  }

  return weatherData
}

/**
 * 生成天气预报数据
 */
export function generateWeatherForecasts(cities: City[]): WeatherForecast[] {
  const forecasts: WeatherForecast[] = []
  let forecastId = 1
  const createdAt = new Date().toISOString()

  for (let cityIndex = 0; cityIndex < cities.length; cityIndex++) {
    const cityId = cityIndex + 1 // SQLite的AUTO_INCREMENT从1开始

    // 生成未来30天的天气预报数据
    for (let dayOffset = 1; dayOffset <= 30; dayOffset++) {
      const date = new Date()
      date.setDate(date.getDate() + dayOffset)
      const dateStr = date.toISOString().split('T')[0]!

      const minTemp = Math.round((Math.random() * 20 + 0) * 10) / 10 // 0-20度
      const maxTemp = Math.round((Math.random() * 15 + minTemp + 5) * 10) / 10 // 比最低温度高5-20度
      const weatherCondition = WEATHER_CONDITIONS[Math.floor(Math.random() * WEATHER_CONDITIONS.length)] || '晴天'
      const precipitationProb = Math.floor(Math.random() * 100) // 0-100%
      const windSpeed = Math.round((Math.random() * 15 + 1) * 10) / 10 // 1-16 km/h

      forecasts.push({
        id: forecastId++,
        city_id: cityId,
        forecast_date: dateStr,
        min_temperature: minTemp,
        max_temperature: maxTemp,
        weather_condition: weatherCondition,
        precipitation_probability: precipitationProb,
        wind_speed: windSpeed,
        created_at: createdAt,
      })
    }
  }

  return forecasts
}

/**
 * 初始化数据库
 */
export function initializeDatabase(): Database {
  console.log('🚀 开始初始化天气数据库...')

  const database = new Database('weather.db')
  const cities = generateCities()
  const weatherData = generateWeatherData(cities)
  const forecasts = generateWeatherForecasts(cities)

  database.seedData(cities, weatherData, forecasts)

  console.log('🎉 数据库初始化完成！')
  return database
}

/**
 * 主函数 - 仅在直接运行此脚本时执行
 */
async function main() {
  initializeDatabase()
}

// 如果直接运行此脚本，则初始化数据库
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}
