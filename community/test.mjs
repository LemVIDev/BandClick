import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const a='00000000-0000-4000-8000-000000000001',b=a.slice(0,-1)+'2'
const sql=s=>db.exec(s)
await sql(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}'); create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$; grant usage on schema auth to anon,authenticated;`)
await sql(fs.readFileSync('library.sql','utf8'))
const count=async(t,n)=>assert.equal((await db.query('select * from '+t)).rows.length,n)
await sql(`set role authenticated; set test.uid='${a}'; insert into bc_lists(id,title,visibility) values ('${a}','Band','team'),('${b}','Mine','private'); insert into bc_tracks(id,title,artist,score,team) values ('${a}','Hidden','','{}','${a}'),('${b}','Open','','{}',null); set role anon; set test.uid='';`)
await count('bc_tracks',1)
await count('bc_lists',0)
await sql(`set role authenticated; set test.uid='${b}'`)
await assert.rejects(sql(`insert into bc_members values ('${a}','${b}')`))
await assert.rejects(sql(`insert into bc_verified values ('${b}')`))
await sql(`set test.uid='${a}'; insert into bc_members values ('${a}','${b}'); set test.uid='${b}'; delete from bc_tracks`)
await count('bc_tracks',2)
await count('bc_lists',1)
await sql(`insert into bc_feedback(track,rating,used) values ('${b}',4,now()); set test.uid='${a}'; delete from bc_members; set test.uid='${b}'`)
await count('bc_tracks',1)
await count('bc_stats()',1)
console.log('Passed')
