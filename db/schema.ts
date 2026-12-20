import { sqliteTable, text, integer, check } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
export const owner=sqliteTable('rg_owner',{
  slot:integer('slot').primaryKey(),uid:text('uid').notNull(),email:text('email').notNull()
},t=>[check('owner_slot',sql`${t.slot}=1`)])
export const members=sqliteTable('rg_members',{
  email:text('email').primaryKey(),role:text('role').notNull()
},t=>[check('allowed_role',sql`${t.role} IN ('Developer','Tester')`)])
export const issues=sqliteTable('rg_issues',{
  signature:text('signature').primaryKey(),state:text('state').notNull(),assignee:text('assignee').notNull(),
  snapshot:text('snapshot').notNull(),updated:integer('updated').notNull()
})
export const links=sqliteTable('rg_links',{
  digest:text('digest').primaryKey(),owner:text('owner').notNull(),recipient:text('recipient').notNull(),
  expires:integer('expires').notNull(),snapshot:text('snapshot').notNull(),title:text('title').notNull()
})
export const flags=sqliteTable('rg_flags',{
  name:text('name').primaryKey(),value:integer('value').notNull()
})
