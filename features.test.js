import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,modelsFromCatalog} from './index.js'
process.env.AESTRIA_PAIR_DISABLE='1'
function fixture(){
 const routes=new Map(),records=new Map(),state={value:'example-key-first'}
 apply({effect:f=>f(),settings:{describe:()=>[]},connection:{fetch:{register:({path,fetch})=>{assert(!routes.has(path));routes.set(path,fetch);return ()=>{}}}},credentials:{
 resolve:async()=>state.value?{value:state.value}:undefined,describe:async()=>({configured:!!state.value,masked:'••••'}),set:async(_,v)=>state.value=v,unset:async()=>state.value=null,
 readRecord:async k=>records.get(k),modifyRecord:async(k,f)=>{const v=await f(records.get(k));if(v)records.set(k,v)},deleteRecord:async k=>records.delete(k)}})
 const req=async(path,body)=>{const r=await routes.get('/api/aestria/'+path)(new Request('http://localhost/',body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{}));return r.json()}
 return {req,state,records}
}
test('key switching verifies access, hides secrets, isolates readings and clears on logout',async t=>{
 const {req,state,records}=fixture();let denied=false
 t.mock.method(globalThis,'fetch',async(url,opts)=>{assert.equal(url,'https://aestria.net/v1/account/balance');return denied?new Response('',{status:401}):Response.json({currency:'USD',balanceCents:123,key:{name:'Demo',spentCents:50,todayCents:opts.headers.authorization.endsWith('first')?12:35,limitCents:0}})})
 assert.equal((await req('account')).daily[0].cents,12);assert.equal((await req('account')).daily.length,1)
 const change=(action,id)=>req('keys/update',{action,id});await change('remember');const list=await req('keys');assert(!JSON.stringify(list).includes(state.value));const id=list.active;assert(id)
 state.value='example-key-second';await change('remember');assert.equal((await req('account')).daily[0].cents,35);denied=true;assert((await change('switch',id)).error);assert.equal(state.value,'example-key-second');denied=false
 assert((await change('switch',id)).ok);assert.equal(state.value,'example-key-first');await change('forget',id);assert(state.value);assert.equal((await req('keys')).entries.length,1);await req('auth/signout',{});assert.equal(records.size,0);assert.equal(state.value,null)
})
test('active route aggregation uses weighted counts and no invented zero latencies',()=>{
 const route=(count,success,ttftMs,status='active')=>({status,ttftMs,health:{'24h':{requestCount:count,successCount:success}}})
 const [m]=modelsFromCatalog([{id:'claude-sonnet-5',kind:'chat',channels:[route(9,9,1500),route(1,0,0),route(10,1,100,'disabled')]}]);assert.equal(m.popularity,10);assert.equal(m.successPct,90);assert.equal(m.ttftMs,1500);assert(m.releaseDate)
})
test('standard selection is distinct and available without network',async()=>{const {req}=fixture();const {selected}=await req('defaults');assert(selected.length>0);assert.equal(selected.length,new Set(selected).size)})
