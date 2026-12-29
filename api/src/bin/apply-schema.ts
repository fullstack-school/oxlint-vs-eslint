import { readFile } from 'node:fs/promises';
import { createPool } from '../db.ts';

const pool = createPool();
try {
  await pool.query(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));
  console.log('Schema applied');
} finally {
  await pool.end();
}
