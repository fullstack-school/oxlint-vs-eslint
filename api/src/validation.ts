import { ApiError } from './errors.ts';
import type { OrderLine, Page } from './orders.ts';

const MAX_ID = 2 ** 31 - 1; // Postgres integer
const MAX_LINES = 100;
const MAX_QUANTITY = 10_000;
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

const invalid = (message: string) => new ApiError(400, 'invalid_request', message);

function checkInt(value: unknown, name: string, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > max) {
    throw invalid(`${name} must be an integer from 1 to ${max}`);
  }
  return value;
}

/** For path and query parameters, which arrive as strings. */
function parseIntParam(value: unknown, name: string, max: number): number {
  const isDigits = typeof value === 'string' && /^\d+$/.test(value);
  return checkInt(isDigits ? Number(value) : undefined, name, max);
}

export const parseId = (value: unknown, name: string): number => parseIntParam(value, name, MAX_ID);

export function parsePage(query: Record<string, unknown>): Page {
  return {
    limit:
      query.limit === undefined
        ? DEFAULT_PAGE_SIZE
        : parseIntParam(query.limit, 'limit', MAX_PAGE_SIZE),
    before: query.before === undefined ? undefined : parseId(query.before, 'before'),
  };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export function parseOrderLines(body: unknown): OrderLine[] {
  const items: unknown = isObject(body) ? body.items : undefined;
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_LINES) {
    throw invalid(`items must be an array of 1 to ${MAX_LINES} entries`);
  }
  return items.map((item: unknown, i) => {
    if (!isObject(item)) throw invalid(`items[${i}] must be an object`);
    return {
      productId: checkInt(item.productId, `items[${i}].productId`, MAX_ID),
      quantity: checkInt(item.quantity, `items[${i}].quantity`, MAX_QUANTITY),
    };
  });
}
