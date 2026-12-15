window.Goals9={
 awards(rows){
   const titles={score:'MVP',catches:'최다 잡기',defenses:'왕 수비',meters:'마라톤',time:'최장 생존',reports:'명탐정',assists:'팀워크',comeback:'열세 극복'}
   return Object.entries(titles).flatMap(([key,label])=>{
     const high=Math.max(0,...rows.map(x=>x[key]||0))
     if(!high||key==='score'&&!rows.some(p=>p.catches))return []
     const names=rows.filter(x=>x[key]===high).map(x=>x.name)
     return [label+' · '+names.join(', ')]
   })
 },
 names:{classic:'클래식',escort:'왕 호송전',hill:'거점 점령전',flag:'깃발 탈취전',revive:'부활전',fog:'안개 모드',survival:'서바이벌'},
 info(m,o,players=[]){
  const desc={classic:'상대 왕을 잡으세요',escort:'우리 왕을 상대 기지로 호송',hill:'노란 거점 단독 점령 45초',flag:'상대 깃발을 우리 기지로 3회',revive:'8초 후 부활 · 최다 잡기',fog:'시야 310 · 상대 왕 잡기',survival:'왕도 일반 생존자 · 상대 전멸'}
  const score=o&&['hill','flag','revive'].includes(m)?' · 파랑 '+o.score[0]+' : '+o.score[1]+' 빨강':''
  const names=m==='flag'&&o?o.carrier.map(id=>players.find(p=>p.id===id)?.name).filter(Boolean):[]
  return (this.names[m]||'클래식')+'  |  '+(desc[m]||'')+score+(names.length?' · 운반 '+names.join(', '):'')
 },
 draw(ctx,o,xy,scale){
  if(!o||!['escort','flag','hill'].includes(o.mode))return
  ctx.save()
  const hill=o.mode==='hill'
  for(const [i,p] of (hill?[o.hill]:o.bases).entries()){
    const [x,y]=xy(p),r=Math.max(6,scale*(hill?125:o.mode==='flag'?80:100))
    ctx.beginPath();ctx.arc(x,y,r,0,7)
    const col=hill?'#ffce38':i?'#ff4848':'#389cff'
    ctx.fillStyle=col+'55';ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=3;ctx.stroke()
    ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillStyle='white';ctx.shadowBlur=4;ctx.shadowColor='black'
    ctx.fillText(hill?'★':o.mode==='flag'&&o.carrier[1-i]?'○':'⚑',x,y+4)
  }
  ctx.restore()
 }
}
