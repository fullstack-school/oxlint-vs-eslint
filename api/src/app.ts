import express, { type ErrorRequestHandler, type Express } from 'express';
import type { Db } from './db.ts';
import { ApiError } from './errors.ts';
import type { Mailer } from './mailer.ts';
import { cancelOrder, listOrders, placeOrder } from './orders.ts';
import { parseId, parseOrderLines, parsePage } from './validation.ts';

/** Express's own client errors, such as malformed JSON, carry a 4xx status. */
function isClientError(err: unknown): err is Error & { status: number } {
  return (
    err instanceof Error &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
  );
}

// Express recognises error handlers by their four parameters.
const handleError: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
  } else if (err instanceof ApiError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
  } else if (isClientError(err)) {
    res.status(err.status).json({ error: { code: 'invalid_request', message: err.message } });
  } else {
    console.error(err);
    res.status(500).json({ error: { code: 'internal', message: 'Internal server error' } });
  }
};

export function createApp(db: Db, mailer: Mailer): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.post('/customers/:customerId/orders', async (req, res) => {
    const customerId = parseId(req.params.customerId, 'customerId');
    const lines = parseOrderLines(req.body);
    res.status(201).json(await placeOrder(db, mailer, customerId, lines));
  });

  app.get('/customers/:customerId/orders', async (req, res) => {
    const customerId = parseId(req.params.customerId, 'customerId');
    res.json({ orders: await listOrders(db, customerId, parsePage(req.query)) });
  });

  app.post('/customers/:customerId/orders/:orderId/cancel', async (req, res) => {
    const customerId = parseId(req.params.customerId, 'customerId');
    const orderId = parseId(req.params.orderId, 'orderId');
    res.json(await cancelOrder(db, customerId, orderId));
  });

  app.use(() => {
    throw new ApiError(404, 'not_found', 'Route not found');
  });
  app.use(handleError);
  return app;
}
