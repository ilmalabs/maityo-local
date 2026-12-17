// Remove only a complete, consecutive sequence from a model's slide proposal.
// A single line, a partial sequence or a user-supplied label may be source data.
const slide=/^Slide\s+(\d{1,2})\s*:\s*(\S.*)$/i
export function slideCopy(original,candidate){
  const rows=candidate.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  if(rows.length<2||rows.length>60||original.split(/\r?\n/).some(s=>slide.test(s.trim())))return candidate
  const parts=rows.map(row=>row.match(slide))
  if(parts.some((m,i)=>!m||Number(m[1])!==i+1))return candidate
  return parts.map(m=>m[2]).join('\n')
}

// This is a review cue, not a guarantee of factual consistency. Count duplicates
// and keep signs, currency and English date context, irrespective of line order.
function facts(s){
  const values=s.normalize('NFKC').match(/[+−-]?\p{Sc}?\p{N}+(?:[,.:-]\p{N}+)*(?:%|am|pm)?/giu)||[]
  const dates=s.match(/\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{1,4}\b/gi)||[]
  return values.concat(dates.map(d=>d.toLowerCase().slice(0,3)+' '+d.match(/\d+/)[0]))
}
export function changedFacts(original,candidate){
  const diff=new Map()
  for(const k of facts(original))diff.set(k,(diff.get(k)||0)+1)
  for(const k of facts(candidate))diff.set(k,(diff.get(k)||0)-1)
  const changed=[...diff.keys()].filter(k=>diff.get(k))
  return changed.filter(k=>!k.includes(' ')||!changed.includes(k.split(' ')[1]))
}
export const factsChanged=(a,b)=>changedFacts(a,b).length>0
