const targetUrl = process.env.INSPECT_TARGET_URL || 'http://localhost:3000/admin/network/1/content/hero-slider'
const sessionCookie = process.env.INSPECT_SESSION_COOKIE?.trim()
const parsedTargetUrl = new URL(targetUrl)

if (!sessionCookie) {
  throw new Error('Set INSPECT_SESSION_COOKIE in your local environment before running this inspection script.')
}
if (!['localhost', '127.0.0.1'].includes(parsedTargetUrl.hostname)) {
  throw new Error('This inspection script only accepts a local target URL.')
}

fetch(parsedTargetUrl, {
  headers: { cookie: `session=${sessionCookie}` },
}).then(async (response) => {
  console.log('Status:', response.status)
  const html = await response.text()
  console.log('HTML length:', html.length)
  const mainIdx = html.indexOf('<main')
  console.log('Top structure:')
  console.log(html.substring(0, mainIdx + 100))
}).catch((error) => console.error(error))
