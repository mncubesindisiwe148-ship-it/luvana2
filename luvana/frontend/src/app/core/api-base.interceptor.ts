import { HttpInterceptorFn } from '@angular/common/http';
import { config } from './config';

/** Sends every /api/... call to the backend's own address when the app is hosted on a different site. */
export const apiBaseInterceptor: HttpInterceptorFn = (req, next) =>
  config.apiBase && req.url.startsWith('/api/') ? next(req.clone({ url: config.apiBase + req.url })) : next(req);
