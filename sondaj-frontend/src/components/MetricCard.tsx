import { ReactNode } from 'react'

interface Props {
  label: string
  value: string | number | null
  unit?: string
  sub?: string
  icon: ReactNode
  warn?: boolean
  danger?: boolean
}

export function MetricCard({ label, value, unit, sub, icon, warn, danger }: Props) {
  const borderColor = danger
    ? '#E24B4A'
    : warn
    ? '#EF9F27'
    : 'transparent'

  return (
    <div style={{
      background: 'var(--card-bg)',
      border: `1.5px solid ${borderColor}`,
      borderRadius: 10,
      padding: '14px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      transition: 'border-color 0.3s',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
        {icon}
        {label}
      </div>
      <div style={{ fontSize: 26, fontWeight: 600, color: danger ? '#E24B4A' : warn ? '#EF9F27' : 'var(--text-primary)', lineHeight: 1.1 }}>
        {value ?? '—'}
        {unit && <span style={{ fontSize: 14, fontWeight: 400, color: 'var(--text-muted)', marginLeft: 3 }}>{unit}</span>}
      </div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{sub}</div>}
    </div>
  )
}
