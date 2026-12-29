import { writeAudit } from './audit.ts';
import type { Db, Queryable } from './db.ts';
import { ApiError } from './errors.ts';
import { orderConfirmation, type Mailer } from './mailer.ts';

export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'expired';

export interface OrderLine {
  productId: number;
  quantity: number;
}

export interface OrderItem extends OrderLine {
  name: string;
  unitPriceCents: number;
}

export interface Order {
  id: number;
  customerId: number;
  status: OrderStatus;
  createdAt: Date;
  items: OrderItem[];
  totalCents: number;
}

type OrderRow = Omit<Order, 'totalCents'>;

const SELECT_ORDERS = `
  SELECT o.id, o.customer_id AS "customerId", o.status, o.created_at AS "createdAt",
         (SELECT json_agg(json_build_object(
                   'productId', i.product_id, 'name', p.name,
                   'quantity', i.quantity, 'unitPriceCents', i.unit_price_cents)
                 ORDER BY i.product_id)
            FROM order_items i JOIN products p ON p.id = i.product_id
           WHERE i.order_id = o.id) AS items
    FROM orders o`;

function toOrder(row: OrderRow): Order {
  const totalCents = row.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  return { ...row, totalCents };
}

async function getOrder(db: Queryable, orderId: number): Promise<Order> {
  const { rows } = await db.query<OrderRow>(`${SELECT_ORDERS} WHERE o.id = $1`, [orderId]);
  const row = rows[0];
  if (!row) throw new Error(`Order ${orderId} disappeared`);
  return toOrder(row);
}

async function getCustomerEmail(db: Queryable, customerId: number): Promise<string> {
  const { rows } = await db.query<{ email: string }>('SELECT email FROM customers WHERE id = $1', [
    customerId,
  ]);
  if (!rows[0]) throw new ApiError(404, 'customer_not_found', `Customer ${customerId} not found`);
  return rows[0].email;
}

type ProductRow = { id: number; priceCents: number; stock: number };

/** Every stock change locks its products here first, in id order, so concurrent changes can't deadlock. */
async function lockProducts(tx: Queryable, productIds: number[]): Promise<Map<number, ProductRow>> {
  const { rows } = await tx.query<ProductRow>(
    `SELECT id, price_cents AS "priceCents", stock
       FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE`,
    [productIds],
  );
  return new Map(rows.map((row) => [row.id, row]));
}

export async function placeOrder(
  db: Db,
  mailer: Mailer,
  customerId: number,
  lines: OrderLine[],
): Promise<Order> {
  // The same product may appear on several lines.
  const quantities = new Map<number, number>();
  for (const { productId, quantity } of lines) {
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }
  const productIds = [...quantities.keys()];

  const { order, email } = await db.transaction(async (tx) => {
    const email = await getCustomerEmail(tx, customerId);
    const products = await lockProducts(tx, productIds);
    const prices: number[] = [];
    for (const [productId, quantity] of quantities) {
      const product = products.get(productId);
      if (!product) {
        throw new ApiError(422, 'product_not_found', `Product ${productId} not found`);
      }
      if (product.stock < quantity) {
        throw new ApiError(
          409,
          'insufficient_stock',
          `Product ${productId} has ${product.stock} in stock, ${quantity} requested`,
        );
      }
      prices.push(product.priceCents);
    }

    const inserted = await tx.query<{ id: number }>(
      'INSERT INTO orders (customer_id) VALUES ($1) RETURNING id',
      [customerId],
    );
    const orderId = inserted.rows[0]!.id;
    await tx.query(
      `INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents)
       SELECT $1, * FROM unnest($2::int[], $3::int[], $4::int[])`,
      [orderId, productIds, [...quantities.values()], prices],
    );
    await tx.query(
      `UPDATE products p SET stock = p.stock - i.quantity
         FROM order_items i WHERE i.order_id = $1 AND i.product_id = p.id`,
      [orderId],
    );

    const order = await getOrder(tx, orderId);
    await writeAudit(tx, {
      action: 'order.placed',
      orderId,
      details: { customerId, items: order.items, totalCents: order.totalCents },
    });
    return { order, email };
  });

  // Sent after commit so no one is emailed about an order that rolled back. The order stands
  // even if the email fails: reporting an error would invite the customer to order twice.
  try {
    await mailer.send(orderConfirmation(email, order));
  } catch (err) {
    console.error(`Confirmation email for order ${order.id} failed`, err);
  }
  return order;
}

export interface Page {
  limit: number;
  /** Only return orders with a lower id than this. */
  before?: number | undefined;
}

/** Newest first. */
export async function listOrders(db: Db, customerId: number, page: Page): Promise<Order[]> {
  await getCustomerEmail(db, customerId); // 404s for an unknown customer
  const { rows } = await db.query<OrderRow>(
    `${SELECT_ORDERS}
      WHERE o.customer_id = $1 AND ($2::int IS NULL OR o.id < $2)
      ORDER BY o.id DESC LIMIT $3`,
    [customerId, page.before ?? null, page.limit],
  );
  return rows.map(toOrder);
}

/**
 * Moves a pending order to a final status and puts its items back in stock.
 * Returns false, changing nothing, if the order is no longer pending.
 */
export async function closePendingOrder(
  tx: Queryable,
  orderId: number,
  status: 'cancelled' | 'expired',
): Promise<boolean> {
  const { rows } = await tx.query(
    `UPDATE orders SET status = $2 WHERE id = $1 AND status = 'pending' RETURNING id`,
    [orderId, status],
  );
  if (rows.length === 0) return false;

  const items = await tx.query<{ productId: number }>(
    'SELECT product_id AS "productId" FROM order_items WHERE order_id = $1',
    [orderId],
  );
  await lockProducts(
    tx,
    items.rows.map((item) => item.productId),
  );
  await tx.query(
    `UPDATE products p SET stock = p.stock + i.quantity
       FROM order_items i WHERE i.order_id = $1 AND i.product_id = p.id`,
    [orderId],
  );
  return true;
}

export async function cancelOrder(db: Db, customerId: number, orderId: number): Promise<Order> {
  return db.transaction(async (tx) => {
    const { rows } = await tx.query('SELECT id FROM orders WHERE id = $1 AND customer_id = $2', [
      orderId,
      customerId,
    ]);
    if (rows.length === 0) {
      throw new ApiError(404, 'order_not_found', `Order ${orderId} not found`);
    }
    const cancelled = await closePendingOrder(tx, orderId, 'cancelled');
    const order = await getOrder(tx, orderId);
    if (!cancelled) {
      throw new ApiError(
        409,
        'order_not_cancellable',
        `Order ${orderId} is ${order.status}; only pending orders can be cancelled`,
      );
    }
    return order;
  });
}
