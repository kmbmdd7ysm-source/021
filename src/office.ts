import {shell,type Ctx} from './ui.ts'
import {check,all,type Dict} from './model.ts'
export function office(c:Ctx){return shell(c,'Center Vision · 021',all(c.d.orders).map(o=>o.id+' '+o.status).join('<br>'))}
export function operate(_c:Ctx,_b:Dict<string>){check(false)}
