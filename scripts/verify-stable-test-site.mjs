import https from 'https'

const base = 'https://alalawirabab.github.io/past-progressive-v2-test'

function get(path) {
  return new Promise((resolve, reject) => {
    https
      .get(base + path, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => resolve({ status: res.statusCode, body }))
      })
      .on('error', reject)
  })
}

const home = await get('/')
console.log('home', home.status, 'html', /<!doctype html>/i.test(home.body))
const jsMatch = home.body.match(/assets\/index-[^"]+\.js/)
const cssMatch = home.body.match(/assets\/index-[^"]+\.css/)
console.log('jsRef', jsMatch?.[0] ?? null)
console.log('cssRef', cssMatch?.[0] ?? null)

if (jsMatch) {
  const js = await get('/' + jsMatch[0])
  console.log('js', js.status, 'len', js.body.length)
  console.log('hasSha9480b58', js.body.includes('9480b58'))
  console.log('hasBranchMain', js.body.includes('main'))
  console.log('hasBasePath', js.body.includes('/past-progressive-v2-test/') || home.body.includes('/past-progressive-v2-test/'))
}

if (cssMatch) {
  const css = await get('/' + cssMatch[0])
  console.log('css', css.status, 'len', css.body.length)
}

console.log('baseOk', home.body.includes('/past-progressive-v2-test/'))
