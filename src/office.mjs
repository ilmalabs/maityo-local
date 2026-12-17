import JSZip from 'jszip'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const clean=s=>s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').trim()
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const cobalt='4655FF',ink='14151C',paper='F4F2ED'
export const formats=['docx','pptx','xlsx','pdf','md','zip']
export function plan(data){
  if(!data || typeof data.title!=='string'||typeof data.body!=='string'||!formats.includes(data.format)
    ||data.body.length>14000||data.title.length>96) throw Error('Choose a file type, a short title and up to 14,000 characters.')
  const title=clean(data.title)||'Untitled'
  const body=clean(data.body)
  if(!body) throw Error('Add a few notes first.')
  const lines=body.split(/\r?\n+/).map(clean).filter(Boolean)
  if(lines.length>160)throw Error('Use 160 paragraphs or fewer per file.')
  if(['pptx','zip'].includes(data.format))pageText(lines)
  return {title,body,lines,format:data.format}
}
export function filename(p){
  const basename=Array.from(p.title.replace(/[\\/:*?"<>|\u202A-\u202E\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim())
    .slice(0,72).join('').replace(/[\s.]+$/g,'').replace(/^\.+/,'').trim()
  return (basename&&!/^(con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(basename)?basename:'Local brief')+'.'+p.format
}
function word({title,lines}){
  const {Document,Paragraph,TextRun,Packer,Footer,PageNumber,BorderStyle}=require('docx')
  const run=(text,style)=>new TextRun({font:'Aptos',color:ink,text,...style})
  const p=(content,after=240,extra={})=>new Paragraph({spacing:{after},children:content,...extra})
  return Packer.toBuffer(new Document({creator:'MAITYO Local',title,sections:[{
    properties:{page:{margin:{top:1280,bottom:1280,left:1300,right:1300}}},
    footers:{default:new Footer({children:[p([run('MAITYO     /     LOCAL                                          ',{size:16,color:cobalt,bold:true}),new TextRun({children:[PageNumber.CURRENT],size:16})],0)]})},
    children:[p([run('B R I E F',{color:cobalt,bold:true,size:19})],320),
      p([run(title,{bold:true,size:72})],480,{keepNext:true,border:{bottom:{style:BorderStyle.SINGLE,color:cobalt,size:12,space:14}}}),
      ...lines.map((line,i)=>p([run(line,{size:i===0?32:25,bold:i===0})],300,{spacing:{line:i===0?420:365,after:300},widowControl:true}))
    ]}]}))
}

export function pageText(lines){
  const slides=[]
  for (const line of lines){
    const chars=Array.from(line)
    const next=/[^\x00-\x7f]/.test(line)?116:220
    while(chars.length){
      let count=Math.min(next,chars.length)
      if(count<chars.length){
        const space=chars.slice(0,count).lastIndexOf(' ')
        if(space>count*.6)count=space+1
      }
      slides.push(chars.splice(0,count).join('').trim())
    }
  }
  if(slides.length>60)throw Error('Use at most 60 slides. Try a brief for longer text.')
  return slides
}
async function slides({title,lines}){
  const Pptx=require('pptxgenjs')
  const deck=new Pptx()
  deck.layout='LAYOUT_WIDE'
  deck.title=title
  deck.author='MAITYO Local'
  deck.company='MAITYO'
  deck.theme={headFontFace:'Aptos Display',bodyFontFace:'Aptos',lang:'en-US'}
  const pages=[title,...pageText(lines)]
  pages.forEach((copy,i)=>{
    const s=deck.addSlide(),cover=!i, pale=i%3!==0, base=cover?cobalt:pale?paper:ink
    const color=pale?ink:'FFFFFF', accent=pale?cobalt:'FFFFFF'
    s.background={color:base}
    const text=(label,x,y,w,h,size,extra={})=>s.addText(label,{x,y,w,h,fontFace:'Aptos',fontSize:size,
      color,margin:0,breakLine:false,align:'left',valign:'middle',fit:'shrink',...extra})
    const line=(x,y,w,h,col)=>s.addShape(deck.ShapeType.rect,{x,y,w,h,line:{transparency:100},fill:{color:col}})
    line(.72,.76,11.87,.012,pale?'C3C4CD':'9099FF')
    text(cover?'MAITYO   /   LOCAL':title,.72,.23,10.2,.33,12,{bold:true,color:accent})
    text(String(i+1).padStart(2,'0')+'   /   '+String(pages.length).padStart(2,'0'),10.7,.23,1.88,.33,11,{align:'right'})
    if(cover){
      for(let j=0;j<18;j++){
        const d=4.32-j*.175
        s.addShape(deck.ShapeType.ellipse,{x:8.2+j*.145,y:1.53+j*.077,w:d,h:d,
          fill:{color:cobalt,transparency:100},line:{width:1.2,color:'FFFFFF',transparency:15+j*3}})
      }
      text(copy,.72,1.25,7.15,4.85,copy.length<26?57:39,{bold:true,fontFace:'Aptos Display'})
    }else{
      const n=String(i).padStart(2,'0')
      text(n,.72,1.21,1.6,1,49,{color:accent,bold:true})
      line(.72,2.5,1.3,.05,accent)
      text(copy,2.74,1.1,9.65,5.25,copy.length<80?41:copy.length<150?32:26,{bold:copy.length<110,fontFace:'Aptos Display'})
    }
    line(.72,6.76,11.88*(i+1)/pages.length,.055,accent)
  })
  return Buffer.from(await deck.write({outputType:'nodebuffer',compression:true}))
}

const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
async function workbook({title,lines}){
  const zip=new JSZip()
  const file=(name,content)=>zip.file(name,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+content)
  const types='application/vnd.openxmlformats-officedocument.spreadsheetml.'
  file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+types+'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="'+types+'styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+types+'worksheet+xml"/></Types>')
  const relations=items=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+items.map(([kind,file],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+kind+'" Target="'+file+'"/>').join('')+'</Relationships>'
  file('_rels/.rels',relations([['officeDocument','xl/workbook.xml']]))
  file('xl/_rels/workbook.xml.rels',relations([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']]))
  file('xl/workbook.xml','<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="Tracker" sheetId="1" r:id="rId1"/></sheets></workbook>')
  const font=(size,color,bold)=>'<font><sz val="'+size+'"/><color rgb="FF'+color+'"/><name val="Aptos"/>'+(bold?'<b/>':'')+'</font>'
  const fill=color=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+color+'"/><bgColor indexed="64"/></patternFill></fill>'
  const style=(f,b)=>'<xf numFmtId="0" fontId="'+f+'" fillId="'+b+'" borderId="0" xfId="0" applyAlignment="1" applyFont="1" applyFill="1"><alignment wrapText="1" vertical="center"/></xf>'
  file('xl/styles.xml','<styleSheet xmlns="'+main+'"><fonts count="3">'+font(11,ink)+font(20,'FFFFFF',1)+font(11,'FFFFFF',1)+'</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fill(ink)+fill(cobalt)+fill('EFF1FA')+'</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4">'+style(0,0)+style(1,2)+style(2,3)+style(0,4)+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')
  const row=(n,values,s,h)=>'<row r="'+n+'" ht="'+h+'" customHeight="1">'+values.map((v,c)=>'<c r="'+'ABCDE'[c]+n+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>'
  const last=lines.length+2
  const rows=[row(1,[title],1,56),row(2,['#','Item','Owner','Due date','Status'],2,29),
    ...lines.map((l,i)=>row(i+3,[String(i+1),l,'','',''],i%2?3:0,Math.min(400,Math.max(38,18*Math.ceil(l.length/64)+10))))]
  file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+main+'"><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+[7,72,21,21,22].map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.join('')+'</sheetData><autoFilter ref="A2:E'+last+'"/><mergeCells count="1"><mergeCell ref="A1:E1"/></mergeCells><dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="E3:E'+last+'"><formula1>"To do,In progress,In review,Done"</formula1></dataValidation></dataValidations></worksheet>')
  return zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'})
}

export function html({title,lines}) {
  return '<!doctype html><meta charset="utf-8"><style>@page{size:A4;margin:23mm 19mm}body{font:14pt/1.55 -apple-system,"Segoe UI",sans-serif;color:#14151c;overflow-wrap:anywhere}header{font:700 10pt sans-serif;letter-spacing:3px;color:#4655ff}h1{letter-spacing:-1pt;font-size:32pt;line-height:1.1;border-bottom:3pt solid #4655ff;padding-bottom:8mm;break-after:avoid}p{orphans:3;widows:3}p:first-of-type{font-weight:600;font-size:17pt}</style><header>MAITYO &nbsp; / &nbsp; LOCAL</header><h1>'+xml(title)+'</h1>'+lines.map(line=>'<p>'+xml(line)+'</p>').join('')
}
export async function render(p,pdf){
  switch(p.format){
    case 'docx': return word(p)
    case 'pptx': return slides(p)
    case 'xlsx': return workbook(p)
    case 'pdf': return pdf(html(p))
    case 'md': return Buffer.from('# '+p.title+'\n\n'+p.body+'\n')
    case 'zip': {
      // Reuse the exact reviewed copy; this cannot initiate another generation.
      const pack=new JSZip()
      for(const format of formats.filter(f=>f!=='zip')){
        const child={...p,format}
        pack.file(filename(child),await render(child,pdf))
      }
      return pack.generateAsync({type:'nodebuffer',compression:'DEFLATE'})
    }
    default: throw Error('Choose a format.')
  }
}
