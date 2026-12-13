# Drilling Rig Remote Monitoring

Real-time remote monitoring for drilling rigs. A field gateway reads machine data and sends it over 4G to a cloud API, which stores each reading, raises alarms and streams live updates to a web dashboard.

This repository contains the **backend API** and the **web dashboard**. The gateway hardware and firmware were designed but not built, so the system was tested with simulated readings.

## Architecture

```
Drilling rig (CAN Bus sensors)
        │
ESP32 + MCP2515 CAN module + SIM7600E-H 4G modem   (planned gateway, not in this repo)
        │  HTTPS POST every 2 s
        ▼
FastAPI backend (Render) ──► Supabase PostgreSQL
        │  WebSocket broadcast
        ▼
React dashboard (Vercel)
```

## Features

- **Data ingestion:** `POST /data` accepts depth, RPM, motor current and voltage, temperature, mud pressure, vibration and GPS position.
- **Threshold alarms:** high temperature (> 80 °C), vibration (> 2 g) and pressure (> 6 bar) are written to an event log.
- **Live updates:** every new reading and alarm is pushed to all connected dashboards over WebSocket.
- **History API:** latest reading, last N readings, events and the machine list.
- **Dashboard:** metric cards, live line charts and an event log, with connection status.

## Tech stack

| Layer | Technologies |
|---|---|
| Backend | Python 3.11, FastAPI, Uvicorn, Pydantic, WebSockets |
| Database | Supabase (PostgreSQL) |
| Frontend | React 18, TypeScript, Vite, Recharts |
| Hosting | Render (API), Vercel (dashboard) |
| Gateway design | ESP32, MCP2515 / TJA1050 CAN transceiver, SIM7600E-H 4G LTE, SD card buffer |

## Project structure

```
sondaj-backend/
  app/main.py        REST endpoints, alarm rules, WebSocket endpoint
  app/manager.py     WebSocket connection manager (broadcast to all clients)
  app/models.py      Pydantic models for readings and events
  app/database.py    Supabase client
  render.yaml        Render deployment config
sondaj-frontend/
  src/App.tsx        Dashboard layout and data loading
  src/hooks/useWebSocket.ts   Auto-reconnecting WebSocket hook
  src/components/    MetricCard, SensorChart, EventLog
```

## API

| Method | Path | Description |
|---|---|---|
| POST | `/data` | Store a sensor reading, check alarms, broadcast it |
| GET | `/data/latest?machine_id=1` | Most recent reading |
| GET | `/data/history?machine_id=1&limit=100` | Last readings (max 500) |
| GET | `/events?machine_id=1&limit=50` | Alarm and event log |
| GET | `/machines` | Registered machines |
| WS | `/ws` | Live stream of readings and alarms |
| GET | `/health` | Health check |

Example reading:

```json
{
  "machine_id": 1,
  "depth_m": 42.5,
  "rpm": 120,
  "current_a": 18.2,
  "voltage_v": 24.1,
  "temp_c": 67.0,
  "pressure_bar": 4.2,
  "vibration_g": 0.8,
  "lat": 41.17,
  "lng": 29.61
}
```

## Running locally

Backend:

```bash
cd sondaj-backend
cp .env.example .env        # add your Supabase URL and service key
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Frontend:

```bash
cd sondaj-frontend
cp .env.example .env        # point VITE_API_URL / VITE_WS_URL at the backend
npm install
npm run dev
```

The database needs three tables: `machines`, `sensor_readings` (one row per reading, with the fields above plus a timestamp `ts`) and `events` (`machine_id`, `level`, `message`, `ts`).

## Gateway design (planned)

- The rig already has its own sensors on a CAN bus, so the gateway only needs to listen to the bus, not add new sensors.
- ESP32 with FreeRTOS: one task reads the CAN bus, another sends data over 4G.
- Readings are buffered on an SD card when the connection drops, then sent when it returns.
- Before adding termination resistors, measure the resistance between CAN-H and CAN-L: about 60 Ω means the bus is already terminated.

## Next steps

- Device authentication (API key per gateway) on `POST /data`
- Restrict CORS to the dashboard's domain
- Firmware for the ESP32 gateway
