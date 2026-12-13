import type { ZodType } from 'zod';
import { badRequest, type ValidationIssue } from './errors';

/** Valide une entrée avec Zod et lève une AppError 400 lisible par le mobile. */
export function parseInput<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issues: ValidationIssue[] = result.error.issues.map((issue) => ({
      path: issue.path.map(String).join('.'),
      message: issue.message,
    }));
    throw badRequest('Certains champs sont invalides.', 'VALIDATION_ERROR', issues);
  }
  return result.data;
}

export function toBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}
