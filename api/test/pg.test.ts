// Runs the real entry points against PGlite through the pg driver. The other tests bypass pg.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import type { Order } from '../src/orders.ts';

test('schema, server and expiry entry points work through pg', { timeout: 60_000 }, async (t) => {
  const pglite = await PGlite.create();
  t.after(() => pglite.close());
  const socket = new PGLiteSocketServer({ db: pglite, port: 0, maxConnections: 5 });
  await socket.start();
  t.after(() => socket.stop());

  const start = (script: string) =>
    spawn(process.execPath, [fileURLToPath(new URL(`../src/bin/${script}`, import.meta.url))], {
      env: {
        ...process.env,
        PORT: '0',
        DATABASE_URL: `postgres://postgres@${socket.getServerConn()}/postgres`,
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
  const run = async (script: string) => {
    const child = start(script);
    child.stdout.resume();
    assert.deepEqual(await once(child, 'close'), [0, null], script);
  };

  await run('apply-schema.ts');
  await pglite.exec(`
    INSERT INTO customers (name, email) VALUES ('Ada', 'ada@example.com');
    INSERT INTO products (name, price_cents, stock) VALUES ('Mug', 1250, 10);
  `);

  const server = start('server.ts');
  t.after(() => server.kill('SIGKILL'));
  const [output] = (await once(server.stdout, 'data')) as [Buffer];
  const port = /port (\d+)/.exec(output.toString())?.[1];
  assert.ok(port, 'server prints its port');
  const url = `http://localhost:${port}/customers/1/orders`;
  const buy = (quantity: number) =>
    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items: [{ productId: 1, quantity }] }),
    });

  const placed = await buy(2);
  assert.equal(placed.status, 201);
  const order = (await placed.json()) as Order;
  // A rolled-back transaction must leave its pooled connection usable.
  assert.equal((await buy(9)).status, 409);
  assert.equal((await buy(1)).status, 201);
  assert.equal((await fetch(`${url}/${order.id}/cancel`, { method: 'POST' })).status, 200);

  await pglite.exec(`UPDATE orders SET created_at = now() - interval '2 days'`);
  await run('expire-orders.ts');

  const { orders } = (await (await fetch(url)).json()) as { orders: Order[] };
  assert.deepEqual(
    orders.map((o) => o.status),
    ['expired', 'cancelled'],
  );
  const { rows } = await pglite.query('SELECT stock FROM products');
  assert.deepEqual(rows, [{ stock: 10 }]);

  server.kill('SIGTERM');
  assert.deepEqual(await once(server, 'exit'), [0, null]);
});
