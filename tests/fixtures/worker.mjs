import { readFileSync } from 'node:fs'
const read = path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8')
export function workerSource(){
  // The in-memory Worker fixtures expect one standalone module.
  const party = read('remote/party.mjs').replace(/^import .*/,read('remote/protocol.js')).replaceAll('export ','')
  return read('cloudflare/worker.mjs').replace(/^import .*/,()=>`const { Room, newCode } = (()=>{ ${party}; return {Room,newCode} })()`)
}
