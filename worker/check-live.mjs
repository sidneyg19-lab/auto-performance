import {model} from './planner.mjs'
for(const [i,expected] of ['profit','ranking','restock'].entries()){
  const start=Date.now()
  const r=await fetch('http://127.0.0.1:8787/api/self-test?case='+i,{
    method:'POST',headers:{'X-Validation':'local'},redirect:'error',signal:AbortSignal.timeout(15000)})
  if(r.status!==200) throw Error('Inferência indisponível ou bloqueada. HTTP '+r.status)
  const {tool,remaining}=await r.json()
  console.log({model,expected,tool,ms:Date.now()-start,remaining})
  if(tool!==expected) throw Error('Classificação incorreta. Não ativar.')
}
