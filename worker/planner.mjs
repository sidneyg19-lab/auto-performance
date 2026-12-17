export const model='@cf/meta/llama-3.1-8b-instruct-fp8-fast'
export const dailyLimit=20
const tools={revenue:'faturamento, receita bruta',profit:'lucro após custos e despesas',ranking:'itens mais vendidos por quantidade',restock:'itens no estoque mínimo ou abaixo',empty:'itens sem saldo'}
const vocabulary=new Set(('a o as os ao e em de da do dos das no na nos nas que qual quais como quanto foi esta estao nossa nosso me diga mostre preciso saber quero entender anda vai saiu sai entrou vendemos vendido vendidos mais melhor maior venda vendas receita faturamento lucro ganho resultado desempenho produtos itens estoque zerou acabou acabando falta faltando comprar repor recomprar reposicao giro dinheiro loja negocio por favor estamos com sem tem temos saldo baixo esgotado esgotados campeoes saida popular populares ainda sobrou sobra depois descontar descontando custos despesas descontados posso ver tiveram sairam unidades quantidade venderam preciso compras mercadorias devo priorizar compra para evitar ficar zerado risco ficar minimo pelo periodo neste hoje mes ano todo este todas todos agora daquilo realmente bruto bruta liquido total').split(' '))
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const fallback=()=>new Response(null,{status:204,headers:{'Cache-Control':'no-store'}})
const day=()=>new Date(Date.now()).toISOString().slice(0,10)
export async function authorize(env,token,org,request=fetch) {
  if(typeof org!=='string'||!uuid.test(org)||!/^Bearer [\w.-]+$/.test(token)) return false
  async function get(path){
    const r=await request(env.SUPABASE_URL+path,{headers:{Authorization:token,apikey:env.PUBLISHABLE_KEY},redirect:'error',signal:AbortSignal.timeout(1500)})
    if(!r.ok) throw Error('access')
    return r.json()
  }
  const {id}=await get('/auth/v1/user')
  if(typeof id!=='string'||!uuid.test(id)) return false
  const rows=await get('/rest/v1/organization_members?select=user_id,organization_id,role,active&active=eq.true&user_id=eq.'+id+'&organization_id=eq.'+org)
  const m=rows[0]
  return rows.length===1 && m.user_id===id && m.organization_id===org && m.active===true && ['admin','owner'].includes(m.role)
}

// One private SQLite-backed Durable Object for all organizations. Never refund failures.
export class Budget {
  constructor(ctx){this.storage=ctx.storage}
  async fetch(request){
    const {date,action}=await request.json()
    const remaining=await this.storage.transaction(async tx=>{
      const prior=await tx.get('daily')
      if(date!==day() || prior?.date>date) return -1
      const count=prior?.date===date?prior.count:0
      if(action==='lock'){
        await tx.put('daily',{date,count:dailyLimit})
        return -1
      }
      if(action!=='reserve'||!Number.isSafeInteger(count)||count<0||count>=dailyLimit) return -1
      await tx.put('daily',{date,count:count+1})
      return dailyLimit-count-1
    })
    return remaining<0?new Response(null,{status:429}):Response.json({remaining})
  }
}

export async function infer(env,question){
  const date=day()
  // Manual Free attestation expires at UTC midnight. No Gateway or REST fallback.
  if(env.FREE_CONFIRMED_UTC!==date || Date.now()%86400000>=86340000 ||
     !env.AI?.run || typeof question!=='string' || question.length>160 ||
     question.split(' ').some(w=>!vocabulary.has(w))) return fallback()
  const budget=env.BUDGET.getByName('performance-ai-v1')
  const update=action=>budget.fetch('https://internal/budget',{method:'POST',body:JSON.stringify({date,action})})
  const reservation=await update('reserve')
  if(reservation.status!==200) return fallback()
  const {remaining}=await reservation.json()
  if(!Number.isInteger(remaining)||remaining<0||remaining>=dailyLimit||date!==day()) return fallback()
  let output
  try {
    output=await env.AI.run(model,{temperature:0,max_tokens:12,messages:[
      {role:'system',content:'Classifique a pergunta em português. Retorne só uma chave exata, sem formatação. Se houver ambiguidade ou múltiplos pedidos responda none. '+JSON.stringify(tools)},
      {role:'user',content:question}
    ]})
    if(typeof output?.response!=='string') throw Error('provider')
  } catch {
    await update('lock')
    return fallback()
  }
  const tool=output.response.trim()
  if(!Object.hasOwn(tools,tool)) return fallback()
  return Response.json({tool,date,remaining},{headers:{'Cache-Control':'no-store'}})
}

export default {
  async fetch(request,env){
    try {
      if(env.MODE!=='local-validation' || new URL(request.url).origin!=='http://127.0.0.1:8787' ||
         request.method!=='POST'||new URL(request.url).pathname!=='/api/performance-ai' ||
         !/^\d{1,3}$/.test(request.headers.get('content-length')??'') ||
         request.headers.get('content-type')!=='application/json') return fallback()
      const {org,question}=await request.json()
      if(!await authorize(env,request.headers.get('Authorization'),org)) return fallback()
      return await infer(env,question)
    } catch {return fallback()}
  }
}
