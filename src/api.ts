import type { ApiError, CardsResponse } from '../shared/types.js'

export async function createCards(file: File): Promise<CardsResponse> {
  const form = new FormData()
  form.append('pdf', file)

  const res = await fetch('/api/cards', { method: 'POST', body: form })

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null
    throw new Error(body?.error ?? `Fehler ${res.status} beim Verarbeiten.`)
  }

  return (await res.json()) as CardsResponse
}
