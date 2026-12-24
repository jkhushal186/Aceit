import app from '../server.ts';

// Vercel forwards /api/* requests to the existing Express API without
// changing its route handlers or response formats.
export default app;
