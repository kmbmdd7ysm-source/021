import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage()
await p.goto('http://127.0.0.1:3102/en/cv')
await p.evaluate(async()=>{
const form=document.createElement('form')
form.innerHTML='<label><input type="file"></label><input type="hidden"><button disabled>confirm</button>'
document.body.prepend(form)
const image=document.createElement('canvas');image.width=image.height=400
image.getContext('2d').fillStyle='white'
image.getContext('2d').fillRect(0,0,400,400)
const {redact}=await import('/redact.js')
redact(form.querySelector('input'),image.toDataURL(),form.querySelector('[type=hidden]'),form.querySelector('button'))
})
const el=p.locator('form canvas')
await el.waitFor({timeout:3000})
const box=await el.boundingBox()
await p.mouse.move(box.x+21,box.y+21);await p.mouse.down();await p.mouse.move(box.x+191,box.y+191);await p.mouse.up()
const result=await el.evaluate(async canvas=>{
 const img=new Image();img.src=canvas.closest('form').querySelector('[type=hidden]').value;await img.decode()
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);return [ctx.getImageData(30,30,1,1).data[0],ctx.getImageData(399,399,1,1).data[0]]
})
assert.ok(result[0]<20&&result[1]>240)
console.log('F49 PASS · decoded outgoing JPEG contains opaque manual label mask and preserves unmasked corner')
}finally{await b.close()}
