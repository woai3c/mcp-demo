/**
 * SQLite数据库实现
 */
import Database from 'better-sqlite3'
import { City, WeatherData, WeatherForecast } from './database.js'

export class SQLiteDatabase {
  private db: Database.Database

  constructor(dbPath: string = 'weather.db') {
    this.db = new Database(dbPath)
    this.initializeTables()
  }

  /**
   * 初始化数据库表结构
   */
  private initializeTables(): void {
    // 创建城市表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        country TEXT NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        timezone TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)

    // 创建天气数据表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS weather_data (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        city_id INTEGER NOT NULL,
        date DATE NOT NULL,
        temperature REAL NOT NULL,
        humidity INTEGER NOT NULL,
        pressure REAL NOT NULL,
        weather_condition TEXT NOT NULL,
        wind_speed REAL NOT NULL,
        wind_direction TEXT NOT NULL,
        visibility REAL NOT NULL,
        uv_index INTEGER NOT NULL,
        precipitation REAL NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (city_id) REFERENCES cities (id),
        UNIQUE(city_id, date)
      )
    `)

    // 创建天气预报表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS weather_forecasts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        city_id INTEGER NOT NULL,
        forecast_date DATE NOT NULL,
        min_temperature REAL NOT NULL,
        max_temperature REAL NOT NULL,
        weather_condition TEXT NOT NULL,
        precipitation_probability INTEGER NOT NULL,
        wind_speed REAL NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (city_id) REFERENCES cities (id),
        UNIQUE(city_id, forecast_date)
      )
    `)

    // 创建索引以提高查询性能
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_weather_data_city_date ON weather_data(city_id, date);
      CREATE INDEX IF NOT EXISTS idx_weather_forecasts_city_date ON weather_forecasts(city_id, forecast_date);
      CREATE INDEX IF NOT EXISTS idx_cities_name ON cities(name);
    `)

    console.log('✅ SQLite数据库表结构初始化完成')
  }

  /**
   * 批量插入城市数据，返回实际的城市ID映射
   */
  insertCities(cities: City[]): Map<number, number> {
    const insertCity = this.db.prepare(`
      INSERT OR REPLACE INTO cities (name, country, latitude, longitude, timezone)
      VALUES (?, ?, ?, ?, ?)
    `)

    const idMapping = new Map<number, number>() // 原始ID -> 实际数据库ID

    const insertMany = this.db.transaction((cities: City[]) => {
      for (const city of cities) {
        const result = insertCity.run(city.name, city.country, city.latitude, city.longitude, city.timezone)
        idMapping.set(city.id, result.lastInsertRowid as number)
      }
    })

    insertMany(cities)
    console.log(`📊 已插入 ${cities.length} 个城市到数据库`)
    return idMapping
  }

  /**
   * 批量插入天气数据
   */
  insertWeatherData(weatherData: WeatherData[], cityIdMapping: Map<number, number>): void {
    const insertWeather = this.db.prepare(`
      INSERT OR REPLACE INTO weather_data 
      (city_id, date, temperature, humidity, pressure, weather_condition, 
       wind_speed, wind_direction, visibility, uv_index, precipitation)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const insertMany = this.db.transaction((data: WeatherData[]) => {
      for (const weather of data) {
        const actualCityId = cityIdMapping.get(weather.city_id)
        if (!actualCityId) {
          throw new Error(`未找到城市ID ${weather.city_id} 的映射`)
        }

        insertWeather.run(
          actualCityId,
          weather.date,
          weather.temperature,
          weather.humidity,
          weather.pressure,
          weather.weather_condition,
          weather.wind_speed,
          weather.wind_direction,
          weather.visibility,
          weather.uv_index,
          weather.precipitation,
        )
      }
    })

    insertMany(weatherData)
    console.log(`🌤️ 已插入 ${weatherData.length} 条天气数据到数据库`)
  }

  /**
   * 批量插入天气预报数据
   */
  insertWeatherForecasts(forecasts: WeatherForecast[], cityIdMapping: Map<number, number>): void {
    const insertForecast = this.db.prepare(`
      INSERT OR REPLACE INTO weather_forecasts 
      (city_id, forecast_date, min_temperature, max_temperature, 
       weather_condition, precipitation_probability, wind_speed)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    const insertMany = this.db.transaction((forecasts: WeatherForecast[]) => {
      for (const forecast of forecasts) {
        const actualCityId = cityIdMapping.get(forecast.city_id)
        if (!actualCityId) {
          throw new Error(`未找到城市ID ${forecast.city_id} 的映射`)
        }

        insertForecast.run(
          actualCityId,
          forecast.forecast_date,
          forecast.min_temperature,
          forecast.max_temperature,
          forecast.weather_condition,
          forecast.precipitation_probability,
          forecast.wind_speed,
        )
      }
    })

    insertMany(forecasts)
    console.log(`📅 已插入 ${forecasts.length} 条天气预报数据到数据库`)
  }

  /**
   * 获取所有城市
   */
  async getCities(): Promise<City[]> {
    const stmt = this.db.prepare('SELECT * FROM cities ORDER BY name')
    return stmt.all() as City[]
  }

  /**
   * 根据城市名称查找城市
   */
  async getCityByName(name: string): Promise<City | null> {
    const stmt = this.db.prepare('SELECT * FROM cities WHERE name LIKE ?')
    return (stmt.get(`%${name}%`) as City) || null
  }

  /**
   * 获取城市当前天气
   */
  async getCurrentWeather(cityName: string): Promise<(WeatherData & { city_name: string }) | null> {
    const today = new Date().toISOString().split('T')[0]
    const stmt = this.db.prepare(`
      SELECT wd.*, c.name as city_name 
      FROM weather_data wd 
      JOIN cities c ON wd.city_id = c.id 
      WHERE c.name LIKE ? AND wd.date = ?
    `)
    return (stmt.get(`%${cityName}%`, today) as WeatherData & { city_name: string }) || null
  }

  /**
   * 获取城市历史天气
   */
  async getHistoricalWeather(cityName: string, days: number = 7): Promise<(WeatherData & { city_name: string })[]> {
    const stmt = this.db.prepare(`
      SELECT wd.*, c.name as city_name 
      FROM weather_data wd 
      JOIN cities c ON wd.city_id = c.id 
      WHERE c.name LIKE ? 
      ORDER BY wd.date DESC 
      LIMIT ?
    `)
    return stmt.all(`%${cityName}%`, days) as (WeatherData & { city_name: string })[]
  }

  /**
   * 获取城市天气预报
   */
  async getWeatherForecast(cityName: string, days: number = 7): Promise<(WeatherForecast & { city_name: string })[]> {
    const stmt = this.db.prepare(`
      SELECT wf.*, c.name as city_name 
      FROM weather_forecasts wf 
      JOIN cities c ON wf.city_id = c.id 
      WHERE c.name LIKE ? 
      ORDER BY wf.forecast_date ASC 
      LIMIT ?
    `)
    return stmt.all(`%${cityName}%`, days) as (WeatherForecast & { city_name: string })[]
  }

  /**
   * 获取多个城市的当前天气对比
   */
  async compareCurrentWeather(cityNames: string[]): Promise<(WeatherData & { city_name: string })[]> {
    const today = new Date().toISOString().split('T')[0]
    const placeholders = cityNames.map(() => '?').join(',')
    const stmt = this.db.prepare(`
      SELECT wd.*, c.name as city_name 
      FROM weather_data wd 
      JOIN cities c ON wd.city_id = c.id 
      WHERE c.name IN (${placeholders}) AND wd.date = ?
    `)
    return stmt.all(...cityNames, today) as (WeatherData & { city_name: string })[]
  }

  /**
   * 根据天气条件查找城市
   */
  async getCitiesByWeatherCondition(condition: string): Promise<(WeatherData & { city_name: string })[]> {
    const today = new Date().toISOString().split('T')[0]
    const stmt = this.db.prepare(`
      SELECT wd.*, c.name as city_name 
      FROM weather_data wd 
      JOIN cities c ON wd.city_id = c.id 
      WHERE wd.date = ? AND wd.weather_condition LIKE ?
    `)
    return stmt.all(today, `%${condition}%`) as (WeatherData & { city_name: string })[]
  }

  /**
   * 获取温度范围内的城市
   */
  async getCitiesByTemperatureRange(
    minTemp: number,
    maxTemp: number,
  ): Promise<(WeatherData & { city_name: string })[]> {
    const today = new Date().toISOString().split('T')[0]
    const stmt = this.db.prepare(`
      SELECT wd.*, c.name as city_name 
      FROM weather_data wd 
      JOIN cities c ON wd.city_id = c.id 
      WHERE wd.date = ? AND wd.temperature BETWEEN ? AND ?
    `)
    return stmt.all(today, minTemp, maxTemp) as (WeatherData & { city_name: string })[]
  }

  /**
   * 获取适合户外活动的城市
   */
  async getCitiesForOutdoorActivities(): Promise<(WeatherData & { city_name: string })[]> {
    const today = new Date().toISOString().split('T')[0]
    const stmt = this.db.prepare(`
      SELECT wd.*, c.name as city_name 
      FROM weather_data wd 
      JOIN cities c ON wd.city_id = c.id 
      WHERE wd.date = ? 
        AND (wd.weather_condition = '晴天' OR wd.weather_condition = '多云')
        AND wd.temperature BETWEEN 15 AND 28
        AND wd.wind_speed < 10
        AND wd.precipitation < 1
      ORDER BY wd.temperature DESC
    `)
    return stmt.all(today) as (WeatherData & { city_name: string })[]
  }

  /**
   * 清空所有表数据
   */
  clearAllData(): void {
    this.db.exec(`
      DELETE FROM weather_forecasts;
      DELETE FROM weather_data;
      DELETE FROM cities;
    `)
    console.log('🗑️ 已清空所有数据表')
  }

  /**
   * 获取数据库统计信息
   */
  getStats(): { cities: number; weatherData: number; forecasts: number } {
    const cityCount = this.db.prepare('SELECT COUNT(*) as count FROM cities').get() as { count: number }
    const weatherCount = this.db.prepare('SELECT COUNT(*) as count FROM weather_data').get() as { count: number }
    const forecastCount = this.db.prepare('SELECT COUNT(*) as count FROM weather_forecasts').get() as { count: number }

    return {
      cities: cityCount.count,
      weatherData: weatherCount.count,
      forecasts: forecastCount.count,
    }
  }

  /**
   * 使用提供的数据初始化数据库
   */
  seedData(cities: City[], weatherData: WeatherData[], forecasts: WeatherForecast[]): void {
    console.log(`🚀 开始向SQLite数据库插入数据...`)

    // 清空现有数据
    this.clearAllData()

    // 插入城市数据并获取ID映射
    const cityIdMapping = this.insertCities(cities)

    // 使用ID映射插入关联数据
    this.insertWeatherData(weatherData, cityIdMapping)
    this.insertWeatherForecasts(forecasts, cityIdMapping)

    const stats = this.getStats()
    console.log(`✅ SQLite数据库初始化完成！`)
    console.log(`📊 已添加 ${stats.cities} 个城市`)
    console.log(`🌤️ 已插入 ${stats.weatherData} 条历史天气数据`)
    console.log(`📅 已插入 ${stats.forecasts} 条天气预报数据`)
  }

  /**
   * 关闭数据库连接
   */
  close(): void {
    this.db.close()
    console.log('✅ SQLite数据库连接已关闭')
  }
}
