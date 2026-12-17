const paths={
 flow:'M3 4h7v6H3ZM14 14h7v6h-7ZM10 7h5q3 0 3 3v4M6 10v4q0 3 3 3h5',
 compact:'M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM4 13h16',
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
 help:'M9 9a3 3 0 1 1 5 2.23Q12 12.5 12 14M12 17h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z',
 sliders:'M3 7h4m5 0h9M3 17h10m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
 minus:'M5 12h14',close:'M6 6l12 12M6 18 18 6',
 window:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 9h18M6 6.5h.1M9 6.5h.1',
 screen:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 18v3m-4 0h8',
 stack:'m3 7 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5',
 pointer:'M4 3l16 8-7 2-3 7L4 3Zm10 11 6 6',
 back:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',down:'m6 9 6 6 6-6',
 mic:'M8.6 5.5a3.4 3.4 0 1 1 6.8 0v6a3.4 3.4 0 0 1-6.8 0v-6ZM5 11.5a7 7 0 0 0 14 0M12 18.5V22',
 up:'M12 20V4m-7 7 7-7 7 7', stop:'M6 6h12v12H6z',check:'m4 12 5 5L20 6',
 chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 save:'M12 3v12M6 9l6 6 6-6M4 15v4q0 1 1 1h14q1 0 1-1v-4',
 voice:'M3 10v4M7 7v10m5-14v18m5-15v12m4-8v4',
 refresh:'M20 11a8 8 0 1 0-2.35 6M20 4v7h-7'
}
export function icon(name){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  path.setAttribute('d',paths[name])
  svg.append(path)
  return svg
}
for(const i of document.querySelectorAll('[data-icon]')) i.append(icon(i.dataset.icon))
