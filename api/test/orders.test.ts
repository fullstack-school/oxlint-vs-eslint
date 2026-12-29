import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from '../src/orders.ts';
import { startApi, type ErrorBody } from './helpers.ts';

test('placing an order takes stock, writes an audit entry and emails the customer', async (t) => {
  const api = await startApi(t);
  const res = await api.request<Order>('POST', '/customers/1/orders', {
    items: [
      { productId: 2, quantity: 1 },
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 2 },
    ],
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.status, 'pending');
  assert.equal(res.body.customerId, 1);
  assert.equal(res.body.totalCents, 3100);
  assert.deepEqual(res.body.items, [
    { productId: 1, name: 'Mug', quantity: 2, unitPriceCents: 1250 },
    { productId: 2, name: 'Pen', quantity: 3, unitPriceCents: 200 },
  ]);
  assert.deepEqual(await api.stock(), [8, 2]);

  const audit = await api.db.query('SELECT action, order_id, details FROM audit_log');
  assert.deepEqual(audit.rows, [
    {
      action: 'order.placed',
      order_id: res.body.id,
      details: { customerId: 1, items: res.body.items, totalCents: 3100 },
    },
  ]);
  assert.deepEqual(api.sent, [
    {
      to: 'ada@example.com',
      subject: `Order #${res.body.id} confirmed`,
      text: '2 x Mug @ 12.50\n3 x Pen @ 2.00\nTotal: 31.00',
    },
  ]);
});

test('a rejected order leaves no trace', async (t) => {
  const api = await startApi(t);
  const cases = [
    { customer: 1, items: [[1, 1], [2, 6]], status: 409, code: 'insufficient_stock' },
    // Each line fits the stock on its own, but not together.
    { customer: 1, items: [[2, 3], [2, 3]], status: 409, code: 'insufficient_stock' },
    { customer: 1, items: [[1, 1], [99, 1]], status: 422, code: 'product_not_found' },
    { customer: 99, items: [[1, 1]], status: 404, code: 'customer_not_found' },
  ];
  for (const { customer, items, status, code } of cases) {
    const res = await api.request<ErrorBody>('POST', `/customers/${customer}/orders`, {
      items: items.map(([productId, quantity]) => ({ productId, quantity })),
    });
    assert.equal(res.status, status);
    assert.equal(res.body.error.code, code);
  }
  assert.deepEqual(await api.stock(), [10, 5]);
  assert.equal(await api.count('orders'), 0);
  assert.equal(await api.count('audit_log'), 0);
  assert.equal(api.sent.length, 0);
});

test('an order stands when its confirmation email fails', async (t) => {
  const api = await startApi(t);
  const log = t.mock.method(console, 'error', () => {});
  t.mock.method(api.mailer, 'send', () => Promise.reject(new Error('smtp down')));
  await api.order(1, [1, 1]);
  assert.deepEqual(await api.stock(), [9, 5]);
  assert.equal(log.mock.callCount(), 1);
});

test('invalid requests are rejected with 400', async (t) => {
  const api = await startApi(t);
  const bodies = [
    undefined,
    '{"items":',
    {},
    { items: [] },
    { items: [null] },
    { items: [{ productId: 1 }] },
    { items: [{ productId: 1, quantity: 0 }] },
    { items: [{ productId: 1, quantity: 1.5 }] },
    { items: [{ productId: '1', quantity: 1 }] },
    { items: [{ productId: 2 ** 31, quantity: 1 }] },
  ];
  for (const body of bodies) {
    const res = await api.request<ErrorBody>('POST', '/customers/1/orders', body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.body.error.code, 'invalid_request');
  }
  for (const path of ['/customers/abc/orders', '/customers/1/orders?limit=101']) {
    assert.equal((await api.request('GET', path)).status, 400, path);
  }
  assert.equal(await api.count('orders'), 0);
});

test('unexpected errors return a 500 without details', async (t) => {
  const api = await startApi(t);
  t.mock.method(console, 'error', () => {});
  await api.db.query('ALTER TABLE orders RENAME TO gone');
  const res = await api.request('GET', '/customers/1/orders');
  assert.equal(res.status, 500);
  assert.deepEqual(res.body, { error: { code: 'internal', message: 'Internal server error' } });
});

test("listing returns only the customer's orders, newest first, in pages", async (t) => {
  const api = await startApi(t);
  const first = await api.order(1, [1, 1]);
  await api.order(2, [1, 1]);
  const second = await api.order(1, [2, 1]);
  const third = await api.order(1, [2, 1]);
  const list = (query = '') =>
    api.request<{ orders: Order[] }>('GET', `/customers/1/orders${query}`);

  assert.deepEqual((await list()).body.orders, [third, second, first]);
  assert.deepEqual((await list('?limit=2')).body.orders, [third, second]);
  assert.deepEqual((await list(`?limit=2&before=${second.id}`)).body.orders, [first]);
  assert.equal((await api.request('GET', '/customers/99/orders')).status, 404);
});

test('orders keep the price they were placed at', async (t) => {
  const api = await startApi(t);
  await api.order(1, [1, 1]);
  await api.db.query('UPDATE products SET price_cents = 9999 WHERE id = 1');
  const res = await api.request<{ orders: Order[] }>('GET', '/customers/1/orders');
  assert.equal(res.body.orders[0]?.totalCents, 1250);
});

test('cancelling restores stock, once', async (t) => {
  const api = await startApi(t);
  const { id } = await api.order(1, [1, 3], [2, 1]);
  const path = `/customers/1/orders/${id}/cancel`;

  const res = await api.request<Order>('POST', path);
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'cancelled');
  assert.deepEqual(await api.stock(), [10, 5]);

  const again = await api.request<ErrorBody>('POST', path);
  assert.equal(again.status, 409);
  assert.equal(again.body.error.code, 'order_not_cancellable');
  assert.deepEqual(await api.stock(), [10, 5]);
});

test("customers cannot cancel paid orders or other customers' orders", async (t) => {
  const api = await startApi(t);
  const { id } = await api.order(1, [1, 3]);
  assert.equal((await api.request('POST', `/customers/2/orders/${id}/cancel`)).status, 404);

  await api.db.query(`UPDATE orders SET status = 'paid' WHERE id = $1`, [id]);
  assert.equal((await api.request('POST', `/customers/1/orders/${id}/cancel`)).status, 409);
  assert.deepEqual(await api.stock(), [7, 5]);
});
