export interface ValidationIssue {
  path: string;
  message: string;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly issues?: ValidationIssue[];

  constructor(statusCode: number, code: string, message: string, issues?: ValidationIssue[]) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.issues = issues;
  }
}

export const badRequest = (message: string, code = 'BAD_REQUEST', issues?: ValidationIssue[]) =>
  new AppError(400, code, message, issues);

export const unauthorized = (message = 'Authentification requise.', code = 'UNAUTHORIZED') =>
  new AppError(401, code, message);

export const forbidden = (message = 'Action non autorisée.', code = 'FORBIDDEN') =>
  new AppError(403, code, message);

export const notFound = (message = 'Ressource introuvable.', code = 'NOT_FOUND') =>
  new AppError(404, code, message);

export const conflict = (message: string, code = 'CONFLICT') => new AppError(409, code, message);
