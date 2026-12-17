// No Pages route. Only an independently verified, account-wide meter can unlock inference.
const tools = {revenue:'Faturamento',profit:'Lucro estimado',ranking:'Produtos mais vendidos',restock:'Produtos para reposição',empty:'Produtos sem estoque'}
export const model='@cf/meta/llama-3.1-8b-instruct-fp8-fast'
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const fallback=()=>new Response(null,{status:204})
export async function authorize(env,token,org,request=fetch) {
  if(!uuid.test(org) || !/^Bearer [\w.-]+$/.test(token)) return false
  async function get(path){
    const r=await request(env.SUPABASE_URL+path,{headers:{Authorization:token,apikey:env.PUBLISHABLE_KEY},redirect:'error',signal:AbortSignal.timeout(1500)})
    if(!r.ok) throw Error('access')
    return r.json()
  }
  const {id}=await get('/auth/v1/user')
  if(!uuid.test(id)) return false
  const rows=await get('/rest/v1/organization_members?select=user_id,organization_id,role,active&active=eq.true&user_id=eq.'+id+'&organization_id=eq.'+org)
  const m=rows[0]
  return rows.length===1 && m.user_id===id && m.organization_id===org && m.active===true && ['admin','owner'].includes(m.role)
}

// Singleton Durable Object per Cloudflare account. Reservations survive failures and retries.
export class Budget {
  constructor(ctx){this.storage=ctx.storage}
  async fetch(request){
    const {used,day}=await request.json()
    const allowed=await this.storage.transaction(async tx=>{
      const previous=await tx.get('daily')
      const reserved=previous?.day===day?previous.reserved:0
      // Deliberately double-count metered calls. Never refund an ambiguous result.
      if(day!==new Date().toISOString().slice(0,10) || !Number.isFinite(used) || used<0 || used+reserved+64>8000) return false
      await tx.put('daily',{day,reserved:reserved+64})
      return Math.floor(8000-used-reserved-64)
    })
    return allowed===false?new Response(null,{status:429}):Response.json({remaining:allowed})
  }
}

export default {
  async fetch(request,env){
    try {
      if(env.ENABLED!=='verified-free' || request.method!=='POST' || new URL(request.url).pathname!=='/api/performance-ai' ||
         !/^\d{1,3}$/.test(request.headers.get('content-length')??'')) return fallback()
      const {org,question}=await request.json()
      if(typeof question!=='string' || question.length>160 ||
        question.split(' ').some(w=>!('a o as os em de da do no na que qual quais como quanto foi esta nossa nosso me diga mostre preciso saber quero entender anda vai saiu sai entrou vendemos vendido vendidos mais melhor maior venda vendas receita faturamento lucro ganho resultado desempenho produtos itens estoque zerou acabou acabando falta faltando comprar repor recomprar reposicao giro dinheiro loja negocio por favor estamos com sem tem temos saldo baixo esgotado esgotados campeoes saida popular populares'.split(' ').includes(w)))) return fallback()
      if(!await authorize(env,request.headers.get('Authorization'),org)) return fallback()
      const now=Date.now(),day=new Date(now).toISOString().slice(0,10)
      const state=await env.METER.snapshot()
      if(state.plan!=='Workers Free'||state.account!==env.ACCOUNT_ID||!env.ACCOUNT_ID||state.day!==day||
        !Number.isFinite(state.at)||state.at>now||now-state.at>15000||state.limit!==10000||
        state.prepaid!==false||state.model!==model||state.freeEligible!==true||now%86400000>86340000) return fallback()
      const budget=env.BUDGET.getByName(env.ACCOUNT_ID)
      const reservation=await budget.fetch('https://internal/reserve',{method:'POST',body:JSON.stringify({used:state.used,day})})
      if(reservation.status!==200) return fallback()
      const {remaining}=await reservation.json()
      if(!Number.isInteger(remaining)||remaining<0||remaining>7936) return fallback()
      const output=await env.AI.run(model,{temperature:0,max_tokens:12,messages:[
        {role:'system',content:'Classifique a pergunta. Responda apenas com uma chave exata ou none se ambígua. '+JSON.stringify(tools)},
        {role:'user',content:question}
      ]})
      const tool=output.response.trim()
      if(!Object.hasOwn(tools,tool)) return fallback()
      return Response.json({tool,day,remaining},{headers:{'Cache-Control':'no-store'}})
    } catch {return fallback()}
  }
}
