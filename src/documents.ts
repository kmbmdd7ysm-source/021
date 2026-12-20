import { all, check, type Order } from './model.ts'
import { e, type Ctx } from './ui.ts'
import { allow } from './operations.ts'
export function documents(c:Ctx,o:Order){
 const {t,d,money,lang}=c
 check(c.u===o.owner||allow(c.role,'settle')||allow(c.role,'ship'))
 const price=(x:number)=>money(x,o.currency)
 const list=all(d.posts).filter(x=>x.ref===o.id).sort((a,b)=>a.doc.localeCompare(b.doc))
 const events=list.map(x=>{
  const kind=x.credit==='Refund payable'?t('Credit note','إشعار دائن'):x.debit==='Refund payable'?t('Refund receipt','إيصال استرداد'):x.credit==='Advances'&&x.debit!=='Discounts'?t('Payment receipt','إيصال دفع'):x.credit==='COD receivable'&&x.debit==='Bank'?t('Cash settlement','تسوية نقدية'):''
  if(!kind)return ''
  return '<p>'+kind+' · '+e(x.doc)+' · '+new Date(x.at).toLocaleDateString(lang)+' · '+price(x.amount)+'</p>'
 }).join('')
 const confirmed=['confirmed','complete'].includes(o.status)
 return '<section class="paper"><h2>'+ (confirmed?t('Invoice','فاتورة'):t('Order statement','كشف الطلب'))+' · <bdi>'+e(o.id)+'</bdi></h2><p>'+new Date(o.at).toLocaleDateString(lang)+' · '+e(o.currency)+' · FX '+o.fx+'</p>'+
 o.lines.map(l=>'<p>'+e(l.sku)+' × '+l.qty+' · '+price(l.price*l.qty)+' · '+e(l.phase)+'</p>').join('')+
 '<p>'+t('Net items','صافي القطع')+' '+price(o.lines.filter(l=>l.phase!=='cancelled').reduce((s,l)=>s+l.refund,0))+' · '+t('Shipping','الشحن')+' '+price(o.shipping)+' · '+t('Tax','ضريبة')+' '+price(o.tax)+' · '+t('Wrap','التغليف')+' '+price(o.pack)+'</p>'+
 '<b>'+t('Order total','إجمالي الطلب')+' '+price(o.total)+'</b>'+events+
 '<p>'+t('Outstanding','الباقي')+' '+price(Math.max(0,o.total-o.paid))+' · '+t('Credits issued','ائتمانات صادرة')+' '+price(o.refunded)+'</p><button data-print>'+t('Print documents','طباعة المستندات')+'</button></section>'
}
