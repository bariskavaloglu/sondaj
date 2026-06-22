import { Event } from '../types'

const COLORS = {
  info:    { bg: '#E6F1FB', text: '#185FA5' },
  warning: { bg: '#FAEEDA', text: '#854F0B' },
  error:   { bg: '#FCEBEB', text: '#A32D2D' },
}

function fmt(ts: string) {
  const d = new Date(ts)
  return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function EventLog({ events }: { events: Event[] }) {
  return (
    <div style={{
      background: 'var(--card-bg)',
      border: '0.5px solid var(--border)',
      borderRadius: 10,
      padding: '14px 16px',
    }}>
      <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', marginBottom: 10 }}>
        Son Olaylar
      </div>
      {events.length === 0 && (
        <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>
          Henüz olay yok
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {events.slice(0, 20).map((e) => {
          const c = COLORS[e.level]
          return (
            <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
              <span style={{ color: 'var(--text-muted)', fontFamily: 'monospace', minWidth: 60 }}>
                {fmt(e.ts)}
              </span>
              <span style={{ flex: 1, color: 'var(--text-primary)' }}>{e.message}</span>
              <span style={{
                fontSize: 10, padding: '2px 8px', borderRadius: 20,
                background: c.bg, color: c.text, fontWeight: 500,
              }}>
                {e.level.toUpperCase()}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
