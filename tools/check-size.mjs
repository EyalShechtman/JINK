// Run after the production build. Count even the optional game modes and
// controller assets, so the total is an upper bound for any one screen.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
let bytes = 0
for (const file of files) {
  if (!file.isFile()) continue
  const data = readFileSync(join(file.parentPath, file.name))
  bytes += /\.(js|css|html|svg|json)$/.test(file.name) ? gzipSync(data).length : data.length
}
console.log(`Full game build with text gzipped: ${bytes} bytes`)
if (bytes > 275_000) throw Error('Game exceeded the 275 kB transfer budget')
