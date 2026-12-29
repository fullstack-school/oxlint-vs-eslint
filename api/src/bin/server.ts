import { createApp } from '../app.ts';
import { createPgDb, createPool } from '../db.ts';
import { consoleMailer } from '../mailer.ts';

const pool = createPool();
const port = Number(process.env.PORT ?? 3000);

const server = createApp(createPgDb(pool), consoleMailer).listen(port, (err) => {
  if (err) throw err;
  const address = server.address();
  // With PORT=0 the system picks the port, so print the actual one.
  console.log(`Listening on port ${typeof address === 'object' ? address?.port : address}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    // Let in-flight requests finish before closing their database connections.
    server.close(() => void pool.end());
  });
}
