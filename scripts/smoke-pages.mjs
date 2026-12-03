import { chromium } from 'playwright'

const BASE = process.env.PAGES_URL || 'https://alalawirabab.github.io/past-progressive/'

async function main() {
  const indexRes = await fetch(BASE)
  const html = await indexRes.text()
  const m = html.match(/assets\/([^"']+\.js)/)
  if (!m) throw new Error('No JS asset in index')
  const jsUrl = new URL(`assets/${m[1]}`, BASE).href
  const js = await fetch(jsUrl).then((r) => r.text())
  console.log(
    JSON.stringify(
      {
        index_status: indexRes.status,
        asset: m[1],
        has_project: js.includes('sztbmermjwtpvhqyhywz'),
        has_publishable: js.includes('sb_publishable_'),
        has_base_in_index: html.includes('/past-progressive/assets/'),
      },
      null,
      2,
    ),
  )

  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 })
  const homeOk = /Detective|Agency|Mystery/i.test(await page.locator('body').innerText())

  await page.goto(`${BASE}#/teacher/login`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  const teacherOk = (await page.getByRole('button', { name: /Sign In/i }).count()) > 0

  await page.goto(`${BASE}#/student/join`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  const studentOk = (await page.getByPlaceholder('Sara').count()) > 0

  await page.goto(`${BASE}#/observer/join`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  const observerOk = (await page.getByText(/Observer|invitation|token|Enter/i).count()) > 0

  // QR/link shape uses origin + deployed base path + hash (same as ObserversPage)
  const linkShape = await page.evaluate(() => {
    const origin = window.location.origin
    const base = '/past-progressive/'
    return {
      teacher: `${origin}${base}#/teacher/login`,
      student: `${origin}${base}#/student/join`,
      observer: `${origin}${base}#/observer/join?token=SAMPLE`,
      pathname: location.pathname,
      href: location.href,
    }
  })

  console.log(
    JSON.stringify(
      {
        homeOk,
        teacherOk,
        studentOk,
        observerOk,
        linkShape,
        errors,
        pass: homeOk && teacherOk && studentOk && observerOk && errors.length === 0,
      },
      null,
      2,
    ),
  )

  await browser.close()
  if (!(homeOk && teacherOk && studentOk && observerOk && errors.length === 0)) process.exitCode = 1
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
