import init, {isAuthorized, getCedarVersion} from './vendor/cedar_wasm.js'
import {valid} from './core.js'

export const policy = `permit (
  principal == App::"ReplayGuard",
  action in [Action::"save", Action::"replay",
             Action::"export", Action::"test"],
  resource == Data::"Session"
) when { context.safeShape && context.masked };

forbid (
  principal,
  action in [Action::"export", Action::"test"],
  resource
) when { !context.exportsEnabled };`

let ready=false
export const boot=init().then(()=>{ready=true;return getCedarVersion()}).catch(()=>null)
export function allowed(s,action,exportsEnabled=true){
  if(!ready) return false
  try{
    const result=isAuthorized({
      principal:{type:'App',id:'ReplayGuard'}, action:{type:'Action',id:action},
      resource:{type:'Data',id:'Session'}, entities:[],
      context:{safeShape:valid(s),masked:Array.isArray(s?.events)&&s.events.every(e=>Object.keys(e).every(k=>k==='key'||k==='at'||k==='pos')),exportsEnabled},
      policies:{staticPolicies:policy}
    })
    return result.type==='success' && result.response.decision==='allow' && result.response.diagnostics.errors.length===0
  }catch{return false}
}
