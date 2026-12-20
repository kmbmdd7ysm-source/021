import {shell,type Ctx} from './ui.ts'
import {check,type Dict} from './model.ts'
export function extra(c:Ctx){const {path,grid,models,t}=c;if(['shop','new','ready'].includes(path))return shell(c,t('Shop','تسوّق'),grid(models))}
export function action(_c:Ctx,_act:string,_b:Dict<string>,_back:string):string{check(false)}

