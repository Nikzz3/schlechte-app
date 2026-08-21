import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { Card } from '../shared/types.js'

const client = new Anthropic()

const TOOL_NAME = 'karten_ausgeben'

/** Muss zum input_schema des Tools passen. */
const CardsSchema = z.object({
  cards: z
    .array(
      z.object({
        front: z.string().min(1),
        back: z.string().min(1),
      }),
    )
    .min(1),
})

const TOOL: Anthropic.Tool = {
  name: TOOL_NAME,
  description: 'Gibt die fertigen Karteikarten zurück.',
  input_schema: {
    type: 'object',
    properties: {
      cards: {
        type: 'array',
        description: 'Die Karteikarten in der Reihenfolge des Dokuments.',
        items: {
          type: 'object',
          properties: {
            front: {
              type: 'string',
              description: 'Die Frage. Ein Satz, keine Aufzählung.',
            },
            back: {
              type: 'string',
              description: 'Die Antwort. Kurz und eigenständig verständlich.',
            },
          },
          required: ['front', 'back'],
        },
      },
    },
    required: ['cards'],
  },
}

const SYSTEM = `Du erstellst Karteikarten aus einem Lerntext.

Regeln:
- Eine Karte prüft genau eine Sache. Keine Sammelfragen.
- Die Rückseite muss ohne die Vorderseite verständlich sein.
- Formuliere in der Sprache des Ausgangstexts.
- Überspringe Inhaltsverzeichnis, Impressum, Literaturliste und Kopfzeilen.
- Lieber 10 gute Karten als 40 belanglose.

Gib das Ergebnis ausschliesslich über das Tool ${TOOL_NAME} zurück.`

export async function generateCards(text: string): Promise<Card[]> {
  const response = await client.messages.create({
    model: 'claude-opus-5',
    max_tokens: 16000,
    system: SYSTEM,
    tools: [TOOL],
    tool_choice: { type: 'tool', name: TOOL_NAME },
    messages: [
      {
        role: 'user',
        content: `Erstelle Karteikarten aus diesem Text:\n\n<text>\n${text}\n</text>`,
      },
    ],
  })

  if (response.stop_reason === 'refusal') {
    throw new Error('Das Modell hat die Verarbeitung dieses Texts abgelehnt.')
  }
  if (response.stop_reason === 'max_tokens') {
    throw new Error(
      'Das Dokument ist zu umfangreich — die Antwort wurde abgeschnitten.',
    )
  }

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock =>
      block.type === 'tool_use' && block.name === TOOL_NAME,
  )
  if (!toolUse) {
    throw new Error('Aus diesem Text liessen sich keine Karten ableiten.')
  }

  const parsed = CardsSchema.safeParse(toolUse.input)
  if (!parsed.success) {
    throw new Error('Das Modell hat die Karten in unerwartetem Format geliefert.')
  }

  return parsed.data.cards
}
