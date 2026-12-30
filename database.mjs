import { AsyncLocalStorage } from 'node:async_hooks'
import pg from 'pg'

const { Pool } = pg

const databaseUrl = process.env.DATABASE_URL?.trim()
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required. Set it to a PostgreSQL connection URL.')
}

let databaseHost = ''
let databaseSslMode = ''
try {
  const parsedDatabaseUrl = new URL(databaseUrl)
  databaseHost = parsedDatabaseUrl.hostname.toLowerCase()
  databaseSslMode = parsedDatabaseUrl.searchParams.get('sslmode')?.toLowerCase() || ''
} catch {
  // PostgreSQL connection strings are validated by pg.
}

const localHost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(databaseHost)
const sslEnabled = !localHost && (
  process.env.DATABASE_SSL?.toLowerCase() === 'true'
  || process.env.PGSSLMODE?.toLowerCase() === 'require'
  || databaseSslMode === 'require'
)

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: sslEnabled ? { rejectUnauthorized: false } : false,
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 5000,
})

pool.on('error', error => {
  console.error('Unexpected PostgreSQL pool error:', error)
})

async function checkConnection() {
  const result = await pool.query('SELECT NOW() AS "now"')
  return result.rows[0]?.now
}

const transactionContext = new AsyncLocalStorage()

async function execute(sql, params = []) {
  const context = transactionContext.getStore()
  if (context?.client) {
    return context.client.query(sql, params)
  }
  return pool.query(sql, params)
}

async function exec(sql) {
  const context = transactionContext.getStore()
  if (/^\s*BEGIN\b/i.test(sql)) {
    if (!context) return pool.query(sql)
    if (!context.client) {
      const client = await pool.connect()
      let keepClient = false
      let acquisitionError
      try {
        const result = await client.query(sql)
        context.client = client
        keepClient = true
        return result
      } catch (error) {
        acquisitionError = error
        throw error
      } finally {
        if (!keepClient) client.release(acquisitionError)
      }
    }
    return context.client.query(sql)
  }
  if (/^\s*(COMMIT|ROLLBACK)\b/i.test(sql)) {
    if (!context?.client) return pool.query(sql)
    try {
      return await context.client.query(sql)
    } finally {
      context.client.release()
      context.client = null
    }
  }
  return execute(sql)
}

function prepare(sql) {
  return {
    async get(...params) {
      const result = await execute(sql, params)
      return result.rows[0]
    },
    async all(...params) {
      const result = await execute(sql, params)
      return result.rows
    },
    async run(...params) {
      let querySql = sql
      const isInsert = /^\s*INSERT\b/i.test(querySql)
      const tableMatch = querySql.match(/^\s*INSERT(?:\s+INTO)?\s+([a-z_]+)/i)
      const idTables = new Set([
        'contact_messages', 'assistant_settings', 'root_users', 'asbeza_orders',
        'user_accounts', 'provider_applications', 'provider_documents',
        'provider_listings', 'purchase_requests', 'bid_requests',
      ])
      if (isInsert && tableMatch && idTables.has(tableMatch[1].toLowerCase())
        && !/\bRETURNING\b/i.test(querySql)) {
        querySql += ' RETURNING id'
      }
      const result = await execute(querySql, params)
      return {
        changes: result.rowCount,
        lastInsertRowid: result.rows[0]?.id,
      }
    },
  }
}

export const database = {
  prepare,
  exec,
  checkConnection,
  async runWithContext(callback) {
    const context = { client: null }
    let callbackError
    let callbackFailed = false
    let result
    try {
      result = await transactionContext.run(context, callback)
    } catch (error) {
      callbackError = error
      callbackFailed = true
    } finally {
      if (context.client) {
        const client = context.client
        context.client = null
        let rollbackError
        try {
          await client.query('ROLLBACK')
        } catch (error) {
          rollbackError = error
        } finally {
          client.release(rollbackError)
        }
        if (rollbackError) {
          if (callbackFailed) {
            console.error('Could not roll back an unfinished database transaction:', rollbackError)
          } else {
            throw rollbackError
          }
        }
      }
    }
    if (callbackFailed) throw callbackError
    return result
  },
  async close() {
    await pool.end()
  },
}
