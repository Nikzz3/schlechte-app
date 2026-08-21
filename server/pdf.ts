import { createRequire } from 'node:module'

// pdf-parse hat kein ESM-Entry und liest beim Import von 'pdf-parse' eine
// Testdatei ein. Der lib-Pfad umgeht beides.
const require = createRequire(import.meta.url)
const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
  data: Buffer,
  options?: { max?: number },
) => Promise<{ text: string; numpages: number; numrender: number }>

export const MAX_PAGES = 30

export type ExtractedPdf = {
  text: string
  pagesRead: number
  pagesTotal: number
}

/** Zeilen, die nur aus einer Seitenzahl bestehen ("12", "- 12 -", "Seite 12"). */
const PAGE_NUMBER_LINE = /^(seite\s*)?[-–—\s]*\d{1,4}([-–—\s]*|\s*\/\s*\d{1,4})$/i

function clean(raw: string): string {
  return raw
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0 && !PAGE_NUMBER_LINE.test(line))
    .join('\n')
}

export async function extractPdfText(buffer: Buffer): Promise<ExtractedPdf> {
  const data = await pdfParse(buffer, { max: MAX_PAGES })
  return {
    text: clean(data.text),
    pagesRead: data.numrender,
    pagesTotal: data.numpages,
  }
}
