// Whole utterances only. Never translate a partial phrase, window content,
// model output, or a value dictated after "type".
const commands={
  stop:['arrête','arrêter','para','detente','alto','stopp','ferma','parar','pare','멈춰','멈춰 주세요','중지','停止','止めて','ストップ','रुको','توقف','стоп'],
  'show numbers':[
    'mostrar números','muestra los números','muéstrame los números','mostrar los números','muestra los números por favor',
    'afficher les numéros','affiche les numéros','montre les numéros','nummern anzeigen','zeige die nummern','bitte zeige die nummern',
    'zeig mir die nummern','mostra i numeri','mostre os números','번호 보여 줘','번호 보여줘','번호를 보여 주세요','번호를 보여주세요',
    '번호를 표시해 주세요','번호를 표시해주세요','番号を表示','番号を表示して','番号を表示してください','显示编号','顯示編號','नंबर दिखाओ','أظهر الأرقام','покажи номера'
  ],
  'scroll up':['desplázate hacia arriba','desplazar hacia arriba','défile vers le haut','nach oben scrollen','scorri verso l alto','rolar para cima','위로 스크롤','上にスクロール','向上滚动','ऊपर स्क्रॉल करें'],
  'scroll down':['desplázate hacia abajo','desplazar hacia abajo','défile vers le bas','nach unten scrollen','scorri verso il basso','rolar para baixo','아래로 스크롤','下にスクロール','向下滚动','नीचे स्क्रॉल करें'],
  'show workflows':['mostrar flujos de trabajo','afficher les workflows','workflows anzeigen','워크플로 표시','ワークフローを表示','显示工作流'],
  'use my selection':['usar mi selección','utiliser ma sélection','meine auswahl verwenden','선택 영역 사용','選択範囲を使用','使用我的选择'],
  'list controls':['mostrar controles','afficher les commandes','steuerelemente anzeigen','컨트롤 표시','コントロールを表示','显示控件']
}
const table=new Map(Object.entries(commands).flatMap(([command,values])=>values.map(v=>[v,command])))
export function shortcut(text){
  const key=String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim()
  return table.get(key)
}
