// The planted bugs. Each is one edit to the API in api/, and each still passes `tsc`.

export interface Bug {
  id: string;
  /** What goes wrong when it ships. */
  effect: string;
  file: string;
  find: string;
  replace: string;
  /** The rule that should report it, without its plugin prefix. */
  rule: string;
  /** Whether the rule needs TypeScript's types. */
  typed: boolean;
}

export const bugs: Bug[] = [
  // #region floating
  {
    id: 'floating-email',
    effect: 'A failed confirmation email escapes the try/catch as an unhandled rejection',
    file: 'src/orders.ts',
    find: 'await mailer.send(orderConfirmation(email, order));',
    replace: 'mailer.send(orderConfirmation(email, order));',
    rule: 'no-floating-promises',
    typed: true,
  },
  // #endregion floating
  {
    id: 'foreach-async',
    effect: 'The nightly job returns its counts before any order has expired',
    file: 'src/jobs/expire-orders.ts',
    find: 'for (const { id } of rows) {',
    replace: 'rows.forEach(async ({ id }) => {',
    rule: 'no-misused-promises',
    typed: true,
  },
  {
    id: 'promise-condition',
    effect: 'Cancelling an order that is already paid answers 200',
    file: 'src/orders.ts',
    find: "const cancelled = await closePendingOrder(tx, orderId, 'cancelled');",
    replace: "const cancelled = closePendingOrder(tx, orderId, 'cancelled');",
    rule: 'no-misused-promises',
    typed: true,
  },
  {
    id: 'object-in-message',
    effect: 'The error message says "Order [object Object] is paid"',
    file: 'src/orders.ts',
    find: '`Order ${orderId} is ${order.status}; only',
    replace: '`Order ${order} is ${order.status}; only',
    rule: 'restrict-template-expressions',
    typed: true,
  },
  {
    id: 'throw-object',
    effect: 'An unknown customer gets a 500 instead of a 404',
    file: 'src/orders.ts',
    find: "throw new ApiError(404, 'customer_not_found', `Customer ${customerId} not found`);",
    replace: "throw { status: 404, code: 'customer_not_found' };",
    rule: 'only-throw-error',
    typed: true,
  },
  {
    id: 'untyped-json',
    effect: 'A misspelled field reads as undefined and nothing complains',
    file: 'src/orders.ts',
    find: 'return { ...row, totalCents };',
    replace: 'const copy = JSON.parse(JSON.stringify(row));\n  return { ...copy, totalCents };',
    rule: 'no-unsafe-assignment',
    typed: true,
  },
  {
    id: 'unused-result',
    effect: 'A cap on the page size is worked out and never applied',
    file: 'src/orders.ts',
    find: 'const { rows } = await db.query<OrderRow>(\n    `${SELECT_ORDERS}\n',
    replace:
      'const limit = Math.min(page.limit, 50);\n  const { rows } = await db.query<OrderRow>(\n    `${SELECT_ORDERS}\n',
    rule: 'no-unused-vars',
    typed: false,
  },
  {
    id: 'impossible-range',
    effect: 'The range check lets a quantity of 0 through',
    file: 'src/validation.ts',
    find: "if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > max) {",
    replace:
      "if (typeof value !== 'number' || !Number.isInteger(value) || (value < 1 && value > 10_000)) {",
    rule: 'const-comparisons',
    typed: false,
  },
];
