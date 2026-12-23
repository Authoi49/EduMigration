import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  // eslint-disable-next-line no-var
  var _postgresPool: Pool | undefined;
}

function buildPoolConfig(): PoolConfig {
  const databaseUrl = process.env['DATABASE_URL']?.trim();
  const baseConfig: PoolConfig = {
    max: 10,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  };

  if (databaseUrl && !process.env['SQL_HOST']) {
    const isLocal =
      databaseUrl.includes('localhost') ||
      databaseUrl.includes('127.0.0.1') ||
      databaseUrl.includes('sslmode=disable');
    return {
      ...baseConfig,
      connectionString: databaseUrl,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    };
  }

  return {
    ...baseConfig,
    host: process.env['SQL_HOST'],
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
  };
}

function isIdleDisconnectError(err: Error & { code?: string }): boolean {
  const code = err?.code || '';
  const msg = err?.message || '';
  return (
    code === '57P01' ||
    code === 'ECONNRESET' ||
    code === 'EPIPE' ||
    /connection terminated unexpectedly/i.test(msg)
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err: Error & { code?: string }) => {
      if (isIdleDisconnectError(err)) {
        // Cloud SQL / Postgres closed an idle socket; pg.Pool will discard it and open a fresh one on the next query.
        return;
      }
      console.error('Unexpected SQL pool error:', err.message);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
export type Database = typeof db;
