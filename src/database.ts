/**
 * 天气数据库类型定义和数据访问层
 */

// 城市信息接口
export interface City {
  id: number
  name: string
  country: string
  latitude: number
  longitude: number
  timezone: string
}

// 天气数据接口
export interface WeatherData {
  id: number
  city_id: number
  date: string
  temperature: number
  humidity: number
  pressure: number
  weather_condition: string
  wind_speed: number
  wind_direction: string
  visibility: number
  uv_index: number
  precipitation: number
  created_at: string
}

// 天气预报接口
export interface WeatherForecast {
  id: number
  city_id: number
  forecast_date: string
  min_temperature: number
  max_temperature: number
  weather_condition: string
  precipitation_probability: number
  wind_speed: number
  created_at: string
}

// 直接导出SQLiteDatabase作为Database，消除重复代码
export { SQLiteDatabase as Database } from './sqlite-database.js'
