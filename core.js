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

// today (YYYY-MM-DD, необязательно): записи позже этой даты ещё не считаются.
function sums(tx,key,emo,today){
 const k={need:0,want:0,waste:0},c={};let inc=0,exp=0,sv=0;
 tx.forEach(t=>{const x=dk(t);if(!x.startsWith(key)||(today&&x>today))return;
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


// Сколько можно потратить сегодня. Остаток уже уменьшен сегодняшними тратами td, поэтому возвращаем их в бюджет дня.
function daily(left,pend,td,dl){const day=Math.max(0,(left+td-pend)/Math.max(1,dl));return{day,rest:Math.max(0,day-td)}}

// Первое число месяца через n месяцев: 31 января + 1 месяц не перепрыгивает на март.
const addMonths=(d,n)=>new Date(d.getFullYear(),d.getMonth()+n,1);

// Проверка и чистка данных из копии. env: {kinds:[ключи типов], def:[категории по умолчанию], nid:()=>id}.
// Возвращает только известные поля нужных типов, поэтому битая копия не ломает приложение и не вставляет чужой код в разметку.
function clean(o,env){
 const A=x=>Array.isArray(x)?x:[],N=x=>isFinite(+x)?+x:0,T=x=>typeof x==="string"?x:"",ok=x=>!!x&&typeof x==="object"&&!Array.isArray(x),
  id=x=>Math.round(N(x))||env.nid(),day=x=>Math.min(28,Math.max(1,Math.round(N(x))||1));
 o=ok(o)?o:{};const out={};
 out.tx=A(o.tx).filter(t=>ok(t)&&isFinite(t.a)&&["in","out","sv","sw"].includes(t.t)&&t.d&&!isNaN(new Date(t.d))).map(t=>{
  const x=Object.assign({},t);x.id=id(t.id);x.a=+t.a;x.d=new Date(t.d).toISOString();x.n=T(t.n);
  ["c","e","k"].forEach(k=>{x[k]=t[k]==null?null:T(t[k])});
  if(!/^\d{4}-\d\d-\d\d$/.test(T(t.ds)))delete x.ds;
  if("rid" in t)x.rid=N(t.rid);if("g" in t)x.g=N(t.g);return x});
 if("cats" in o){const seen={};out.cats=A(o.cats).filter(c=>Array.isArray(c)&&typeof c[1]==="string"&&c[1].trim()&&env.kinds.includes(c[2])).map(c=>[T(c[0])||"🏷",c[1].trim(),c[2]]).filter(c=>seen[c[1]]?0:(seen[c[1]]=1));
  if(!out.cats.length)out.cats=env.def.map(c=>c.slice())}
 ["limits","lper"].forEach(k=>{if(k in o){const r={};if(ok(o[k]))Object.keys(o[k]).forEach(n=>{if(k==="limits"?N(o[k][n])>0:o[k][n]==="w")r[n]=k==="limits"?N(o[k][n]):"w"});out[k]=r}});
 if("goals" in o)out.goals=A(o.goals).filter(ok).map(g=>({id:id(g.id),n:T(g.n),t:Math.max(0,N(g.t)),s:Math.max(0,N(g.s)),dl:T(g.dl)}));
 if("debts" in o)out.debts=A(o.debts).filter(d=>ok(d)&&["to","from","credit","card"].includes(d.dir)).map(d=>{
  const x=Object.assign({},d,{id:id(d.id),who:T(d.who),note:T(d.note),due:T(d.due)});
  ["a","b","b0","r","p","lim","last"].forEach(k=>{if(k in d)x[k]=N(d[k])});if("day" in d)x.day=day(d.day);if("done" in d)x.done=d.done?1:0;return x});
 if("rec" in o)out.rec=A(o.rec).filter(ok).map(r=>({id:id(r.id),t:r.t==="in"?"in":"out",a:N(r.a),c:T(r.c),e:T(r.e),k:T(r.k),n:T(r.n),day:day(r.day),from:N(r.from),skip:A(r.skip).filter(x=>typeof x==="string")}));
 if("quick" in o)out.quick=A(o.quick).filter(ok).map(q=>({a:N(q.a),c:T(q.c),e:T(q.e),k:T(q.k),n:T(q.n)}));
 // В заметках разрешён только <b>, остальные «<» экранируются.
 if("notes" in o)out.notes=A(o.notes).filter(n=>ok(n)&&typeof n.h==="string").map(n=>({id:id(n.id),c:T(n.c),h:n.h.replace(/<(?!\/?b>)/g,"&lt;")}));
 if("dis" in o)out.dis=A(o.dis).filter(x=>typeof x==="string").slice(-150);
 ["income","lastBackup"].forEach(k=>{if(k in o)out[k]=N(o[k])});
 if("wk" in o)out.wk=T(o.wk);
 ["notify","carry"].forEach(k=>{if(k in o)out[k]=!!o[k]});
 if(["auto","light","dark"].includes(o.theme))out.theme=o.theme;
 return out}

const K={ld,r2,dk,mk,net,sums,carry,credStep,cinfo,credDue,recDue,need,forecast,daily,addMonths,clean};
if(typeof module!=="undefined"&&module.exports)module.exports=K;else root.K=K;
})(typeof window!=="undefined"?window:globalThis);
