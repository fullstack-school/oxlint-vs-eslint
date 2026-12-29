import type { Queryable, Row } from './db.ts';

export interface AuditEntry {
  action: 'order.placed';
  orderId: number;
  details: Row;
}

/** Pass the transaction making the change, so the entry exists exactly when the change does. */
export async function writeAudit(tx: Queryable, entry: AuditEntry): Promise<void> {
  await tx.query('INSERT INTO audit_log (action, order_id, details) VALUES ($1, $2, $3)', [
    entry.action,
    entry.orderId,
    entry.details,
  ]);
}
