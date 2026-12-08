const K=typeof require!=="undefined"?require("./core.js"):window.K;
let ok=0,bad=0;const out=[];
function t(n,f){try{f();ok++;out.push("✓ "+n)}catch(e){bad++;out.push("✗ "+n+" — "+e.message)}}
const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error("ожидалось "+JSON.stringify(b)+", получили "+JSON.stringify(a))};

t("dk: ds важнее ISO-даты (часовой пояс не двигает месяц)",()=>eq(K.dk({ds:"2026-12-01",d:"2026-11-30T21:30:00Z"}),"2026-12-01"));

t("sums: считает доход, расход, типы и накопления",()=>{
 const tx=[{t:"in",a:1000,ds:"2026-12-01"},{t:"out",a:300,c:"Еда",k:"need",ds:"2026-12-02"},{t:"out",a:100,c:"Кафе",k:"want",ds:"2026-12-03"},
  {t:"sv",a:200,ds:"2026-12-04"},{t:"sw",a:50,ds:"2026-12-05"},{t:"out",a:999,c:"Еда",k:"need",ds:"2026-11-30"}];
 const s=K.sums(tx,"2026-12");eq([s.inc,s.exp,s.sv,s.k.need,s.k.want,s.c["Еда"].a],[1000,400,150,300,100,300])});

t("sums: запись без типа не даёт NaN",()=>{const s=K.sums([{t:"out",a:10,c:"X",ds:"2026-12-01"}],"2026-12");eq([s.exp,s.k.need],[10,0])});

t("carry: переносит остаток прошлых месяцев, накопления вычитаются",()=>{
 const tx=[{t:"in",a:1000,ds:"2026-11-01"},{t:"out",a:400,c:"a",k:"need",ds:"2026-11-02"},{t:"sv",a:100,ds:"2026-11-03"},{t:"in",a:500,ds:"2026-12-01"}];
 eq(K.carry(tx,"2026-12"),500);eq(K.carry(tx,"2026-11"),0)});

t("carry: перерасход переносится со знаком минус",()=>eq(K.carry([{t:"out",a:700,c:"a",k:"need",ds:"2026-10-05"}],"2026-11"),-700));

t("cinfo: кредит без процентов",()=>eq(K.cinfo({b:12000,p:1000,r:0}),{n:12,over:0}));
t("cinfo: платёж не покрывает проценты",()=>eq(K.cinfo({b:100000,p:1000,r:24}),{bad:1}));
t("cinfo: аннуитет 100000 под 12% по 10000 — 11 месяцев",()=>eq(K.cinfo({b:100000,p:10000,r:12}).n,11));
t("cinfo: погашенный долг — пусто",()=>eq(K.cinfo({b:0,p:1000,r:10}),{}));

t("credStep: проценты и остаток",()=>eq(K.credStep(1000,12,500),{i:10,pay:500,b:510}));
t("credStep: последний платёж не больше долга с процентами",()=>eq(K.credStep(100,12,500),{i:1,pay:101,b:0}));

t("credDue: догоняет пропущенные месяцы и закрывает кредит",()=>{
 const now=new Date(2026,11,15),cur=2026*12+11,r=K.credDue({b:3000,r:0,p:1000,day:10,last:cur-3},now);
 eq([r.pays.length,r.b,r.done],[3,0,true])});
t("credDue: платёж этого месяца ждёт своего дня",()=>{
 const now=new Date(2026,11,5),cur=2026*12+11,r=K.credDue({b:3000,r:0,p:1000,day:10,last:cur-3},now);
 eq([r.pays.length,r.b,r.done],[2,1000,false])});
t("credDue: полная симуляция укладывается в прогноз cinfo ±1 мес.",()=>{
 let b=60000,n=0;while(b>0&&n<500){b=K.credStep(b,18,5200).b;n++}
 const p=K.cinfo({b:60000,p:5200,r:18}).n;if(Math.abs(p-n)>1)throw new Error(p+" против "+n)});

const rec={id:1,from:2026*12+10,day:5,t:"out",a:100};
t("recDue: создаёт записи за ноябрь и декабрь",()=>eq(K.recDue([rec],[],new Date(2026,11,15)).map(x=>x.key),["2026-11","2026-12"]));
t("recDue: уважает пропуск месяца",()=>eq(K.recDue([Object.assign({skip:["2026-11"]},rec)],[],new Date(2026,11,15)).map(x=>x.key),["2026-12"]));
t("recDue: не дублирует уже созданную запись",()=>eq(K.recDue([rec],[{rid:1,ds:"2026-12-05"}],new Date(2026,11,15)).map(x=>x.key),["2026-11"]));
t("recDue: до дня платежа текущий месяц не создаётся",()=>eq(K.recDue([rec],[],new Date(2026,11,3)).map(x=>x.key),["2026-11"]));

t("need: 12000 до июня 2027 из декабря 2026 → 6 мес. по 2000",()=>eq(K.need(12000,"2027-06-10",new Date(2026,11,8)),{m:6,per:2000}));
t("need: срок в этом месяце считается как один месяц",()=>eq(K.need(500,"2026-12-30",new Date(2026,11,8)),{m:1,per:500}));
t("need: прошедший срок",()=>eq(K.need(500,"2026-11-30",new Date(2026,11,8)),{late:true}));
t("forecast: 3000 за 10 дней при 30 днях в месяце → 9000",()=>eq(K.forecast(3000,10,30),9000));
t("forecast: нулевой день не ломает",()=>eq(K.forecast(100,0,30),0));

if(typeof document!=="undefined"){document.body.style.cssText="font:15px/1.6 -apple-system,sans-serif;padding:20px;white-space:pre-wrap";document.body.textContent=out.join("\n")+"\n\nПройдено "+ok+", провалено "+bad}
else{console.log(out.join("\n"));console.log("\nПройдено "+ok+", провалено "+bad);process.exit(bad?1:0)}
