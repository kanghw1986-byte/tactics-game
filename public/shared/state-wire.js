// V8.3. The same codec runs in Node and in the browser. Every tick is delivered.
// Full frames retain the original JSON schema. Deltas are single Socket.IO text
// events (base64 avoids a second WebSocket frame for Socket.IO binary metadata).
(function(root,factory){
  if(typeof module==='object' && module.exports)module.exports=factory();
  else root.StateWire=factory();
})(typeof self==='undefined'?globalThis:self,function(){
  const version='delta83', effects=[0,'dash','hide','track'];
  const flags=p=>Number(p.a)+2*Number(p.s)+4*Number(p.j)+8*Number(p.tr);
  const byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
  const word=n=>Number.isInteger(n)&&n>=0&&n<=65535;
  const scaled=(v,k)=>Math.round(v*k);
  // Never truncate an unknown value: send a new full frame instead.
  function encode(old,s,seq){
    if(!old||!seq||seq>=100||s.phase!==old.phase||s.players.length!==old.players.length||
       !word(s.timeLeft)||!s.alive.every(byte)||!byte(s.walls.length))return null;
    const bytes=[seq,s.timeLeft>>8,s.timeLeft&255,...s.alive,+!!s.rv+2*!!s.zone];
    const put=n=>bytes.push(n>>8,n&255);
    if(s.zone){
      for(const n of [s.zone.x0,s.zone.y0,s.zone.x1,s.zone.y1]){
        if(!word(n))return null;
        put(n);
      }
    }
    bytes.push(s.walls.length);
    for(const w of s.walls){
      if(![w.x,w.y,w.w,w.h].every(word)||!byte(w.t))return null;
      put(w.x);put(w.y);put(w.w);put(w.h);bytes.push(w.t);
    }
    for(let i=0;i<s.players.length;i++){
      const p=s.players[i],a=old.players[i];
      if(p.id!==a.id||p.n!==a.n||p.t!==a.t||p.ty!==a.ty)return null;
      const index=bytes.length;bytes.push(0);
      let mask=0;
      if(p.x!==a.x||p.y!==a.y){
        const x=p.x-a.x+128,y=p.y-a.y+128;
        if(byte(x)&&byte(y)){mask|=1;bytes.push(x,y)}
        else if(word(p.x)&&word(p.y)){mask|=2;put(p.x);put(p.y)}
        else return null;
      }
      if(p.fx!==a.fx||p.fy!==a.fy){
        const x=scaled(p.fx,100),y=scaled(p.fy,100);
        if(x/100!==p.fx||y/100!==p.fy||!byte(x+128)||!byte(y+128))return null;
        mask|=4;bytes.push(x+128,y+128);
      }
      if(flags(p)!==flags(a)||p.e!==a.e){
        const e=effects.indexOf(p.e);if(e<0)return null;
        mask|=8;bytes.push(flags(p)+16*e);
      }
      if(p.st!==a.st){if(!byte(p.st))return null;mask|=16;bytes.push(p.st)}
      if(p.jc!==a.jc){
        const v=scaled(p.jc,10);if(!byte(v)||v/10!==p.jc)return null;
        mask|=32;bytes.push(v);
      }
      if(p.kc!==a.kc){if(!byte(p.kc+1))return null;mask|=64;bytes.push(p.kc+1)}
      if(p.ou!==a.ou){if(!byte(p.ou))return null;mask|=128;bytes.push(p.ou)}
      bytes[index]=mask;
    }
    return Buffer.from(bytes).toString('base64');
  }
  function decode(old,data,seq){
    const raw=atob(data);
    let i=0;
    const get=()=>raw.charCodeAt(i++),word=()=>get()*256+get();
    if(!old||get()!==seq)return null;
    const timeLeft=word(),alive=[get(),get()],bits=get();
    const zone=bits&2?{x0:word(),y0:word(),x1:word(),y1:word()}:null;
    const walls=[];
    for(let n=get();n>0;n--)walls.push({x:word(),y:word(),w:word(),h:word(),t:get()});
    // Leave earlier snapshots intact for the delayed TV feed.
    const players=old.players.map(a=>{
      const mask=get();
      if(!mask)return a;
      const p={...a};
      if(mask&1){p.x+=get()-128;p.y+=get()-128}
      if(mask&2){p.x=word();p.y=word()}
      if(mask&4){p.fx=(get()-128)/100;p.fy=(get()-128)/100}
      if(mask&8){
        const f=get();p.a=!!(f&1);p.s=!!(f&2);p.j=!!(f&4);p.tr=!!(f&8);p.e=effects[f>>4];
      }
      if(mask&16)p.st=get();
      if(mask&32)p.jc=get()/10;
      if(mask&64)p.kc=get()-1;
      if(mask&128)p.ou=get();
      return p;
    });
    if(i!==raw.length)return null;
    return {phase:old.phase,timeLeft,players,alive,zone,walls,rv:!!(bits&1)};
  }
  const receivers=new WeakMap();
  function listen(socket,fn){
    let handlers=receivers.get(socket);
    if(!handlers){
      handlers=[];receivers.set(socket,handlers);
      let prev=null,seq=0,waiting=false;
      const reset=()=>{prev=null;seq=0;waiting=false};
      socket.on('disconnect',reset);socket.on('reset',reset);
      socket.on('state',s=>{reset();prev=s;for(const cb of handlers)cb(s)});
      socket.on('d83',data=>{
        if(waiting)return;
        let next;
        try{next=decode(prev,data,++seq)}catch{next=null}
        if(!next){waiting=true;socket.emit('state:sync');return}
        prev=next;
        for(const cb of handlers)cb(next);
      });
    }
    handlers.push(fn);
  }
  return {version,encode,decode,listen};
});
