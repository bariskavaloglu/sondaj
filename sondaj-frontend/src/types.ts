export interface SensorReading {
  id?: number
  machine_id: number
  ts: string
  depth_m: number | null
  rpm: number | null
  current_a: number | null
  voltage_v: number | null
  temp_c: number | null
  pressure_bar: number | null
  vibration_g: number | null
  lat: number | null
  lng: number | null
}

export interface Event {
  id: number
  machine_id: number
  ts: string
  level: 'info' | 'warning' | 'error'
  message: string
}

export interface WsMessage {
  type: 'reading' | 'init' | 'ping'
  data?: SensorReading
  alerts?: string[]
}
