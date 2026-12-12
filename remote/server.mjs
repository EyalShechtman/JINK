import http from 'node:http'
import https from 'node:https'
import { existsSync, readFileSync } from 'node:fs'
import sirv from 'sirv'
import { attachRelay, openCourtLog } from './relay.mjs'

const { HOST = '127.0.0.1', PORT = '4174', TLS_KEY, TLS_CERT, EXTERNAL_ORIGIN } = process.env
if (!existsSync('dist/index.html') || !existsSync('dist/controller.html')) {
  throw new Error('Run npm run build before starting the phone server.')
}
if (!!TLS_KEY !== !!TLS_CERT) throw new Error('Provide both TLS_KEY and TLS_CERT')
const serve = sirv('dist')
const server = TLS_KEY
  ? https.createServer({ key: readFileSync(TLS_KEY), cert: readFileSync(TLS_CERT) }, serve)
  : http.createServer(serve)
const log = process.env.COURT_LOG ? openCourtLog(process.env.COURT_LOG) : undefined
attachRelay(server, { host: HOST, externalOrigin: EXTERNAL_ORIGIN, log })
server.listen(Number(PORT), HOST, () => {
  console.log(`Jink Court • ${TLS_KEY ? 'https' : 'http'}://${HOST}:${server.address().port}/`)
  if (EXTERNAL_ORIGIN) console.log('Proxy testing only. Open', EXTERNAL_ORIGIN)
  else if (!TLS_KEY) console.log('Unencrypted local testing only. See docs/phone.md for HTTPS motion setup.')
})
