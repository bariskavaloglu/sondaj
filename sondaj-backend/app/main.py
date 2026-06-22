from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import asyncio
import json
from .database import supabase
from .models import SensorPayload, EventPayload
from .manager import ConnectionManager

manager = ConnectionManager()

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Sondaj API başlatıldı")
    yield
    print("Kapatılıyor...")

app = FastAPI(title="Sondaj İzleme API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # Prod'da Vercel URL'ini yaz
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── ESP32'den veri alma ─────────────────────────────────────
@app.post("/data", status_code=201)
async def receive_data(payload: SensorPayload):
    """ESP32 her 2 saniyede buraya POST atar."""
    row = payload.model_dump()
    result = supabase.table("sensor_readings").insert(row).execute()

    if not result.data:
        raise HTTPException(status_code=500, detail="DB yazma hatası")

    saved = result.data[0]

    # Alarm kontrolü
    alerts = []
    if payload.temp_c and payload.temp_c > 80:
        alerts.append(f"Motor sıcaklığı yüksek: {payload.temp_c}°C")
    if payload.vibration_g and payload.vibration_g > 2.0:
        alerts.append(f"Yüksek titreşim: {payload.vibration_g}g")
    if payload.pressure_bar and payload.pressure_bar > 6.0:
        alerts.append(f"Yüksek basınç: {payload.pressure_bar} bar")

    for msg in alerts:
        supabase.table("events").insert({
            "machine_id": payload.machine_id,
            "level": "warning",
            "message": msg
        }).execute()

    # Bağlı WebSocket istemcilerine yayınla
    await manager.broadcast(json.dumps({
        "type": "reading",
        "data": saved,
        "alerts": alerts
    }))

    return {"ok": True, "id": saved["id"]}


# ── Son veriyi getir ────────────────────────────────────────
@app.get("/data/latest")
def get_latest(machine_id: int = 1):
    result = (
        supabase.table("sensor_readings")
        .select("*")
        .eq("machine_id", machine_id)
        .order("ts", desc=True)
        .limit(1)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Veri yok")
    return result.data[0]


# ── Son N kayıt ─────────────────────────────────────────────
@app.get("/data/history")
def get_history(machine_id: int = 1, limit: int = 100):
    result = (
        supabase.table("sensor_readings")
        .select("*")
        .eq("machine_id", machine_id)
        .order("ts", desc=True)
        .limit(min(limit, 500))
        .execute()
    )
    return result.data


# ── Olaylar / alarmlar ──────────────────────────────────────
@app.get("/events")
def get_events(machine_id: int = 1, limit: int = 50):
    result = (
        supabase.table("events")
        .select("*")
        .eq("machine_id", machine_id)
        .order("ts", desc=True)
        .limit(limit)
        .execute()
    )
    return result.data


# ── Makinalar listesi ───────────────────────────────────────
@app.get("/machines")
def get_machines():
    return supabase.table("machines").select("*").execute().data


# ── WebSocket ───────────────────────────────────────────────
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        # İlk bağlantıda son veriyi gönder
        latest = (
            supabase.table("sensor_readings")
            .select("*")
            .order("ts", desc=True)
            .limit(1)
            .execute()
        )
        if latest.data:
            await websocket.send_text(json.dumps({
                "type": "init",
                "data": latest.data[0]
            }))

        while True:
            await asyncio.sleep(30)   # ping-pong
            await websocket.send_text(json.dumps({"type": "ping"}))
    except WebSocketDisconnect:
        manager.disconnect(websocket)


@app.get("/health")
def health():
    return {"status": "ok"}
