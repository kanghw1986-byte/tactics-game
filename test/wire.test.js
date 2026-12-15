const assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const wire=require('../public/shared/state-wire');
const base={phase:'play',timeLeft:2400,alive:[1,1],zone:null,walls:[],rv:false,players:[
 {id:'a',n:'가',t:0,x:4800,y:3200,fx:1,fy:0,a:true,s:false,ty:'guard',j:false,tr:false,st:100,jc:0,kc:-1,e:0,ou:0},
 {id:'b',n:'나',t:1,x:23,y:10,fx:0,fy:1,a:true,s:false,ty:'jumper',j:false,tr:false,st:30,jc:0,kc:30,e:0,ou:0}
]};
const next=structuredClone(base);
Object.assign(next,{timeLeft:0,alive:[1,0],zone:{x0:12,x1:3989,y0:6,y1:1698},walls:[{x:4601,y:3011,w:80,h:10,t:1}],rv:true});
Object.assign(next.players[0],{x:4,y:7,fx:-.99,fy:.14,s:true,j:true,tr:true,st:0,kc:0,jc:4.9,e:'track',ou:7});
Object.assign(next.players[1],{x:99,y:5,a:false,kc:-1,e:'hide'});
const raw=wire.encode(base,next,1);
assert.deepStrictEqual(wire.decode(base,raw,1),next);
assert.deepStrictEqual(wire.decode(next,wire.encode(next,base,2),2),base);
assert.equal(wire.decode(base,raw,2),null);
assert.equal(wire.decode(base,raw.slice(0,-4),1),null);
assert.equal(wire.encode(base,next,100),null);
for(const change of [{ty:'normal'},{id:'z'},{n:'다'},{e:'new'},{kc:999},{x:99999},{fx:0.001}]){
 const v=structuredClone(base);Object.assign(v.players[0],change);assert.equal(wire.encode(base,v,1),null);
}
const socket=new EventEmitter(),history=[],tv=[];
let requests=0;socket.on('state:sync',()=>requests++);
wire.listen(socket,s=>history.push(s));wire.listen(socket,s=>tv.push(s));
socket.emit('state',base);socket.emit('d83',raw);socket.emit('d83',raw);socket.emit('d83',raw);
assert.equal(requests,1);assert.deepStrictEqual(history,[base,next]);assert.deepStrictEqual(tv,history);
socket.emit('disconnect');socket.emit('state',base);socket.emit('d83',raw);
assert.deepStrictEqual(tv,[base,next,base,next]);assert.equal(requests,1);
console.log('Wire: precision, resync, reconnect, immutable TV history OK');
