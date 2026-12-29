import type { Db } from '../db.ts';
import { closePendingOrder } from '../orders.ts';

export interface ExpireResult {
  expired: number;
  failed: number;
}

/**
 * Expires orders left unpaid for longer than `maxAgeHours` and restocks their items.
 * Each order gets its own transaction, so locks are brief and one failure doesn't block the rest.
 * Safe to re-run, or to run while customers are paying or cancelling.
 */
export async function expireUnpaidOrders(db: Db, maxAgeHours: number): Promise<ExpireResult> {
  const { rows } = await db.query<{ id: number }>(
    `SELECT id FROM orders
      WHERE status = 'pending' AND created_at < now() - $1::float8 * interval '1 hour'
      ORDER BY id`,
    [maxAgeHours],
  );

  const result: ExpireResult = { expired: 0, failed: 0 };
  for (const { id } of rows) {
    try {
      if (await db.transaction((tx) => closePendingOrder(tx, id, 'expired'))) result.expired++;
    } catch (err) {
      result.failed++;
      console.error(`Failed to expire order ${id}`, err);
    }
  }
  return result;
}
