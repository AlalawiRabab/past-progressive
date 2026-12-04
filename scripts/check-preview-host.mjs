import http from 'http'
import https from 'https'

const host = 'provisions-personals-presenting-plain.trycloudflare.com'

await new Promise((resolve) => {
  http
    .get(
      {
        host: '127.0.0.1',
        port: 4173,
        path: '/past-progressive/',
        headers: { Host: host },
      },
      (res) => {
        console.log('localHost', res.statusCode)
        res.resume()
        resolve()
      },
    )
    .on('error', (e) => {
      console.log('localERR', e.message)
      resolve()
    })
})

await new Promise((resolve) => {
  const url = `https://${host}/past-progressive/?nocache=${Date.now()}`
  https
    .get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      let d = ''
      res.on('data', (c) => (d += c))
      res.on('end', () => {
        console.log('ext', res.statusCode)
        console.log('blocked', /Blocked request|not allowed/i.test(d))
        console.log('html', /<!doctype html>/i.test(d))
        resolve()
      })
    })
    .on('error', (e) => {
      console.log('extERR', e.message)
      resolve()
    })
})
