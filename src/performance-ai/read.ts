import { supabase } from '../lib/supabase'
import { generativeEnabled, metrics, periods, plannedQuestion, rewrite, type Context } from './conversation'
import { normalize, match, money, nativeInterpreter, numeric, sections, summarize } from './engine'
import type { Answer, Group, Hit, Intent, Row, Section } from './engine'

export type Scope = { org:string; user:string; allowed:string[]; period:string }
const permission=(section:string)=>section==='warranties'?'work_orders':section
const moduleKey=(section:string)=>['receivables','expenses','cash_entries'].includes(section)?'financial':permission(section)
const restricted = 'A consulta não está disponível para o seu perfil.'
const unavailable = 'Não foi possível confirmar os dados completos. Consulte o módulo ou tente novamente.'
const queries = {
  products:['products','*'], customers:['customers','id,name,phone,email,document'],
  vehicles:['vehicles','id,plate,brand,model,model_year,color,customer_id'],
  suppliers:['suppliers','id,name,phone,email,document'], services:['services','id,name,price'],
  quotes:['quotes','id,customer_id,vehicle_id,status,created_at,notes'],
  work_orders:['work_orders','id,customer_id,vehicle_id,technician,status,created_at,notes'],
  sales:['sales','id,total,customer_id,vehicle_id,created_at,status'],
  warranties:['ap_warranties','id,work_order_id,sale_id,details,created_at'],
  expenses:['expenses','id,amount,description,category,status,paid_at,due_date,created_at'],
  goals:['goals','id,revenue_target,period_start'],
  receivables:['ap_receivables','id,sale_id,due_date,amount,invoice_number'],
  receipts:['ap_receivable_receipts','receivable_id,payments(amount,organization_id)'],
  cash_entries:['cash_entries','id,amount,description,occurred_at,entry_type'],
  payments:['payments','sale_id,paid_at,amount'],
  descriptions:['sale_items','sale_id,description'],
  sale_items:['sale_items','sale_id,product_id,item_type,quantity,unit_cost'],
  balances:['ap_stock_balances','product_id,quantity,location_id'],
  locations:['ap_stock_locations','id,name'],
  moves:['ap_stock_movements','id,product_id,quantity_delta,reason,created_at'],
} as const
type Source = keyof typeof queries
type Read = (source:Source)=>Promise<Row[]>

export async function verify(scope:Scope) {
  const {data,error}=await supabase.auth.getUser()
  if (error || data.user?.id!==scope.user || !scope.org || !scope.user) throw Error('session')
  const {data:member,error:denied}=await supabase.from('organization_members')
    .select('organization_id,user_id,active,role').eq('organization_id',scope.org)
    .eq('user_id',scope.user).eq('active',true).single()
  if (denied || member?.organization_id!==scope.org || member.user_id!==scope.user || member.active!==true) throw Error('membership')
  const admin=['admin','owner'].includes(member.role)
  if (!admin) {
    const result=await supabase.from('user_permissions').select('module,can_view,organization_id,user_id')
      .eq('organization_id',scope.org).eq('user_id',scope.user).eq('can_view',true)
    if (result.error || scope.allowed.some(key=>['dashboard','hr','settings'].includes(key) ||
      !result.data.some(p=>p.organization_id===scope.org && p.user_id===scope.user && p.can_view===true && p.module===moduleKey(key)))) throw Error('access')
  }
  return admin
}

function reader(scope:Scope,signal:AbortSignal):Read {
  const cache=new Map<Source,Promise<Row[]>>()
  async function load(source:Source) {
    const guard=source==='payments'||source==='sale_items'||source==='descriptions'?'sales':source==='receipts'?'receivables':
      ['balances','locations','moves'].includes(source)?'products':permission(source)
    if (!scope.allowed.includes(guard)) throw Error('access')
    if (signal.aborted) throw Error('aborted')
    const [table,fields]=queries[source]
    const select=fields==='*'?fields:'organization_id,'+fields
    const result=await supabase.from(table).select(select,{count:'exact'}).eq('organization_id',scope.org)
      .limit(1000).abortSignal(signal)
    if (result.error || !result.data || result.count!==result.data.length) throw Error('incomplete')
    const rows=result.data as unknown as Row[]
    if (rows.some(r=>r.organization_id!==scope.org)) throw Error('scope')
    return rows
  }
  return source=>{
    if (!cache.has(source)) cache.set(source,load(source))
    return cache.get(source)!
  }
}

