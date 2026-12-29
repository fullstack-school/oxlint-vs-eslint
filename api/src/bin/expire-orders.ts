import { createPgDb, createPool } from '../db.ts';
import { expireUnpaidOrders } from '../jobs/expire-orders.ts';

const maxAgeHours = Number(process.env.ORDER_EXPIRY_HOURS ?? 24);
if (!(maxAgeHours > 0)) throw new Error('ORDER_EXPIRY_HOURS must be a positive number');

const pool = createPool();
try {
  const { expired, failed } = await expireUnpaidOrders(createPgDb(pool), maxAgeHours);
  console.log(`Expired ${expired} unpaid orders, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
} finally {
  await pool.end();
}
