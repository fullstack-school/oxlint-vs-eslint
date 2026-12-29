import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import type { TestContext } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createApp } from '../src/app.ts';
import type { Db } from '../src/db.ts';
import type { Email } from '../src/mailer.ts';
import type { Order } from '../src/orders.ts';

const schema = await readFile(new URL('../src/schema.sql', import.meta.url), 'utf8');

export interface ErrorBody {
  error: { code: string; message: string };
}

/**
 * A running API on its own in-memory database, seeded with customers 1 (Ada) and 2 (Bob)
 * and products 1 (Mug, 12.50, 10 in stock) and 2 (Pen, 2.00, 5 in stock).
 */
export async function startApi(t: TestContext) {
  const pglite = await PGlite.create();
  t.after(() => pglite.close());
  await pglite.exec(schema);
  await pglite.exec(`
    INSERT INTO customers (name, email) VALUES ('Ada', 'ada@example.com'), ('Bob', 'bob@example.com');
    INSERT INTO products (name, price_cents, stock) VALUES ('Mug', 1250, 10), ('Pen', 200, 5);
  `);
  const db: Db = {
    query: (sql, params) => pglite.query(sql, params),
    transaction: (fn) => pglite.transaction((tx) => fn(tx)),
  };

  const sent: Email[] = [];
  const mailer = {
    send(email: Email): Promise<void> {
      sent.push(email);
      return Promise.resolve();
    },
  };

  const server = createApp(db, mailer).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;

  async function request<T>(method: string, path: string, body?: unknown) {
    const res = await fetch(`http://localhost:${port}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      // Strings are sent as they are, so tests can send malformed JSON.
      body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as T };
  }

  return {
    db,
    mailer,
    sent,
    request,
    async order(customerId: number, ...items: [productId: number, quantity: number][]) {
      const res = await request<Order>('POST', `/customers/${customerId}/orders`, {
        items: items.map(([productId, quantity]) => ({ productId, quantity })),
      });
      if (res.status !== 201) throw new Error(`Order failed: ${JSON.stringify(res.body)}`);
      return res.body;
    },
    async stock() {
      const { rows } = await db.query<{ stock: number }>('SELECT stock FROM products ORDER BY id');
      return rows.map((row) => row.stock);
    },
    async count(table: 'orders' | 'audit_log') {
      const { rows } = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
      return rows[0]!.n;
    },
  };
}
