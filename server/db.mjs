import { loadEnvFile } from 'node:process';
import pg from 'pg';

try {
  loadEnvFile('.env');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

export function createPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Configura DATABASE_URL en el archivo .env.');
  }
  return new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
}
