import { ErrorRequestHandler } from 'express'

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export const validation = (message: string) => new AppError(422, 'VALIDATION', message)

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } })
  } else if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON.' } })
  } else if (error?.type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' } })
  } else if (error?.code === '22021') {
    // PostgreSQL's code for text it can't store, such as a null character.
    res.status(422).json({ error: { code: 'VALIDATION', message: 'Text contains a character that is not allowed.' } })
  } else if (error instanceof URIError) {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'The address is not valid.' } })
  } else if (error?.expose && error.status >= 400 && error.status < 500) {
    // Other client errors raised while reading the body (bad charset, bad encoding…) keep their status.
    res.status(error.status).json({ error: { code: 'BAD_REQUEST', message: error.message } })
  } else {
    console.error(error)
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong.' } })
  }
}
