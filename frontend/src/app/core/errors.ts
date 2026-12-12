import { HttpErrorResponse } from '@angular/common/http';

export interface ErrorInfo {
  message: string;
  code?: string;
}

/** Turns any HTTP failure into a friendly message (and the server's error code, if there is one). */
export function errorInfo(e: unknown): ErrorInfo {
  if (e instanceof HttpErrorResponse) {
    const body = e.error;
    if (body && typeof body === 'object' && 'message' in body) {
      return { message: String(body.message), code: body.code ? String(body.code) : undefined };
    }
    if (e.status === 0) {
      return { message: "We can't reach the server right now. Check your connection and try again." };
    }
    if (e.status === 413) {
      return { message: 'That file is too large.' };
    }
    if (e.status >= 500) {
      return { message: 'Something went wrong on our side. Please try again in a moment.' };
    }
  }
  return { message: 'Something went wrong. Please try again.' };
}
