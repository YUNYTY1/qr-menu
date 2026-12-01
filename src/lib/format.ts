export const money = (currency: string, n: number) => `${currency} ${Number(n).toFixed(2)}`

export function slugify(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
}

export function fmtDate(d: string | null | undefined): string {
  if (!d) return '—'
  // Una fecha sola (2026-11-30) se muestra tal cual.
  // Una fecha con hora viene en UTC y se convierte a la hora de Perú.
  const date = d.length > 10
    ? new Date(d).toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
    : d
  const [y, m, day] = date.slice(0, 10).split('-')
  return `${day}/${m}/${y}`
}

export const todayLima = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
