import planner,{infer} from './planner.mjs'
export {Budget} from './planner.mjs'

// Local-only diagnostic. No user-supplied prompts, credentials or database calls.
const samples=['quanto sobrou depois de descontar custos e despesas','quais itens tiveram maior saida em unidades','quais itens devo comprar para evitar ficar sem estoque']
export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(url.origin!=='http://127.0.0.1:8787'||env.MODE!=='local-validation') return new Response(null,{status:403})
    if(url.pathname==='/api/self-test'){
      if(request.method!=='POST'||request.headers.has('origin')||request.headers.get('X-Validation')!=='local') return new Response(null,{status:403})
      const question=samples[Number(url.searchParams.get('case'))]
      if(!question) return new Response(null,{status:400})
      return infer(env,question)
    }
    if(url.pathname.startsWith('/api/')) return planner.fetch(request,env)
    return env.ASSETS.fetch(request)
  }
}
