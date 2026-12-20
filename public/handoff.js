const token=location.hash.slice(1)
history.replaceState(null,'',location.pathname)
const form=document.querySelector('form')
if(/^[\w-]+\.[a-f0-9]{64}$/.test(token)){
 form.elements.ticket.value=token
 form.submit()
}