const str=(value:unknown)=>String(value??'').slice(0,160)
const join=(...fields:unknown[])=>fields.map(str).filter(Boolean).join(' · ')
const date=(value:unknown)=>str(value).slice(0,10).split('-').reverse().join('/')
const amount=(value:unknown)=>value==null?'Valor indisponível':money(numeric(value))
const statuses:Record<string,string>={draft:'Rascunho',sent:'Enviado',waiting:'Aguardando',in_progress:'Em andamento',completed:'Concluída',finished:'Concluída',delivered:'Entregue',approved:'Aprovado',paid:'Pago',pending:'Pendente',cancelled:'Cancelada',converted:'Convertido',rejected:'Rejeitado',expired:'Expirado'}

async function collect(section:Section,intent:Intent,read:Read,scope:Scope):Promise<Group> {
  const rows=await read(section)
  const hits:Hit[]=[]
  const {tool,terms}=intent
  const names=async (key:Section,column:string)=>new Map((scope.allowed.includes(key)?await read(key):[]).map(r=>[r.id,r[column]]))
  const customers=['vehicles','quotes','work_orders','sales','receivables'].includes(section)?await names('customers','name'):null
  const vehicles=['quotes','work_orders','sales'].includes(section)?await names('vehicles','plate'):null
  const sales=section==='receivables'?await names('sales','customer_id'):null
  const items=section==='sales'?await read('descriptions'):[]
  const receipts=section==='receivables'?await read('receipts'):[]
  const balances=section==='products' && ['available','empty','restock','location'].includes(tool)?await read('balances'):null
  const locations=tool==='location'?new Map((await read('locations')).map(l=>[l.id,l.name])):null
  const moves=tool==='moves'?(await read('moves')).sort((a,b)=>str(b.created_at).localeCompare(str(a.created_at))):null
  for (const row of rows) {
    const id=str(row.id)
    if (!id) continue
    const owner=customers?.get(sales?.get(row.sale_id)??row.customer_id)
    const plate=vehicles?.get(row.vehicle_id)
    const status=statuses[str(row.status)]
    let title=str(row.name)
    let info='',detail=''
    let stock:number|undefined
    const extra:unknown[]=[]
    switch(section) {
      case 'products': {
        title=str(row.name || row.label || row.title)
        const price=row.sale_price
        if (intent.ceiling!==undefined && (price==null || numeric(price)>intent.ceiling)) continue
        if (intent.price!==undefined && (price==null || numeric(price)!==intent.price)) continue
        info=join(row.sku || row.code,amount(price))
        detail=join(row.category,row.description)
        extra.push(row.code,price)
        if (balances) {
          const list=balances.filter(b=>b.product_id===id)
          const units=list.reduce((sum,b)=>sum+numeric(b.quantity),0)
          stock=units
          const min=Number(row.min_stock||0)
          if (tool==='empty' && units>0 || tool==='restock' && !(min>0 && units<=min) || tool==='available' && units<=0) continue
          info=join(info,units+' un.',tool==='restock'?'Mínimo '+min:'')
          if (locations) detail=list.map(b=>join(locations.get(b.location_id) || 'Local não identificado',b.quantity+' un.')).join(' / ') || 'Sem saldo por local'
        }
        if (moves) {
          const recent=moves.filter(m=>m.product_id===id).slice(0,3)
          if (!recent.length) continue
          detail=recent.map(m=>join(date(m.created_at),m.reason,m.quantity_delta)).join(' / ')
        }
        break
      }
      case 'customers': case 'suppliers':
        info=join(row.phone,row.email)
        extra.push(row.document)
        break
      case 'vehicles':
        title=join(row.plate,row.brand,row.model)
        info=join(owner,row.model_year,row.color)
        break
      case 'services': info=amount(row.price);break
      case 'quotes': case 'work_orders':
        if (tool==='quotes' && !['draft','sent'].includes(str(row.status))) continue
        if (tool==='orders' && !['waiting','in_progress'].includes(str(row.status))) continue
        title=join(owner,plate) || id.slice(0,8)
        info=join(status,date(row.created_at),row.technician)
        detail=str(row.notes)
        break
      case 'sales':
        title=join(owner,plate) || 'Venda '+id.slice(0,8)
        info=join(amount(row.total),date(row.created_at),status)
        detail=items.filter(i=>i.sale_id===id).map(i=>str(i.description)).join(', ').slice(0,240)
        break
      case 'warranties': {
        const d=(row.details??{}) as Row
        title=join(d.equipment,d.model) || 'Garantia '+id.slice(0,8)
        info=join(d.serial,d.term,date(row.created_at))
        detail=join(d.coverage,d.exclusions,d.guidance,row.work_order_id?'OS '+str(row.work_order_id).slice(0,8):'',row.sale_id?'Venda '+str(row.sale_id).slice(0,8):'')
        extra.push(row.work_order_id,row.sale_id)
        break
      }
      case 'receivables': {
        const paid=receipts.filter(r=>r.receivable_id===id).reduce((sum,r)=>{
          const payment=r.payments as Row
          if (payment?.organization_id!==scope.org) throw Error('receipt')
          return sum+numeric(payment.amount)
        },0)
        const balance=Math.max(0,Math.round((numeric(row.amount)-paid)*100)/100)
        if (tool==='open' && !balance) continue
        title=str(owner) || 'Cobrança '+id.slice(0,8)
        info=join('Saldo '+money(balance),date(row.due_date))
        detail=join(row.invoice_number,'Venda '+str(row.sale_id).slice(0,8))
        break
      }
      case 'goals': title='Meta '+date(row.period_start);info=amount(row.revenue_target);break
      case 'expenses': case 'cash_entries':
        title=str(row.description)
        info=join(amount(row.amount),date(row.occurred_at||row.paid_at||row.due_date||row.created_at),row.category,status,row.entry_type==='income'?'Entrada':row.entry_type==='expense'?'Saída':'')
        break
    }
    const score=match(terms,[title,info,detail,id,...extra])
    if (score) hits.push({id,title:title||id.slice(0,8),info,detail,score,units:stock})
  }
  hits.sort((a,b)=>Number(b.score)-Number(a.score))
  return {section,count:hits.length,hits:hits.slice(0,intent.section?30:5)}
}

