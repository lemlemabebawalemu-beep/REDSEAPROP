import 'dotenv/config'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import pg from 'pg'

const { Pool } = pg

if (!process.argv.includes('--confirm')) {
  console.error('Refusing to migrate without --confirm. This replaces all destination application data.')
  process.exit(1)
}

const databaseUrl = process.env.DATABASE_URL?.trim()
if (!databaseUrl) {
  console.error('DATABASE_URL is required.')
  process.exit(1)
}

const sqlitePathValue = process.env.SQLITE_DATABASE_PATH?.trim()
if (!sqlitePathValue) {
  console.error('SQLITE_DATABASE_PATH is required for a one-time migration.')
  process.exit(1)
}
const sqlitePath = path.resolve(sqlitePathValue)
const localHost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(
  (() => {
    try {
      return new URL(databaseUrl).hostname.toLowerCase()
    } catch {
      return ''
    }
  })(),
)
const sslEnabled = !localHost && (
  process.env.DATABASE_SSL?.toLowerCase() === 'true'
  || process.env.PGSSLMODE?.toLowerCase() === 'require'
)
const pool = new Pool({
  connectionString: databaseUrl,
  ssl: sslEnabled ? { rejectUnauthorized: false } : false,
})

const tables = [
  ['contact_messages', ['id', 'name', 'phone', 'message', 'created_at', 'is_read']],
  ['site_settings', ['key', 'value']],
  ['assistant_settings', ['id', 'mode', 'provider', 'model', 'encrypted_api_key', 'updated_at']],
  ['assistant_provider_keys', ['provider', 'encrypted_api_key', 'updated_at']],
  ['root_users', ['id', 'email', 'username', 'phone', 'role', 'permissions', 'created_at']],
  ['asbeza_orders', ['id', 'customer_name', 'phone', 'category', 'group_size', 'status', 'note', 'created_at']],
  ['user_accounts', ['id', 'full_name', 'email', 'phone', 'password_hash', 'password_salt', 'role', 'created_at', 'address', 'city', 'language']],
  ['provider_applications', ['id', 'user_id', 'license_name', 'license_number', 'categories', 'status', 'review_note', 'reviewed_at', 'reviewed_by', 'created_at']],
  ['provider_documents', ['id', 'application_id', 'file_name', 'mime_type', 'content', 'created_at']],
  ['provider_listings', ['id', 'provider_id', 'category', 'title', 'description', 'price', 'unit', 'available', 'created_at']],
  ['user_favorites', ['user_id', 'listing_id', 'created_at']],
  ['listing_view_unlocks', ['user_id', 'listing_id', 'fee_amount', 'created_at']],
  ['bid_requests', ['id', 'customer_id', 'listing_id', 'provider_id', 'product_name', 'category', 'unit', 'quantity', 'offered_price', 'message', 'status', 'created_at']],
  ['purchase_requests', ['id', 'customer_id', 'listing_id', 'listing_title', 'category', 'provider_name', 'quantity', 'unit', 'unit_price', 'total_price', 'status', 'created_at', 'delivery_address', 'delivery_phone', 'bid_request_id']],
  ['cart_items', ['customer_id', 'listing_id', 'quantity', 'created_at']],
]

const defaults = {
  address: '',
  city: '',
  language: 'English',
  delivery_address: '',
  delivery_phone: '',
  bid_request_id: null,
  is_read: false,
  available: true,
  permissions: '[]',
}

function normalizeValue(column, value) {
  if (value === undefined) return defaults[column] ?? null
  if (column === 'is_read' || column === 'available') return Boolean(value)
  return value
}

function quoteIdentifier(identifier) {
  return `"${identifier.replace(/"/g, '""')}"`
}

let sqlite
let client
try {
  sqlite = new DatabaseSync(sqlitePath, { readOnly: true })
  client = await pool.connect()
  await client.query('BEGIN')
  await client.query(`TRUNCATE TABLE ${tables.map(([table]) => quoteIdentifier(table)).join(', ')} RESTART IDENTITY CASCADE`)

  for (const [table, columns] of tables) {
    const existingColumns = new Set(
      sqlite.prepare(`SELECT * FROM ${quoteIdentifier(table)} LIMIT 0`).columns().map(column => column.name),
    )
    const sourceColumns = columns.filter(column => existingColumns.has(column))
    if (sourceColumns.length === 0) continue
    const rows = sqlite.prepare(
      `SELECT ${sourceColumns.map(quoteIdentifier).join(', ')} FROM ${quoteIdentifier(table)}`,
    ).all()
    for (const row of rows) {
      const values = columns.map(column => normalizeValue(column, row[column]))
      const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ')
      await client.query(
        `INSERT INTO ${quoteIdentifier(table)} (${columns.map(quoteIdentifier).join(', ')}) VALUES (${placeholders})`,
        values,
      )
    }
  }

  for (const [table] of tables) {
    const idColumn = table === 'site_settings'
      || table === 'assistant_settings'
      || table === 'assistant_provider_keys'
      || table === 'user_favorites'
      || table === 'listing_view_unlocks'
      || table === 'cart_items'
      ? null
      : 'id'
    if (!idColumn) continue
    await client.query(
      `SELECT setval(pg_get_serial_sequence($1, 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM ${quoteIdentifier(table)}`,
      [table],
    )
  }

  await client.query('COMMIT')
  console.log(`Migrated SQLite data from ${sqlitePath} to PostgreSQL.`)
} catch (error) {
  if (client) {
    try {
      await client.query('ROLLBACK')
    } catch {
      // Preserve the original migration error.
    }
  }
  console.error('Migration failed; the PostgreSQL transaction was rolled back.', error)
  process.exitCode = 1
} finally {
  sqlite?.close()
  client?.release()
  await pool.end()
}
