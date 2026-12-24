import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { logger } from '../config/logger.js';
import { AppError, notFound } from '../utils/errors.js';

export const routeNotFound = () => {
  throw notFound('Endpoint');
};

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);
  const e = translate(err);
  if (e.status >= 500 && e.code === 'internal') logger.error({ err, method: req.method, path: req.path }, 'Unhandled error');
  res.status(e.status).json({ error: { code: e.code, message: e.message, details: e.details } });
}

function translate(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof z.ZodError) {
    const fields = Object.fromEntries(err.issues.map((i) => [i.path.join('.') || 'form', i.message]));
    return new AppError(400, 'validation', err.issues[0]?.message ?? 'Check the form and try again.', { fields });
  }
  if (err instanceof multer.MulterError) {
    return err.code === 'LIMIT_FILE_SIZE'
      ? new AppError(413, 'file_too_large', 'That file is larger than 4 MB. Upload a smaller PDF.')
      : new AppError(400, 'upload', 'Send one PDF file.');
  }
  const { status, type } = err as { status?: number; type?: string };
  if (type === 'entity.too.large') return new AppError(413, 'too_large', 'That request is too large.');
  if (type === 'entity.parse.failed') return new AppError(400, 'bad_json', 'The request body is not valid JSON.');
  if (status && status >= 400 && status < 500) return new AppError(status, 'bad_request', 'The request could not be processed.');
  return new AppError(500, 'internal', 'Something went wrong on our side. Try again.');
}
