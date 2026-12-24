import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, errorMessage } from '@/services/api';

export const emailField = z.string().trim().min(1, 'Enter your email address.').pipe(z.email('Enter a valid email address.'));
export const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .refine((p) => new TextEncoder().encode(p).length <= 72, 'Use 72 characters or fewer.')
  .refine((p) => /\p{L}/u.test(p) && /[^\p{L}]/u.test(p), 'Include a letter and a number or symbol.');

/** Puts server-side field errors on their fields, and anything else above the form. */
export function applyServerError<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>, fields: Path<T>[]) {
  if (e instanceof ApiError) {
    const known = fields.filter((f) => e.fields[f]);
    known.forEach((f) => setError(f, { message: e.fields[f] }));
    if (known.length) return;
  }
  setError('root', { message: errorMessage(e) });
}
