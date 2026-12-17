import {plan} from './office.mjs'
import {slideCopy,changedFacts} from './facts.mjs'

const tasks={
  docx:'Rewrite as a short factual brief. Open with the main point. Follow with supporting facts in separate paragraphs. Do not suggest actions or next steps.',
  pptx:'Create a short slide outline. Use one self-contained takeaway per line. Each line will be a full slide. Aim for 3 to 6 lines under 140 characters each. Do not repeat the title or add slide numbers.',
  xlsx:'Extract concrete action items for a tracker. Give one action per line starting with a verb. Include owners or deadlines only when explicitly stated. No column headers or table formatting.',
  pdf:'Write a short printable report. Start with a one-sentence summary and follow with short paragraphs, one point per paragraph.',
  md:'Write concise notes in Markdown with second-level headings. Keep any decisions separate from open questions.',
  zip:'Turn these notes into one short brief suitable for a report, slides and tracker. Write one stand-alone sentence per line, preserving the facts, under 140 characters per line.'
}

export function writingBrief(data){
  const p=plan(data)
  if(p.body.length>5500)throw Error('length')
  return {
    task:tasks[p.format]+' Use the same language as the notes. Every sentence must be supported by the notes. Do not add recommendations, opinions, reasons, new events, a title, placeholder data, numbering or a preamble. Preserve every name, date, quantity and price exactly.',
    source:(p.title==='Untitled'?'':'Title: '+p.title+'\n')+p.body
  }
}

// A model suggestion is data. It cannot be dispatched as an action or saved by this module.
export async function propose(data,write,signal){
  const {task,source}=writingBrief(data)
  signal.throwIfAborted()
  const result=await write(task,source,signal)
  signal.throwIfAborted()
  if(!result)throw Error('no-result')
  const text=plan({...data,body:data.format==='pptx'?slideCopy(source,result):result}).body
  const changes=changedFacts(source,text)
  return {text,changes:changes.slice(0,12)}
}
