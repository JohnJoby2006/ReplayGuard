// Integration for a consenting test checkout. This module attaches no listeners,
// reads no DOM, and sends no requests. The host explicitly supplies milestones.
import {recorder, isField} from './core.js'
import {allowed, boot} from './policy.js'

export function createCheckoutCapture({consent=false}={}){
  if(consent!==true)throw new Error('Recording needs consent')
  let capture=recorder()
  return {
    field(key){ if(capture&&isField(key))return capture.record(key);return false },
    pay(){ return capture?.record('pay')??false },
    request(){ return capture?.record('request')??false },
    cancel(){capture=null},
    async finish(status){
      if(!capture)throw new Error('No active recording')
      const scenario=status===500?'failure':status===504?'timeout':status===200?'success':null
      if(!scenario||!capture.record('result'))throw new Error('Incomplete or unsupported checkout')
      const data={...capture.finish(1,scenario),integrated:true}
      await boot
      if(!capture||!allowed(data,'save')||!allowed(data,'export'))throw new Error('Capture cancelled or blocked')
      capture=null
      return JSON.stringify(data,null,2)
    }
  }
}
