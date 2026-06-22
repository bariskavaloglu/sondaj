import { useState, useCallback, useEffect, useRef } from 'react'
import {
  ArrowDown, RotateCw, Zap, Thermometer,
  Gauge, Activity, MapPin, Wifi, WifiOff, Loader
} from 'lucide-react'
import { MetricCard } from './components/MetricCard'
import { SensorChart } from './components/SensorChart'
import { EventLog } from './components/EventLog'
import { useWebSocket } from './hooks/useWebSocket'
import { SensorReading, Event, WsMessage } from './types'

const API  = import.meta.env.VITE_API_URL  || 'https://sondaj.onrender.com'
const WS   = import.meta.env.VITE_WS_URL   || 'wss://sondaj.onrender.com'
const MAX_POINTS = 30

function ts() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`
}

function fmt(v: number | null, dec = 1) {
  return v == null ? null : +v.toFixed(dec)
}

export default function App() {
  const [latest, setLatest]   = useState<SensorReading | null>(null)
  const [events, setEvents]   = useState<Event[]>([])
  const [history, setHistory] = useState<{ t: string; depth: number | null; rpm: number | null; temp: number | null; current: number | null; pressure: number | null; vib: number | null }[]>([])
  const initialized = useRef(false)

  // İlk yükleme
  useEffect(() => {
    fetch(`${API}/data/latest`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setLatest(d) })
      .catch(() => {})

    fetch(`${API}/events?limit=20`)
      .then(r => r.ok ? r.json() : [])
      .then(setEvents)
      .catch(() => {})

    fetch(`${API}/data/history?limit=30`)
      .then(r => r.ok ? r.json() : [])
      .then((rows: SensorReading[]) => {
        const pts = [...rows].reverse().map(r => ({
          t: ts(),
          depth: fmt(r.depth_m),
          rpm: r.rpm,
          temp: fmt(r.temp_c),
          current: fmt(r.current_a),
          pressure: fmt(r.pressure_bar),
          vib: fmt(r.vibration_g, 2),
        }))
        setHistory(pts)
        initialized.current = true
      })
      .catch(() => { initialized.current = true })
  }, [])

  const handleMessage = useCallback((raw: unknown) => {
    const msg = raw as WsMessage
    if (msg.type === 'ping') return
    if (!msg.data) return

    const d = msg.data
    setLatest(d)

    const pt = {
      t: ts(),
      depth: fmt(d.depth_m),
      rpm: d.rpm,
      temp: fmt(d.temp_c),
      current: fmt(d.current_a),
      pressure: fmt(d.pressure_bar),
      vib: fmt(d.vibration_g, 2),
    }
    setHistory(prev => {
      const next = [...prev, pt]
      return next.length > MAX_POINTS ? next.slice(-MAX_POINTS) : next
    })

    if (msg.alerts && msg.alerts.length > 0) {
      const newEvents: Event[] = msg.alerts.map((m, i) => ({
        id: Date.now() + i,
        machine_id: d.machine_id,
        ts: new Date().toISOString(),
        level: 'warning',
        message: m,
      }))
      setEvents(prev => [...newEvents, ...prev].slice(0, 50))
    }
  }, [])

  const { status } = useWebSocket(`${WS}/ws`, handleMessage)

  const tempWarn   = (latest?.temp_c ?? 0) > 70
  const tempDanger = (latest?.temp_c ?? 0) > 80
  const vibWarn    = (latest?.vibration_g ?? 0) > 1.5
  const vibDanger  = (latest?.vibration_g ?? 0) > 2.0
  const presWarn   = (latest?.pressure_bar ?? 0) > 5.5

  const StatusIcon = status === 'connected' ? Wifi : status === 'connecting' ? Loader : WifiOff
  const statusColor = status === 'connected' ? '#1D9E75' : status === 'connecting' ? '#EF9F27' : '#E24B4A'
  const statusLabel = status === 'connected' ? 'Canlı' : status === 'connecting' ? 'Bağlanıyor...' : 'Bağlantı Kesildi'

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text-primary)', fontFamily: 'system-ui, sans-serif' }}>

      {/* Header */}
      <div style={{ borderBottom: '0.5px solid var(--border)', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 600 }}>Sondaj İzleme Sistemi</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Makina #01 — Şile Sahası</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: statusColor, background: `${statusColor}18`, padding: '5px 12px', borderRadius: 20, fontWeight: 500 }}>
          <StatusIcon size={13} />
          {statusLabel}
        </div>
      </div>

      <div style={{ padding: '20px 24px', maxWidth: 1100, margin: '0 auto' }}>

        {/* Alarm banner */}
        {(tempDanger || vibDanger) && (
          <div style={{ background: '#FCEBEB', border: '0.5px solid #F09595', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13, color: '#A32D2D', display: 'flex', alignItems: 'center', gap: 8 }}>
            ⚠ {tempDanger ? `Motor sıcaklığı kritik: ${latest?.temp_c}°C` : `Yüksek titreşim: ${latest?.vibration_g}g`}
          </div>
        )}

        {/* Metrik kartlar */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
          <MetricCard label="Derinlik" value={fmt(latest?.depth_m ?? null)} unit="m"
            sub={latest ? `Son güncelleme: ${ts()}` : 'Bekleniyor...'}
            icon={<ArrowDown size={13} />} />
          <MetricCard label="Devir" value={latest?.rpm ?? null} unit="RPM"
            sub="Motor hızı"
            icon={<RotateCw size={13} />} />
          <MetricCard label="Akım" value={fmt(latest?.current_a ?? null)} unit="A"
            sub={latest?.voltage_v ? `Voltaj: ${fmt(latest.voltage_v)}V` : undefined}
            icon={<Zap size={13} />} />
          <MetricCard label="Sıcaklık" value={fmt(latest?.temp_c ?? null)} unit="°C"
            sub="Motor yüzeyi"
            icon={<Thermometer size={13} />}
            warn={tempWarn && !tempDanger} danger={tempDanger} />
          <MetricCard label="Basınç" value={fmt(latest?.pressure_bar ?? null)} unit="bar"
            sub="Çamur hattı"
            icon={<Gauge size={13} />}
            warn={presWarn} />
          <MetricCard label="Titreşim" value={fmt(latest?.vibration_g ?? null, 2)} unit="g"
            sub="İvmeölçer"
            icon={<Activity size={13} />}
            warn={vibWarn && !vibDanger} danger={vibDanger} />
        </div>

        {/* Grafikler */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <SensorChart title="Derinlik (m)" data={history}
            series={[{ key: 'depth', color: '#378ADD', label: 'Derinlik', unit: 'm' }]} />
          <SensorChart title="Devir (RPM)" data={history}
            series={[{ key: 'rpm', color: '#1D9E75', label: 'RPM', unit: 'rpm' }]} />
          <SensorChart title="Sıcaklık & Akım" data={history}
            series={[
              { key: 'temp', color: '#D85A30', label: 'Sıcaklık', unit: '°C' },
              { key: 'current', color: '#7F77DD', label: 'Akım', unit: 'A' },
            ]} />
          <SensorChart title="Basınç & Titreşim" data={history}
            series={[
              { key: 'pressure', color: '#BA7517', label: 'Basınç', unit: 'bar' },
              { key: 'vib', color: '#D4537E', label: 'Titreşim', unit: 'g' },
            ]} />
        </div>

        {/* GPS + Olaylar */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
          <div style={{ background: 'var(--card-bg)', border: '0.5px solid var(--border)', borderRadius: 10, padding: '14px 16px' }}>
            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={13} /> GPS Konumu
            </div>
            <div style={{ background: 'var(--bg)', borderRadius: 8, height: 120, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, position: 'relative', overflow: 'hidden' }}>
              <div style={{ fontSize: 28, lineHeight: 1 }}>📍</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
                {latest?.lat != null && latest?.lng != null
                  ? `${latest.lat.toFixed(5)}°K\n${latest.lng.toFixed(5)}°D`
                  : '41.17563°K\n29.62174°D'}
              </div>
            </div>
            <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
              Şile, İstanbul
            </div>
          </div>
          <EventLog events={events} />
        </div>
      </div>
    </div>
  )
}
