const DEVELOPMENT_SESSION_SECRET = 'diskominfo_local_only_session_secret_change_before_deploy'

export function getSessionSecretKey() {
  const configuredSecret = process.env.SESSION_SECRET?.trim()

  if (!configuredSecret && process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET wajib diatur di environment production.')
  }

  const secret = configuredSecret || DEVELOPMENT_SESSION_SECRET
  if (/^(ganti|change|replace|secret[_-]?random|your[_-]?secret)/i.test(secret)) {
    throw new Error('SESSION_SECRET masih berupa placeholder. Buat nilai acak baru untuk environment ini.')
  }
  if (process.env.NODE_ENV === 'production' && /^diskominfo_(?:secret_key|local_only)/i.test(secret)) {
    throw new Error('SESSION_SECRET memakai secret development yang tidak aman untuk production.')
  }
  if (secret.length < 32) {
    throw new Error('SESSION_SECRET harus berisi minimal 32 karakter.')
  }

  return new TextEncoder().encode(secret)
}
