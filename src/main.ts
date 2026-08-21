import { createCards } from './api.js'
import type { CardsResponse } from '../shared/types.js'

type State =
  | { view: 'idle'; error?: string }
  | { view: 'loading' }
  | { view: 'ready'; data: CardsResponse; index: number; flipped: boolean }

const root = document.getElementById('app')!
let state: State = { view: 'idle' }

function setState(next: State): void {
  state = next
  render()
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  )
}

function render(): void {
  root.innerHTML = view()
  bind()
}

function view(): string {
  switch (state.view) {
    case 'idle':
      return `
        ${state.error ? `<p class="error">${escapeHtml(state.error)}</p>` : ''}
        <p>PDF auswählen. Daraus werden Karteikarten erzeugt.</p>
        <form id="upload">
          <input type="file" id="file" name="pdf" accept="application/pdf" required />
          <button type="submit">Karten erzeugen</button>
        </form>
        <p class="hint">Maximal 10 MB. Gescannte PDFs ohne Textebene gehen nicht.</p>
      `

    case 'loading':
      return `<p>Bitte warten. Das Dokument wird gelesen&nbsp;...</p>`

    case 'ready': {
      const { data, index, flipped } = state
      const card = data.cards[index]
      if (!card) return `<p class="error">Karte nicht gefunden.</p>`

      const truncated = data.pagesRead < data.pagesTotal

      return `
        ${
          truncated
            ? `<p class="hint">Hinweis: nur Seite 1 bis ${data.pagesRead} von ${data.pagesTotal} wurden gelesen.</p>`
            : ''
        }
        <div class="card">
          <div class="card-label">${flipped ? 'Rückseite' : 'Vorderseite'}</div>
          <div class="card-text">${escapeHtml(flipped ? card.back : card.front)}</div>
        </div>
        <p class="counter">Karte ${index + 1} von ${data.cards.length}</p>
        <div class="buttons">
          <button id="prev" ${index === 0 ? 'disabled' : ''}>&lt; Zurück</button>
          <button id="flip">Umdrehen</button>
          <button id="next" ${index === data.cards.length - 1 ? 'disabled' : ''}>Weiter &gt;</button>
        </div>
        <p class="hint">Leertaste = umdrehen, Pfeiltasten = blättern.</p>
        <button id="reset">Andere Datei</button>
      `
    }
  }
}

function bind(): void {
  if (state.view === 'idle') {
    document.getElementById('upload')?.addEventListener('submit', onSubmit)
    return
  }

  if (state.view === 'ready') {
    document.getElementById('prev')?.addEventListener('click', () => move(-1))
    document.getElementById('next')?.addEventListener('click', () => move(1))
    document.getElementById('flip')?.addEventListener('click', flip)
    document
      .getElementById('reset')
      ?.addEventListener('click', () => setState({ view: 'idle' }))
  }
}

async function onSubmit(event: Event): Promise<void> {
  event.preventDefault()
  const input = document.getElementById('file') as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  setState({ view: 'loading' })
  try {
    const data = await createCards(file)
    setState({ view: 'ready', data, index: 0, flipped: false })
  } catch (err) {
    setState({
      view: 'idle',
      error: err instanceof Error ? err.message : 'Unbekannter Fehler.',
    })
  }
}

function move(delta: number): void {
  if (state.view !== 'ready') return
  const index = state.index + delta
  if (index < 0 || index >= state.data.cards.length) return
  setState({ ...state, index, flipped: false })
}

function flip(): void {
  if (state.view !== 'ready') return
  setState({ ...state, flipped: !state.flipped })
}

document.addEventListener('keydown', (event) => {
  if (state.view !== 'ready') return
  if (event.key === ' ') {
    event.preventDefault()
    flip()
  } else if (event.key === 'ArrowLeft') {
    move(-1)
  } else if (event.key === 'ArrowRight') {
    move(1)
  }
})

render()
