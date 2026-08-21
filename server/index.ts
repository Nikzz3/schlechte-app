import 'dotenv/config'
import express from 'express'
import multer from 'multer'
import { generateCards } from './cards.js'
import { extractPdfText, MAX_PAGES } from './pdf.js'
import type { CardsResponse } from '../shared/types.js'

const PORT = Number(process.env.PORT ?? 3001)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    cb(null, file.mimetype === 'application/pdf')
  },
})

const app = express()

app.post('/api/cards', upload.single('pdf'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Bitte eine PDF-Datei hochladen.' })
    return
  }

  try {
    const pdf = await extractPdfText(req.file.buffer)

    if (pdf.text.length < 200) {
      res.status(422).json({
        error:
          'Aus dieser Datei konnte kein Text gelesen werden. Gescannte PDFs werden nicht unterstützt.',
      })
      return
    }

    const cards = await generateCards(pdf.text)
    const body: CardsResponse = {
      cards,
      pagesRead: pdf.pagesRead,
      pagesTotal: pdf.pagesTotal,
    }
    res.json(body)
  } catch (err) {
    console.error(err)
    const message =
      err instanceof Error ? err.message : 'Unbekannter Fehler beim Verarbeiten.'
    res.status(500).json({ error: message })
  }
})

// multer-Fehler (zu gross, falscher Typ) landen hier
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'Die Datei ist grösser als 10 MB.' })
      return
    }
    console.error(err)
    res.status(500).json({ error: 'Upload fehlgeschlagen.' })
  },
)

app.listen(PORT, () => {
  console.log(`Karteikarten-Server auf http://localhost:${PORT}`)
  console.log(`Es werden maximal ${MAX_PAGES} Seiten pro PDF gelesen.`)
})