async function classify(text:string,scope:Scope,signal:AbortSignal,previous?:Context) {
  if(!generativeEnabled || !/^[a-zÀ-ÿ ?]+$/i.test(text) || text.length>160) return
  try {
    const {data}=await supabase.auth.getSession()
    if(data.session?.user.id!==scope.user) return
    const r=await fetch('/api/performance-ai',{method:'POST',redirect:'error',
      headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},
      signal:AbortSignal.any([signal,AbortSignal.timeout(6500)]),
      body:JSON.stringify({org:scope.org,question:normalize(text)})})
    if(r.status!==200) return
    const {tool,remaining}=await r.json()
    const query=plannedQuestion(tool,text,previous)
    if(query && Number.isInteger(remaining) && remaining>=0 && remaining<20) return {query,remaining}
  } catch {return}
}

export async function answer(raw:string,scope:Scope,signal:AbortSignal,previous?:Context):Promise<Answer> {
  const text=rewrite(raw,previous)
  if (!text.trim() || text.length>240) return {message:'Digite uma consulta de até 240 caracteres.'}
  const admin=await verify(scope)
  const read=reader(scope,signal)
  const q=normalize(text)
  const summary=/^resumo gerencial(?: (?:neste |no )?(hoje|mes|ano|todo o periodo))?$/.exec(q)
  if(summary){
    if(!admin || !scope.allowed.includes('dashboard')) return {message:restricted}
    const revenue=await nativeInterpreter.interpret('faturamento '+(summary[1]||''))
    if(!revenue) throw Error('period')
    const period=revenue.period||scope.period
    const cards=[]
    for(const tool of ['revenue','profit','target'] as const){
      if(tool==='target' && period!=='month') continue
      if(tool==='target' && !scope.allowed.includes('goals') || tool==='profit' && !scope.allowed.includes('expenses')) continue
      const result=await execute({...revenue,tool},scope,signal,read,admin)
      cards.push({label:result.message,value:result.value??'Indisponível',note:result.warning})
    }
    return {message:'Resumo gerencial',cards,context:{metric:'summary',period:period as Context['period']}}
  }
  const comparison=/^(?:compare|comparar) (.+?) (?:com|e|vs) (.+)$/.exec(q)
  if(comparison && scope.allowed.includes('products')){
    const pair:NonNullable<Answer['comparison']>=[]
    for(const name of comparison.slice(1)){
      const products=await read('products')
      const matches=products.filter(row=>[row.sku,row.code,row.name,row.label,row.title].some(v=>v!=null && normalize(str(v))===name))
      const product=matches[0]
      if(matches.length!==1 || !product.id || pair[0]?.id===product.id)
        return {message:'Preciso de dois produtos distintos e sem ambiguidade. Use o nome completo ou os códigos, como em “Compare AP100 com AD200”.'}
      const units=(await read('balances')).filter(b=>b.product_id===product.id).reduce((sum,b)=>sum+numeric(b.quantity),0)
      pair.push({id:str(product.id),title:str(product.name||product.label||product.title||name),info:str(product.sku||product.code),units,
        price:product.sale_price==null?undefined:numeric(product.sale_price)})
    }
    return {message:'Compare preço de venda e saldo em todos os locais.',comparison:pair}
  }
  let intent=await nativeInterpreter.interpret(text)
  let generated:Awaited<ReturnType<typeof classify>>
  if(admin && scope.allowed.includes('dashboard') && intent?.tool==='search' && intent.terms.length>=2 &&
     /^(como|quais|quanto|qual|o que|me diga|mostre|quero entender|e )\b/.test(q)){
    const plan=await classify(text,scope,signal,previous)
    if(plan){intent=await nativeInterpreter.interpret(plan.query); generated=plan}
  }
  if (!intent) return {message:'Posso consultar registros e indicadores ou abrir módulos. Tente uma sugestão ou informe nome, placa ou código.'}
  if (signal.aborted) throw Error('aborted')
  const result=await execute(intent,scope,signal,read,admin)
  const period=intent.period||scope.period
  if(Object.hasOwn(metrics,intent.tool) && Object.hasOwn(periods,period) && result.message!==restricted)
    result.context={metric:intent.tool as Context['metric'],period:period as Context['period']}
  if(intent.section==='products' && ['available','search'].includes(intent.tool) && intent.price===undefined)
    result.context={products:['Produtos',intent.tool==='available'?'disponíveis':'',...intent.terms].join(' ')}
  if(intent.tool==='restock' && result.groups?.length) {
    const count=result.groups[0].count
    result.message=count===1?'Revise a reposição deste produto. O saldo atingiu o mínimo ou ficou abaixo dele.':
      'Revise a reposição destes '+count+' produtos com saldo igual ou inferior ao mínimo.'
  }
  if(generated) result.generated={remaining:generated.remaining}
  return result
}

