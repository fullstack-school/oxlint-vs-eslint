import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Db } from '../src/db.ts';
import { expireUnpaidOrders } from '../src/jobs/expire-orders.ts';
import { startApi } from './helpers.ts';

const age = (db: Db, orderId: number, hours: number) =>
  db.query(`UPDATE orders SET created_at = now() - $2::int * interval '1 hour' WHERE id = $1`, [
    orderId,
    hours,
  ]);

const statuses = async (db: Db) => {
  const { rows } = await db.query<{ status: string }>('SELECT status FROM orders ORDER BY id');
  return rows.map((row) => row.status);
};

test('expires only old unpaid orders and restocks them once', async (t) => {
  const api = await startApi(t);
  const old = await api.order(1, [1, 2], [2, 1]);
  const paid = await api.order(1, [1, 1]);
  const recent = await api.order(1, [1, 1]);
  await api.db.query(`UPDATE orders SET status = 'paid' WHERE id = $1`, [paid.id]);
  await age(api.db, old.id, 25);
  await age(api.db, paid.id, 25);
  await age(api.db, recent.id, 23);

  assert.deepEqual(await expireUnpaidOrders(api.db, 24), { expired: 1, failed: 0 });
  assert.deepEqual(await statuses(api.db), ['expired', 'paid', 'pending']);
  assert.deepEqual(await api.stock(), [8, 5]);

  assert.deepEqual(await expireUnpaidOrders(api.db, 24), { expired: 0, failed: 0 });
  assert.deepEqual(await api.stock(), [8, 5]);
});

test('one failing order does not stop the others', async (t) => {
  const api = await startApi(t);
  t.mock.method(console, 'error', () => {});
  const first = await api.order(1, [1, 1]);
  const second = await api.order(1, [2, 1]);
  await age(api.db, first.id, 25);
  await age(api.db, second.id, 25);
  // Restocking mugs now overflows the integer column.
  await api.db.query('UPDATE products SET stock = 2147483647 WHERE id = 1');

  assert.deepEqual(await expireUnpaidOrders(api.db, 24), { expired: 1, failed: 1 });
  assert.deepEqual(await statuses(api.db), ['pending', 'expired']);
});
