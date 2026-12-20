import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
export function sqliteStore(path=':memory:'){
 const db=new DatabaseSync(path)
 db.exec(readFileSync(new URL('../drizzle/0000_workspace.sql',import.meta.url),'utf8').replaceAll('CREATE TABLE `rg_', 'CREATE TABLE IF NOT EXISTS `rg_'))
 return {prepare(sql){
   const query=db.prepare(sql)
   const build=(...args)=>({bind:build,first:async()=>query.get(...args),all:async()=>({results:query.all(...args)}),run:async()=>({meta:query.run(...args)})})
   return build()
 },close:()=>db.close()}
}
