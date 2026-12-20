import 'server-only'
import { createHash } from 'node:crypto'
import { query } from '@/lib/db'

const MAX_FAILED_ATTEMPTS = 8
const RATE_LIMIT_WINDOW = '15 minutes'

function getRateLimitKey(email) {
  return createHash('sha256').update(email.toLowerCase()).digest('hex')
}

export async function isLoginRateLimited(email) {
  const result = await query(
    'SELECT blocked_until > NOW() AS is_blocked FROM login_rate_limits WHERE key_hash = $1 LIMIT 1',
    [getRateLimitKey(email)]
  )
  return Boolean(result.rows[0]?.is_blocked)
}

export async function recordFailedLogin(email) {
  const keyHash = getRateLimitKey(email)
  await query(
    `INSERT INTO login_rate_limits (key_hash, attempt_count, window_started_at, updated_at)
     VALUES ($1, 1, NOW(), NOW())
     ON CONFLICT (key_hash) DO UPDATE SET
       attempt_count = CASE
         WHEN login_rate_limits.window_started_at <= NOW() - INTERVAL '${RATE_LIMIT_WINDOW}' THEN 1
         ELSE login_rate_limits.attempt_count + 1
       END,
       window_started_at = CASE
         WHEN login_rate_limits.window_started_at <= NOW() - INTERVAL '${RATE_LIMIT_WINDOW}' THEN NOW()
         ELSE login_rate_limits.window_started_at
       END,
       blocked_until = CASE
         WHEN login_rate_limits.window_started_at > NOW() - INTERVAL '${RATE_LIMIT_WINDOW}'
           AND login_rate_limits.attempt_count + 1 >= ${MAX_FAILED_ATTEMPTS}
         THEN NOW() + INTERVAL '${RATE_LIMIT_WINDOW}'
         ELSE NULL
       END,
       updated_at = NOW()`,
    [keyHash]
  )
}

export async function clearLoginRateLimit(email) {
  await query('DELETE FROM login_rate_limits WHERE key_hash = $1', [getRateLimitKey(email)])
}
