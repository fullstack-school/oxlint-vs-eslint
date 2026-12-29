import type { Order } from './orders.ts';

export interface Email {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(email: Email): Promise<void>;
}

/** Writes emails to stdout instead of delivering them. Replace with a real provider to go live. */
export const consoleMailer: Mailer = {
  send(email) {
    console.log(`[mail] to=${email.to} subject="${email.subject}"\n${email.text}`);
    return Promise.resolve();
  },
};

const formatCents = (cents: number): string => (cents / 100).toFixed(2);

export function orderConfirmation(to: string, order: Order): Email {
  const lines = order.items.map(
    (item) => `${item.quantity} x ${item.name} @ ${formatCents(item.unitPriceCents)}`,
  );
  return {
    to,
    subject: `Order #${order.id} confirmed`,
    text: [...lines, `Total: ${formatCents(order.totalCents)}`].join('\n'),
  };
}
