import {fields, fieldNames, cases, price, icon, isField} from './core.js'
const brand=`<span class="forma"><svg viewBox="0 0 30 28" aria-hidden="true"><path d="M0 26 11 3h8L8 26zM12 26 23 3h7L19 26z"/></svg>forma</span>`

function markup(live){
  return `<div class="shop ${live?'live':''}">
    <div class="storebar">${brand}<span>${icon('lock-keyhole',15)} Secure checkout</span></div>
    <div class="basket"><section class="product">
      <img src="./assets/aura.webp" width="400" height="400" alt="Silver over-ear headphones against a lavender background">
      <div><b>Aura Pro</b><strong>${price}</strong></div>
      <p>Silver <span>·</span> Qty 1</p>
    </section>
    <form autocomplete="off"><h2>Payment details</h2>
    <div class="details">${fieldNames.map(k=>`<label data-key="${k}">${fields[k].label}
      <span class="entry">${fields[k].icon?icon(fields[k].icon):''}${live?
        `<input type="text" required pattern=".*[^ ].*" autocomplete="off" spellcheck="false" data-testid="${k}" placeholder="${fields[k].fake}" maxlength="80">`:
        '<span class="mask"></span>'+icon('eye-off',16,'maskicon')}</span></label>`).join('')}</div>
    <button data-key="pay" data-testid="pay" class="pay" type="submit" ${live?'':'tabindex="-1"'}>Pay ${price}</button>
    <div class="response" data-testid="result" role="status"></div></form>
    </div>
    ${live?'':'<div class="cursor"><div></div><svg viewBox="0 0 32 36"><path d="M2 3.6C1.7 2.1 3 1.4 4.2 2.2l25.4 17.4c1.1.7.8 2.2-.6 2.4l-11.4.9-6.1 10.2c-.7 1.1-2.2.8-2.5-.4Z" fill="#8457fc" stroke="white" stroke-width="2.1"/></svg></div>'}
  </div>`
}
export function mountCheckout(el,scenario,record=()=>{},onFinish=()=>{}){
  el.innerHTML=markup(true)
  const form=el.querySelector('form'), inputs=[...form.querySelectorAll('input')]
  const btn=form.querySelector('button'), outcome=form.querySelector('.response')
  // Observe the configured field identifier only. No field data is collected.
  for(const input of inputs)input.addEventListener('input',()=>record(input.dataset.testid))
  let busy=false
  form.addEventListener('submit',async e=>{
    e.preventDefault()
    if(busy)return
    busy=true
    inputs.forEach(input=>{record(input.dataset.testid);input.value='';input.disabled=true})
    record('pay')
    btn.disabled=true
    btn.textContent='Processing…'
    // Local stub. Never transmit a payment or send input values over the network.
    const result=cases[scenario]
    await new Promise(r=>setTimeout(r,200))
    if(!el.isConnected)return
    record('request')
    await new Promise(r=>setTimeout(r,scenario==='timeout'?1000:350))
    if(!el.isConnected)return
    const response=new Response(null,{status:result.status,statusText:result.reason})
    outcome.dataset.status=String(response.status)
    outcome.textContent=result.message
    btn.textContent=response.ok?'Paid':'Pay '+price
    record('result')
    onFinish(response.status)
  })
  return {fill:(key)=>{const input=inputs.find(i=>i.dataset.testid===key)
    if(!input||busy)return
    input.value=fields[key].fake
    input.dispatchEvent(new Event('input',{bubbles:true}))
  },submit:()=>btn.click()}
}

export function paintReplay(el,s,index){
  if(!el.firstChild)el.innerHTML=markup(false)
  const events=s.events.slice(0,index+1), c=cases[s.scenario]
  const key=events.at(-1).key
  for(const k of fieldNames){
    const field=el.querySelector('[data-key="'+k+'"]')
    const filled=events.some(e=>e.key===k)
    field.classList.toggle('filled',filled)
    field.classList.toggle('editing',key===k)
    field.querySelector('.mask').textContent=filled?fields[k].mask:''
  }
  const success=c.status===200, end=key==='result'
  const outcome=el.querySelector('.response')
  outcome.dataset.status=end?String(c.status):''
  outcome.innerHTML=end?icon(success?'circle-check':'circle-alert')+c.message:''
  el.querySelector('button').textContent=key==='request'?'Processing…':end&&success?'Paid':'Pay '+price
  const point=el.querySelector('.cursor'), target=el.querySelector('[data-key="'+(isField(key)?key:'pay')+'"]')
  point.hidden=key==='load'
  const box=target.getBoundingClientRect(), ref=el.getBoundingClientRect()
  if(ref.width){
    point.style.left=100*(box.left-ref.left+box.width*(isField(key)?.67:.695))/ref.width+'%'
    point.style.top=100*(box.top-ref.top+box.height*(isField(key)?.71:.56))/ref.height+'%'
  }
  point.classList.toggle('clicked',!isField(key))
}