async function execute(intent:Intent,scope:Scope,signal:AbortSignal,read:Read,admin:boolean):Promise<Answer>{
  if (['profit','revenue','target','ranking'].includes(intent.tool)) {
    if (!admin || !scope.allowed.includes('dashboard')) return {message:restricted}
    const sources:Source[]=['sales','payments']
    if (intent.tool==='target') sources.push('goals')
    if (intent.tool==='profit') sources.push('expenses','sale_items')
    if (intent.tool==='ranking') sources.push('products','sale_items')
    const rows=Object.fromEntries(await Promise.all(sources.map(async key=>[key,await read(key)])))
    return summarize(intent,intent.period||scope.period,new Date().toLocaleDateString('en-CA'),rows)
  }
  const keys=(intent.section?[intent.section]:Object.keys(sections) as Section[]).filter(k=>scope.allowed.includes(permission(k)))
  if (!keys.length || (intent.tool==='open' && (!scope.allowed.includes('customers')||!scope.allowed.includes('sales')))) return {message:restricted}
  const groups:Group[]=[]
  let incomplete=false
  for (let offset=0;offset<keys.length;offset+=3) {
    const batch=await Promise.allSettled(keys.slice(offset,offset+3).map(key=>collect(key,intent,read,scope)))
    for (const result of batch) {
      if (result.status==='rejected') {
        if (result.reason instanceof Error && result.reason.message==='scope') throw result.reason
        incomplete=true
      }
      else if (result.value.count) groups.push(result.value)
    }
    if (signal.aborted) throw Error('aborted')
  }
  const count=groups.reduce((n,g)=>n+g.count,0)
  const pending=intent.tool==='quotes'?'Rascunhos e propostas enviadas.':intent.tool==='orders'?'Aguardando ou em andamento.':undefined
  const summary=count===1?'1 resultado encontrado':count+' resultados encontrados'
  return {message: count ? summary : incomplete ? unavailable : 'Nenhum registro correspondente. Tente outro nome, código ou placa.',
    groups,warning:incomplete && count?'Algumas fontes não puderam ser consultadas por completo.':pending}
}
