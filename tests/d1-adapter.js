import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function createDB(){
 const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('../migrations/0002_cadastro_atualizacao.sql',import.meta.url),'utf8'));
 const prep=(query,args=[])=>({bind:(...v)=>prep(query,v),first:async()=>sql.prepare(query).get(...args)||null,all:async()=>({results:sql.prepare(query).all(...args)}),run:async()=>sql.prepare(query).run(...args)});
 return {prepare:prep,batch:async(stmts)=>{sql.exec('BEGIN');try{const res=[];for(const s of stmts)res.push(await s.run());sql.exec('COMMIT');return res}catch(e){sql.exec('ROLLBACK');throw e}},sql}
}
