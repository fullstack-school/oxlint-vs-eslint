# Orders API

Needs Node 24. Set `DATABASE_URL` to a Postgres database, then:

```sh
npm install
npm run db:schema          # create the tables; safe to repeat
npm start                  # PORT, default 3000
npm run job:expire-orders  # run nightly from cron; ORDER_EXPIRY_HOURS, default 24
```

There are no endpoints for customers, products or payments: add rows with SQL, and have whatever
takes payment run `UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'`.

**There is no authentication.** Anyone who can reach the API can act as any customer.

| Endpoint | |
| --- | --- |
| `POST /customers/:customerId/orders` | Place an order: `{"items": [{"productId": 1, "quantity": 2}]}` |
| `GET /customers/:customerId/orders` | List orders, newest first. `?limit=` (default 50, max 100), `?before=<order id>` for the next page |
| `POST /customers/:customerId/orders/:orderId/cancel` | Cancel a pending order and restock it |

Errors look like `{"error": {"code": "insufficient_stock", "message": "..."}}`. Prices are in cents.

Checks: `npm run typecheck`, `npm run lint`, `npm test`. Tests need no database server.
