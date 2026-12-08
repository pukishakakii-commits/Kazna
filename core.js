// Чистая финансовая логика без DOM и без глобального состояния. Покрыта тестами (tests.js).
(function(root){
"use strict";
const pad=n=>String(n).padStart(2,"0");
const ld=d=>{d=d||new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const r2=x=>Math.round(x*100)/100;
// Локальная дата записи. Поле ds фиксируется при создании, поэтому смена часового пояса не двигает записи между месяцами.
const dk=t=>t.ds||ld(new Date(t.d));
const mk=(o,now)=>{const n=now||new Date();return ld(new Date(n.getFullYear(),n.getMonth()+o,1)).slice(0,7)};
// Вклад записи в остаток: доход и возврат из накоплений плюсуются, расход и откладывание вычитаются.
const net=t=>t.t==="in"||t.t==="sw"?t.a:-t.a;

function sums(tx,key,emo){
 const k={need:0,want:0,waste:0},c={};let inc=0,exp=0,sv=0;
 tx.forEach(t=>{if(!dk(t).startsWith(key))return;
  if(t.t==="in"){inc+=t.a;return}
  if(t.t==="sv"||t.t==="sw"){sv+=t.t==="sv"?t.a:-t.a;return}
  exp+=t.a;if(k[t.k]!==undefined)k[t.k]+=t.a;
  (c[t.c]=c[t.c]||{a:0,e:emo?emo(t):t.e,k:t.k}).a+=t.a});
 return{k,c,exp,inc,sv}}

// Сколько остатка (или перерасхода) пришло из всех месяцев до key.
function carry(tx,key){return r2(tx.filter(t=>dk(t).slice(0,7)<key).reduce((p,t)=>p+net(t),0))}

// Один платёж по кредиту: проценты и остаток округляются до копеек, поэтому расхождений не копится.
function credStep(b,rate,p){const i=r2(b*rate/1200),pay=r2(Math.min(p,b+i));return{i,pay,b:Math.max(0,r2(b+i-pay))}}

function cinfo(d){const r=d.r/1200,P=d.p,B=d.b;
 if(!(B>0)||!(P>0))return{};
 if(r>0&&P<=B*r)return{bad:1};
 const n=r>0?Math.ceil(-Math.log(1-r*B/P)/Math.log(1+r)):Math.ceil(B/P);
 return{n,over:Math.max(0,r2(n*P-B))}}

// Какие платежи по кредиту наступили с момента d.last до now.
function credDue(d,now){now=now||new Date();
 const cur=now.getFullYear()*12+now.getMonth();let b=d.b,last=d.last,done=!!d.done;const pays=[];
 if(done||!(d.p>0))return{pays,b,last,done};
 for(let k=d.last+1;k<=cur&&b>0;k++){
  if(k===cur&&now.getDate()<d.day)break;
  const s=credStep(b,d.r,d.p);b=s.b;last=k;
  pays.push({y:Math.floor(k/12),m:k%12,day:d.day,a:s.pay});
  if(b<=0){b=0;done=true}}
 return{pays,b,last,done}}

// Какие регулярные записи ещё не созданы.
function recDue(recs,tx,now){now=now||new Date();
 const cur=now.getFullYear()*12+now.getMonth(),out=[];
 recs.forEach(r=>{for(let k=r.from;k<=cur;k++){
  if(k===cur&&now.getDate()<r.day)continue;
  const y=Math.floor(k/12),m=k%12,key=y+"-"+pad(m+1);
  if((r.skip||[]).includes(key)||tx.some(t=>t.rid===r.id&&dk(t).startsWith(key)))continue;
  out.push({r,y,m,key})}});
 return out}

// Сколько откладывать в месяц, чтобы успеть к сроку dl (YYYY-MM-DD).
function need(rem,dl,now){now=now||new Date();const d=new Date(dl+"T12:00:00");
 if(ld(d)<ld(now))return{late:true};
 const m=Math.max(1,(d.getFullYear()-now.getFullYear())*12+d.getMonth()-now.getMonth());return{m,per:Math.ceil(rem/m)}}

const forecast=(exp,day,dim)=>day>0?exp/day*dim:0;

const K={ld,r2,dk,mk,net,sums,carry,credStep,cinfo,credDue,recDue,need,forecast};
if(typeof module!=="undefined"&&module.exports)module.exports=K;else root.K=K;
})(typeof window!=="undefined"?window:globalThis);
