import { execFileSync } from 'node:child_process'
import { closeSync, openSync, unlinkSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'

const usage = 'Usage: node tools/cloud-replay.mjs [--local [--persist-to DIR]] (list | latest FILE | UUID FILE)'
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
const wrangler = process.env.WRANGLER || fileURLToPath(new URL('../node_modules/.bin/wrangler', import.meta.url))

function query(sql, flags) {
  // Keep Wrangler diagnostics and raw results out of the terminal and debug logs.
  const json = execFileSync(wrangler, ['d1', 'execute', 'jink-court-replays', ...flags, '--json', '--command', sql], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 2 ** 21,
    env: { ...process.env, WRANGLER_WRITE_LOGS: 'false', WRANGLER_SEND_METRICS: 'false' },
  })
  const [result] = JSON.parse(json)
  if (!result.success || !Array.isArray(result.results)) throw new Error()
  return result.results
}

function count(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error()
  return n
}

function decode(row, id) {
  if (!/^(?:[a-fA-F0-9]{2})+$/.test(row.chunk)) throw new Error()
  const bytes = gunzipSync(Buffer.from(row.chunk, 'hex'), { maxOutputLength: 60000 })
  const data = new TextDecoder('utf-8', { fatal: true }).decode(bytes).trimEnd()
  for (const line of data.split('\n')) {
    const item = JSON.parse(line, (key, value) => {
      if (/token|authorization/i.test(key)) throw new Error()
      return value
    })
    if (item.session !== id || typeof item.event !== 'string') throw new Error()
  }
  return data + '\n'
}

function download({ id, parts, last }, file, flags) {
  // Snapshot the upper bound so an active upload cannot extend the read indefinitely.
  count(last)
  const fd = openSync(file, 'wx', 0o600)
  let next = 0, received = 0
  try {
    while (next <= last) {
      // Eight gzip batches of at most 60 KB input fit comfortably even hex encoded.
      const rows = query(`SELECT part, hex(data) AS chunk FROM parts
        WHERE session = '${id}' AND part BETWEEN ${next} AND ${last} ORDER BY part LIMIT 8`, flags)
      if (!rows.length) throw new Error()
      for (const row of rows) {
        if (count(row.part) < next || row.part > last) throw new Error()
        writeFileSync(fd, decode(row, id))
        next = row.part + 1
        received++
      }
    }
    if (received !== parts) throw new Error()
  } catch (error) {
    unlinkSync(file)
    throw error
  } finally {
    closeSync(fd)
  }
  if (next !== received) console.error(`Warning: ${next - received} missing part(s). Replay is incomplete.`)
  console.log(`Saved ${received} part(s) for ${id}.`)
}

function main() {
  const { values, positionals } = parseArgs({
    options: { local: { type: 'boolean' }, 'persist-to': { type: 'string' } }, allowPositionals: true,
  })
  const [selector, file] = positionals
  const list = selector === 'list'
  const dir = values['persist-to']
  if ((dir !== undefined && (!values.local || !dir)) ||
      (list ? positionals.length !== 1 : positionals.length !== 2 || !file ||
        (selector !== 'latest' && !uuid.test(selector)))) {
    console.error(usage)
    process.exitCode = 1
    return
  }
  const flags = values.local ? ['--local'] : ['--remote']
  if (dir) flags.push('--persist-to', dir)
  const rows = query(`SELECT s.id, s.started, COUNT(*) AS parts, MAX(p.part) AS last,
      SUM(p.samples) AS samples, SUM(p.swings) AS swings, SUM(p.hits) AS hits, SUM(p.misses) AS misses
    FROM sessions s JOIN parts p ON s.id = p.session
    ${uuid.test(selector) ? `WHERE s.id = '${selector}'` : ''}
    GROUP BY s.id, s.started ORDER BY s.started DESC, s.id DESC LIMIT ${list ? 20 : 1}`, flags)
  if (!rows.length) {
    console.error('No matching recordings with uploaded parts.')
    if (!list) process.exitCode = 1
    return
  }
  if (list) console.log('session\tstarted (UTC)\tparts\tsamples\tswings\thits\tmisses')
  for (const row of rows) {
    if (!uuid.test(row.id)) throw new Error()
    const totals = [row.parts, row.samples, row.swings, row.hits, row.misses].map(count)
    if (list) console.log([row.id, new Date(count(row.started)).toISOString(), ...totals].join('\t'))
    else download(row, file, flags)
  }
}

try {
  main()
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Output already exists. Choose a new file.' :
    error.code?.startsWith('ERR_PARSE_ARGS') ? usage :
    'Cannot read replay. Check Wrangler access, archive data and output directory.')
  process.exitCode = 1
}
