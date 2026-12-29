import pg from 'pg';

export type Row = Record<string, unknown>;

/** The part of a database client the app uses; both pg and PGlite can provide it. */
export interface Queryable {
  query<T extends Row>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface Db extends Queryable {
  /** Commits when `fn` resolves, rolls back when it rejects. */
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
}

export function createPool(): pg.Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');
  const pool = new pg.Pool({ connectionString });
  // Without a listener, losing an idle connection would crash the process.
  pool.on('error', (err) => console.error('Idle database connection failed', err));
  return pool;
}

export function createPgDb(pool: pg.Pool): Db {
  return {
    query: (sql, params) => pool.query(sql, params),
    async transaction(fn) {
      const client = await pool.connect();
      let broken = false;
      try {
        await client.query('BEGIN');
        const result = await fn(client);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {
          broken = true;
        });
        throw err;
      } finally {
        // Passing true discards the connection rather than returning it to the pool.
        client.release(broken);
      }
    },
  };
}
