// Minimal XLSX with inline strings. User names never become formulas.
function workbook9(rows){
 const encode=s=>new TextEncoder().encode(s),parts=[],directory=[]
 const u16=n=>[n&255,n>>>8&255],u32=n=>[...u16(n),...u16(n>>>16)]
 let offset=0
 function add(filename,xml){
  const name=encode(filename),data=encode(xml)
  let crc=-1
  for(const byte of data){
    crc^=byte
    for(let i=0;i<8;i++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1
  }
  const common=[20,0,0,0,0,0,0,0,33,0,...u32(~crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0]
  const header=new Uint8Array([80,75,3,4,...common,...name])
  parts.push(header,data)
  directory.push(new Uint8Array([80,75,1,2,20,0,...common,...new Array(10).fill(0),...u32(offset),...name]))
  offset+=header.length+data.length
 }
 const base='http://schemas.openxmlformats.org/',main=base+'spreadsheetml/2006/main',rel=base+'officeDocument/2006/relationships'
 const links=(type,target)=>'<Relationships xmlns="'+base+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>'
 add('[Content_Types].xml','<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
 add('_rels/.rels',links('officeDocument','xl/workbook.xml'))
 add('xl/workbook.xml','<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="택틱스" sheetId="1" r:id="rId1"/></sheets></workbook>')
 add('xl/_rels/workbook.xml.rels',links('worksheet','worksheets/sheet1.xml'))
 const esc=v=>String(v??'').replace(/[\x00-\x1f]/g,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const cells=rows.map(row=>'<row>'+row.map(x=>typeof x==='number'?'<c><v>'+x+'</v></c>':'<c t="inlineStr"><is><t>'+esc(x)+'</t></is></c>').join('')+'</row>').join('')
 add('xl/worksheets/sheet1.xml','<worksheet xmlns="'+main+'"><cols><col min="1" max="20" width="17" customWidth="1"/></cols><sheetData>'+cells+'</sheetData></worksheet>')
 const tail=new Uint8Array([80,75,5,6,0,0,0,0,...u16(directory.length),...u16(directory.length),...u32(directory.reduce((n,p)=>n+p.length,0)),...u32(offset),0,0])
 return new Blob([...parts,...directory,tail],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
function Records9(socket,btn,modal,dialog,el){
 const key='tactics:classes9',input=el('input')
 input.id='class9';input.maxLength=24;input.placeholder='학급명 입력 시 이 브라우저에 기록 저장'
 const label=el('label','학급별 기록 · 선택 사항')
 label.append(input);document.getElementById('createBtn').before(label)
 let room,db=[],group='',failed=false
 try{db=JSON.parse(localStorage.getItem(key)||'[]')}catch{failed=true}
 function persist(){
  try{localStorage.setItem(key,JSON.stringify(db));failed=false}catch{failed=true}
 }
 function archive(){
   if(!group||room?.phase!=='ended'||!room.result?.rows)return
   const id=room.result.id||room.code+'-'+room.round
   if(db.some(g=>g.id===id))return
   db.push({group,id,mode:room.settings.mode,date:new Date().toLocaleDateString('ko-KR'),winner:room.winner,
    rows:room.result.rows.map(({name,team,catches,time,meters,score,alive,defenses,reports,assists,comeback})=>({name,team,catches,time,meters,score,alive,defenses,reports,assists,comeback}))})
   persist()
 }
 socket.on('teacher:ok',v=>{
   group=input.value.trim()||sessionStorage.getItem('group9:'+v.code)||''
   sessionStorage.setItem('group9:'+v.code,group)
 })
 socket.on('room',r=>{room=r;archive();button.textContent=failed?'기록 저장 확인':'학급 기록'})
 const button=btn('학급 기록',open)
 function open(){
   dialog('학급별 시즌 기록')
   modal.append(el('p','학급명과 학생 이름이 같은 기록을 합산합니다. 이 브라우저에만 보관됩니다.'))
   if(failed)modal.append(el('p','저장 실패 · 창을 닫기 전에 엑셀로 내려받으세요.'))
   const field=el('input');field.value=group;field.maxLength=24;field.placeholder='학급명';modal.append(field)
   btn('현재 방에 적용',()=>{group=field.value.trim();sessionStorage.setItem('group9:'+room.code,group);archive();modal.close();open()},modal)
   const pick=el('select')
   for(const g of new Set([group,...db.map(x=>x.group)].filter(Boolean)))pick.add(new Option(g))
   const out=el('section');modal.append(pick,out)
   function display(){
    out.replaceChildren()
    const games=db.filter(x=>x.group===pick.value),totals=new Map()
    if(!games.length){out.append(el('p','저장된 경기가 없습니다. 학급명을 설정한 후 경기를 종료해 주세요.'));return}
    const data=[['학급','날짜','경기','모드','학생','팀','결과','잡기','생존(초)','거리(m)','점수','수비','첩보','협력','열세 중 잡기']]
    games.forEach((g,i)=>g.rows.forEach(p=>{
      if(!totals.has(p.name))totals.set(p.name,[p.name,0,0,0,0,0,0,0])
      const a=totals.get(p.name),win=p.team===g.winner
      a[1]++;a[2]+=Number(win);a[3]+=p.catches;a[4]+=Number(p.alive);a[5]+=p.score;a[6]=Math.round(a[4]*100/a[1])+'%';a[7]=Math.round(10*a[3]/a[1])/10
      data.push([g.group,g.date,i+1,Goals9.names[g.mode],p.name,p.team?'빨강':'파랑',g.winner==null?'무':win?'승':'패',p.catches,p.time,p.meters,p.score,p.defenses,p.reports,p.assists,p.comeback])
    }))
    const summary=[['이름','경기','승리','잡기','종료 시 생존','총점','생존율','평균 잡기'],...totals.values()]
    btn('엑셀 다운로드',()=>{
     const a=el('a');a.href=URL.createObjectURL(workbook9([...summary,[],...data]));a.download='택틱스-'+pick.value+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
    },out)
    btn('학급 기록 삭제',()=>{
      if(confirm(pick.value+' 기록을 삭제할까요?')){db=db.filter(g=>g.group!==pick.value);persist();modal.close();open()}
    },out)
    const table=el('table');out.append(el('p',games.length+'경기'),table)
    for(const row of summary){const tr=el('tr');for(const v of row)tr.append(el('td',String(v)));table.append(tr)}
    for(const [i,g] of games.entries()){
      const details=el('details');details.append(el('summary',(i+1)+'경기 · '+g.date+' · '+Goals9.names[g.mode]))
      for(const p of g.rows)details.append(el('p',p.name+' · '+p.catches+'잡기 · '+p.score+'점'))
      out.append(details)
    }
   }
   pick.onchange=display;display()
 }
}
