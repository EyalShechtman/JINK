import type {Meta} from './types'
export const games=Object.values(import.meta.glob<Meta>('../games/*/meta.ts',{eager:true,import:'default'}))
export const meta=(slug:string)=>games.find(g=>g.slug===slug)
export const logo='<svg viewBox="0 0 50 40" width="48" fill="currentColor"><path d="M16 2H49L38 27Q33 39 18 39H1L6 28H20Q25 28 27 22L31 13H11Z"/><circle cx="14" cy="20" r="5"/></svg>'
export function gesture(slug:string,caption?:string){
  const span=document.createElement('span')
  span.className='gesture '+slug
  span.innerHTML='<svg viewBox="0 0 120 80"><path d="M9 40Q60 8 111 40l-13 2m13-2-6-12" stroke="currentColor" stroke-width="4" fill="none"/><g><rect x="43" y="6" width="34" height="68" rx="7" fill="#212045" stroke="#fff5df" stroke-width="3"/><path d="M48 16h24v46H48z" fill="var(--accent)"/><circle cx="60" cy="68" r="2" fill="white"/></g></svg>'
  span.append(caption||meta(slug)?.steps.join(' · ')||'Point at the TV')
  return span
}
