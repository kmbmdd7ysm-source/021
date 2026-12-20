import {all,check,day,get,id,row,type Data,type Dict,type Row} from './model.ts'
import {post,reverse,drift} from './commerce.ts'
export const permission:Dict<string[]>={
finance:['settle','verify','jobs','refund','period','reverse','cost','export'],warehouse:['stock','receive','inventory','transfer','packaging'],purchasing:['receive','supply','price','quote'],service:['service','quote','return','address'],fulfillment:['ship','capture','return','inventory'],marketing:['campaign','content','review','reports'],partner:['partner']}
export function allow(role:string,op:string){return role==='owner'||!!permission[role]?.includes(op)}
export function units(n:string,limit=1e8){check(/^\d+$/.test(n)&&Number.isSafeInteger(+n)&&+n<=limit);return +n}
export function audit(d:Data,who:string,op:string,ref:string,reason:string,before:unknown,after:unknown){
check(reason?.trim().length>=3&&who)
const redacted=(x:unknown)=>JSON.stringify(x,(_k,v)=>['body','phone','address','track','token','link','email'].includes(_k)?undefined:v)??'—'
row(d,op,who,{ref,reason,before:redacted(before),after:redacted(after)},'committed',0,'audit')
}
export function receive(d:Data,sku:string,qty:number,total:number,freight:number,customs:number,handling:number,ref:string){
const v=d.variants[sku];check(v&&qty>0&&Number.isInteger(qty)&&total>0&&![total,freight,customs,handling].some(n=>!Number.isSafeInteger(n)||n<0))
const landed=total+freight+customs+handling
const lots=all(d.rows).filter(r=>r.kind==='lot'&&r.data.sku===sku)
if(!lots.length&&v.available>0)row(d,'lot','021',{sku,remaining:String(v.available),value:String(v.available*v.cost),ref:'opening'},'open',0,'rows',Date.now()-1)
const r=row(d,'lot','021',{sku,remaining:String(qty),value:String(landed),ref},'open')
post(d,r.id,'Inventory','Supplier payable',total)
post(d,r.id,'Inventory','Freight payable',landed-total)
v.cost=Math.round((v.cost*v.available+landed)/(v.available+qty));v.available+=qty
return r
}
export function issue(d:Data,sku:string,n:number){
const lots=all(d.rows).filter(r=>r.kind==='lot'&&r.data.sku===sku&&+r.data.remaining).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))
check(n>0&&Number.isInteger(n)&&lots.reduce((s,r)=>s+ +r.data.remaining,0)>=n)
let total=0,remaining=n
for(const r of lots){
const qty=+r.data.remaining,used=Math.min(qty,remaining)
const part=Math.round(+r.data.value*used/qty)
total+=part;remaining-=used;r.data.remaining=String(qty-used);r.data.value=String(+r.data.value-part)
if(!remaining)break
}
return total
}
export function balance(d:Data){
const accounts:Dict<number>={}
for(const p of all(d.posts)){
 const value=p.currency==='USD'?Math.round(p.amount*p.fx/100):p.amount
 accounts[p.debit]=(accounts[p.debit]||0)+value;accounts[p.credit]=(accounts[p.credit]||0)-value
}
const sum=(...keys:string[])=>keys.reduce((s,k)=>s+(accounts[k]||0),0)
const gross=-sum('Revenue','Discounts','Returns','COGS')
const contribution=gross-sum('Packaging','Fees','Subsidy','Campaign','Partner','Chargeback')
return {accounts,check:all(accounts).reduce((s,x)=>s+x,0),gross,contribution,net:contribution-sum('Expenses')}
}
export function rewards(d:Data,now=Date.now()){
for(const r of all(d.rows).filter(r=>r.kind==='attribution')){
 const o=d.orders[r.data.order],source=d.rows[r.data.source]
 if(!source||!['partner','referral','collab','hunt'].includes(source.kind)||o.owner===source.owner)continue
 if(r.state==='reversed'&&r.data.post){reverse(d,r.data.post);r.state='corrected'}
 if(r.state!=='pending'||now<r.until||o.status!=='complete'||o.paid!==o.total||o.refunded)continue
 if(source.kind==='referral'&&all(d.orders).some(x=>x.owner===source.owner&&x.phone===o.phone)){r.state='rejected';continue}
 const amount=Math.floor(o.total*(source.kind==='referral'?2:+source.data.percent)/100)
 check(amount>=0&&amount<=o.total/2)
 const charge=post(d,o.id,'Partner','Partner payable',amount,o.currency,o.fx)
 r.data.post=charge?.id||'';r.state='accrued'
}
}
export function insight(d:Data,now=Date.now()){
const orders=all(d.orders),sold=orders.filter(x=>x.status==='complete'),rows=all(d.rows)
const count=(xs:string[])=>xs.reduce<Dict<number>>((r,x)=>{r[x]=(r[x]||0)+1;return r},{})
const lines=sold.flatMap(o=>o.lines).filter(l=>l.phase==='delivered')
const replenishment=all(d.variants).map(v=>{
 const units=sold.filter(o=>o.at>now-30*day).flatMap(o=>o.lines).filter(l=>l.sku===v.id&&l.phase==='delivered').reduce((s,l)=>s+l.qty,0)
 return {sku:v.id,units30:units,coverDays:units?Math.floor(v.available*30/units):null,buy:Math.max(0,Math.ceil(units*+d.cfg.days/30)+v.threshold-v.available-v.incoming),confidence:units>=20?'medium':'low'}
})
const failed=rows.filter(r=>r.kind==='search'&&r.state==='miss')
return {orders:orders.length,completed:sold.length,abandoned:orders.filter(x=>x.status==='expired').length,city:count(orders.map(o=>o.route.city)),color:count(lines.map(l=>d.variants[l.sku].crown)),size:count(lines.map(l=>d.variants[l.sku].size)),priceDemand:count(rows.filter(r=>r.kind==='watch').map(r=>r.data.sku)),failed:failed.length,requests:count(rows.filter(r=>r.kind==='finder').map(r=>r.data.text)),returns:count(rows.filter(r=>r.kind==='support').map(r=>r.data.request)),repeat:all(count(sold.map(o=>o.owner))).filter(x=>x>1).length,replenishment,drift:drift(d),queue:all(d.jobs).filter(j=>j.state!=='done').length,stuck:orders.filter(o=>o.status==='confirmed'&&o.parcels.some(p=>p.stage!=='delivered'&&p.eta<now)).map(x=>x.id)}
}
export function bulk(d:Data,s:string,commit=false){
const ids=new Set<string>()
const plan=s.trim().split(/\r?\n/).map(line=>{const [sku,a,...extra]=line.split(',');check(!extra.length&&d.variants[sku]&&!ids.has(sku));ids.add(sku);return {sku,before:d.variants[sku].available,after:units(a,10000)}})
if(commit)for(const r of plan)d.variants[r.sku].available=r.after
return plan
}
export function makeProgram(d:Data,b:Dict<string>,owner:string){
 check(['hunt','partner','collab','drop','battle','campaign'].includes(b.program)&&b.en&&b.ar&&b.rights&&d.variants[b.sku])
 check(/^[a-z0-9-]+$/.test(b.slug)&&b.sku!==b.other&&d.variants[b.other]&&units(b.percent,50)>=0)
 const starts=Date.parse(b.start+'Z')
 check(Number.isFinite(starts)&&units(b.limit,10000)>0)
 const r=row(d,b.program,owner,{starts:String(starts),en:b.en,ar:b.ar,slug:b.slug,sku:b.sku,skus:[b.sku,b.other].join(','),limit:b.limit,percent:b.percent,rights:b.rights,member:b.member||'',perk:b.en},'draft',starts+day*(b.program==='battle'?7:30))
 r.at=starts;return r
}
export function ticket(d:Data,r:Row,b:Dict<string>){
check(r&&['finder','team','custom','support','restore','exchange','review','submission','hunt','partner','collab','campaign','battle','drop','recipient'].includes(r.kind))
const {next}=b
if(next==='quoted'){
check(['finder','team','custom','restore'].includes(r.kind)&&['open','quoted','condition'].includes(r.state)&&b.response&&d.variants[b.sku]&&units(b.amount)>0)
if(r.kind==='finder')check(+b.amount*1000===d.variants[b.sku].price.LYD)
Object.assign(r.data,{amount:b.amount,sku:b.sku,version:id()});r.until=Date.now()+7*day
}else{
const allowed:Dict<string[]>={open:['resolved','condition','proof'],moderation:['approved','rejected'],draft:['approved','rejected'],approved:['production','intake','closed'],intake:['cleaning'],cleaning:['reshaped'],reshaped:['returning'],returning:['closed'],production:['shipped'],shipped:['closed'],review:['ready']}
check(allowed[r.state]?.includes(next))
if(next==='production')check(d.cfg.production==='sandbox')
if(next==='intake')check(d.cfg.trained==='sandbox')
if(next==='proof')check(r.kind==='custom'&&b.response)
if(next==='condition')check(r.kind==='restore')
if(r.kind==='recipient'&&next==='ready')check(b.response&&r.data.delta!=='0')
}
r.data.response=b.response;r.state=next
}
export function pos(d:Data,staff:string,barcode:string,cash:number){
const v=all(d.variants).find(v=>v.barcode===barcode)
check(v&&v.available>0&&cash===v.price.LYD)
const shift=row(d,'shift',staff,{channel:'POS',location:'LY-LAB',cash:String(cash),sku:v.id,barcode},'open')
v.available--;post(d,shift.id,'Cash','Revenue',cash);post(d,shift.id,'COGS','Inventory',v.cost)
return shift
}
export function closeShift(d:Data,r:Row,counted:number){check(r.kind==='shift'&&r.state==='open');r.state=counted===+r.data.cash?'balanced':'investigate';r.data.counted=String(counted);return balance(d)}
export function publish(d:Data,en:string,ar:string,link:string,start:number,until:number){
check(en.trim()&&/[\u0600-\u06ff]/.test(ar)&&['shop','discover','new','collections','drops','ready','community','teams'].includes(link)&&start<until)
const r=row(d,'revision','021',{en,ar,link},'scheduled',until);r.at=start
return r
}
export function rotate(d:Data,now=Date.now()){
const revision=all(d.rows).filter(r=>r.kind==='revision'&&r.state!=='withdrawn'&&r.at<=now&&r.until>now).sort((a,b)=>b.at-a.at)[0]
if(revision){d.cfg.hero=revision.data.en;d.cfg.hero_ar=revision.data.ar;d.cfg.link=revision.data.link;revision.state='published'}
else{d.cfg.hero='IT’S ALWAYS 021.';d.cfg.hero_ar='ديما 021.';d.cfg.link='shop'}
}
export function notify(d:Data,now=Date.now()){
 const hour=(new Date(now).getUTCHours()+2)%24,[start,end]=d.cfg.quiet.split(',').map(Number)
 if(hour>=start||hour<end)return
 for(const r of all(d.jobs).filter(x=>['price','notice','restock'].includes(x.kind)&&x.state==='queued')){
 const ok=r.kind==='notice'||get(d,r.owner).consent
 r.state=ok?'draft':'suppressed'
 }
}

