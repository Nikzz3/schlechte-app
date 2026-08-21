export type Card = {
  front: string
  back: string
}

export type CardsResponse = {
  cards: Card[]
  /** Seiten, die tatsächlich gelesen wurden */
  pagesRead: number
  /** Seiten, die das PDF insgesamt hat */
  pagesTotal: number
}

export type ApiError = {
  error: string
}
