import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from '../server/createApp.ts';

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const url = req.url || '/';
  // Ensure Express always receives the /api prefix even if a proxy strips it during rewrite
  if (url !== '/api' && !url.startsWith('/api/') && !url.startsWith('/api?')) {
    req.url = `/api${url.startsWith('/') ? url : `/${url}`}`;
  }
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
