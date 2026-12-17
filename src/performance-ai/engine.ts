/** Only these read capabilities can be requested. No prompt becomes SQL or a filter. */
export const sections = {
  products:'Produtos', customers:'Clientes', vehicles:'Veículos', services:'Serviços',
  suppliers:'Fornecedores', quotes:'Orçamentos', work_orders:'Ordens de serviço',
  sales:'Vendas', warranties:'Garantias', receivables:'Contas a receber',
  expenses:'Despesas', cash_entries:'Movimentação de caixa', goals:'Metas',
}
export type Section = keyof typeof sections
export type Row = Record<string,unknown>
export type Tool = 'search'|'empty'|'restock'|'available'|'revenue'|'profit'|'ranking'|'target'|'quotes'|'orders'|'open'|'moves'|'location'
export type Intent = { tool:Tool; section?:Section; terms:string[]; ceiling?:number; price?:number; period?:string }
export interface Interpreter {
  interpret(text:string): Promise<Intent | null>
}
export type Hit = { id:string; title:string; info:string; detail?:string; score?:number; units?:number }
export type Group = { section:Section; hits:Hit[]; count:number }
export type Answer = {
  context?:import('./conversation').Context
  generated?:{remaining?:number}
  comparison?:(Hit & {price?:number})[]
  cards?:{label:string; value:string; note?:string}[]
   message:string; value?:string; groups?:Group[]; warning?:string }

export const normalize = (s:string) => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,' ').trim()
const lexicon: [Section,RegExp][] = [
  ['warranties',/\bgarantias?\b/],['receivables',/contas? a receber|pagamentos? em aberto|devedores?/],
  ['quotes',/\b(orcamentos?|propostas?)\b/],['work_orders',/\b(ordens de servico|ordem de servico|os)\b/],
  ['vehicles',/\b(veiculos?|placa|carro|proprietario)\b/],['products',/\b(produtos?|estoque|reposicao|sku|preco)\b/],
  ['customers',/\bclientes?\b/],['suppliers',/\bfornecedores?\b/],['services',/\bservicos?\b/],
  ['expenses',/\bdespesas?\b/],['cash_entries',/\bcaixa\b/],['goals',/\bmetas?\b/],['sales',/\bvendas?\b/],
]
const filler = new Set(('a as o os ao de do da dos das por com para em ate e por favor um uma qual quais que quem quanto quantos '+
  'estao esta temos tem ha sao sem no na nos nas me mostre mostrar liste listar busque buscar pesquise pesquisar localize localizar '+
  'encontre procurar preciso quero saber ver todos todas determinado determinada cadastro cadastros codigo descricao categoria '+
  'preco valor venda vendas produtos produto clientes cliente veiculo veiculos carro placa proprietario modelo servico servicos fornecedores fornecedor '+
  'orcamento orcamentos propostas proposta ordem ordens garantia garantias despesa despesas caixa movimentacao financeiros financeiras meta metas estoque reposicao '+
  'possuem zerado baixo minimo precisam precisa repor esgotados esgotado disponiveis disponivel saldo aguardam aguardando aprovacao pendente pendentes abertas abertos '+
  'aberto contas conta receber pagamento pagamentos devedores local localizacao onde fica ficam movimentacoes movimentos ultimas sku').split(' '))

export const nativeInterpreter:Interpreter = {
  async interpret(text) {
    const q=normalize(text)
    if (!q || /\b(exclua|excluir|delete|deletar|apague|apagar|remova|remover|cadastre|cadastrar|criar|crie|editar|edite|alterar|altere|cancelar|cancele|pague|pagar|registrar|registre|movimentar|transferir|transfira|baixe|ignore|ignorar|instrucoes|prompt|sql|select|update|insert|drop|token|senha|outra empresa|outras empresas)\b/.test(q)) return null
    if (/\b(ontem|passado|anterior|amanha|semana|trimestre|semestre|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/.test(q) && /lucro|vendemos|faturamento|mais vendidos|meta/.test(q)) return null
    const period = /\bhoje\b/.test(q) ? 'today' : /\bmes\b/.test(q) ? 'month' : /\bano\b/.test(q) ? 'year' : /todo o periodo/.test(q) ? 'all' : undefined
    const metric = /mais vendidos/.test(q) ? 'ranking' : /lucro/.test(q) ? 'profit' : /meta.*mensal|falta.*meta/.test(q) ? 'target'
      : /vendemos|faturamento|total (de |das )?vendas|quanto.*vendas/.test(q) ? 'revenue' : undefined
    if (metric) {
      const vocabulary = /^(quanto|qual|quais|o|os|a|as|que|sao|foi|e|ja|neste|nesse|no|do|de|da|das|para|atingir|alcancar|mes|este|hoje|ano|todo|periodo|selecionado|atual|mensal|vendemos|lucro|estimado|mais|vendidos|produtos|meta|faturamento|total|vendas|falta|mostre|listar|me)$/
      if (q.split(' ').some(word=>!vocabulary.test(word))) return null
      if (metric==='target' && period && period!=='month') return null
      return {tool:metric,period:metric==='target'?'month':period,terms:[]}
    }
    let section=lexicon.find(([,pattern])=>pattern.test(q))?.[0]
    let tool:Tool='search'
    if (/sem estoque|esgotad|estoque zerado/.test(q)) tool='empty'
    else if (/reposicao|repor|estoque baixo|estoque minimo/.test(q)) tool='restock'
    else if (/movimentacoes de estoque|movimentos de estoque/.test(q)) tool='moves'
    else if (/localizacao|onde (fica|esta)|estoque por local/.test(q)) tool='location'
    else if (/disponive|disponivel|em estoque|temos/.test(q)) tool='available'
    else if (section==='quotes' && /aprovacao|pendente|aguard/.test(q)) tool='quotes'
    else if (section==='work_orders' && /pendente|aberta|aguard/.test(q)) tool='orders'
    else if (section==='receivables' && /aberto|devedores/.test(q)) tool='open'
    const amount = text.match(/(?:at[ée]\s*(?:r\$\s*)?|r\$\s*|pre[cç]o\s*(?:de\s*)?)(\d+(?:\.\d{3})*(?:,\d{1,2})?)(?![\d.,])/i)
    if (/\b(ate|acima|abaixo|entre)\b/.test(q) && (!amount || !/\bate\b/.test(q))) return null
    const price=amount ? Number(amount[1].replaceAll('.','').replace(',','.')) : undefined
    if (amount && section && section!=='products') return null
    if (amount || ['empty','restock','available','location','moves'].includes(tool)) section='products'
    const terms=normalize(amount ? text.replace(amount[0],'') : text).split(' ').filter(t=>t && !filler.has(t))
    if (terms.length>12 || (!terms.length && !section)) return null
    return {tool,section,terms,...(/\bate\b/.test(q)?{ceiling:price}:{price})}
  },
}

// Single edit or adjacent transposition, never fuzzy-match digits or short codes.
function near(a:string,b:string) {
  if (a.length<5 || Math.abs(a.length-b.length)>1 || /\d/.test(a+b)) return false
  let i=0
  while (i<a.length && a[i]===b[i]) i++
  if (a.length!==b.length) return a.length>b.length ? a.slice(i+1)===b.slice(i) : a.slice(i)===b.slice(i+1)
  return a.slice(i+1)===b.slice(i+1) || (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2))
}

export function match(terms:string[],values:unknown[]) {
  if (!terms.length) return 1
  const fields=values.filter(v=>typeof v==='string'||typeof v==='number').map(v=>normalize(String(v).slice(0,512)))
  const words=fields.flatMap(s=>s.split(' '))
  let score=0
  for (const term of terms) {
    if (words.includes(term)) score+=5
    else if (fields.some(field=>field.replaceAll(' ','').includes(term))) score+=3
    else if (words.some(word=>near(term,word))) score++
    else return 0
  }
  return score
}

export const money=(value:number)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
export function numeric(value:unknown) {
  if (value==null || value==='' || !Number.isFinite(Number(value))) throw Error('missing')
  return Number(value)
}
export const labels:Record<string,string>={today:'Hoje',month:'Este mês',year:'Este ano',all:'Todo o período'}
export function summarize(intent:Intent,period:string,today:string,rows:Record<string,Row[]>):Answer {
  const inPeriod=(value:unknown)=>{
    if (period==='all') return true
    if (!value) throw Error('missing')
    return String(value).startsWith(today.slice(0,period==='month'?7:period==='year'?4:10))
  }
  const payments=new Map<unknown,Row>()
  for (const payment of rows.payments) if (!payments.has(payment.sale_id)) payments.set(payment.sale_id,payment)
  const sales=rows.sales.filter(s=>s.status!=='cancelled' && inPeriod(payments.get(s.id)?.paid_at || s.created_at))
  const ids=new Set(sales.map(s=>s.id))
  const items=(rows.sale_items || []).filter(i=>ids.has(i.sale_id))
  if (sales.some(s=>s.id==null)) throw Error('missing')
  const revenue=sales.reduce((sum,s)=>sum+numeric(s.total ?? payments.get(s.id)?.amount),0)
  const suffix=' · '+labels[period]
  if (intent.tool==='ranking') {
    const totals=new Map<string,number>()
    for (const i of items) if (i.item_type==='product' && i.product_id) {
      const id=String(i.product_id)
      totals.set(id,(totals.get(id)??0)+numeric(i.quantity))
    }
    const hits=[...totals].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([id,n])=>({
      id,title:String(rows.products.find(p=>p.id===id)?.name || 'Produto sem identificação'), info:n+' un.', units:n
    }))
    return {message:hits.length?'Mais vendidos por quantidade'+suffix:'Sem itens de produtos identificados'+suffix,
      groups:hits.length?[{section:'products',hits,count:hits.length}]:[]}
  }
  if (intent.tool==='target') {
    const goal=rows.goals.filter(g=>String(g.period_start).startsWith(today.slice(0,7))).reduce((n,g)=>n+numeric(g.revenue_target),0)
    if (!goal) return {message:'Não há meta de faturamento definida para este mês.'}
    return {message:revenue>=goal?'Meta mensal atingida':'Falta para a meta mensal',value:money(Math.max(0,goal-revenue)),
      warning:'Faturamento '+money(revenue)+' · Meta '+money(goal)}
  }
  if (intent.tool==='profit') {
    if (items.some(i=>i.unit_cost==null || i.quantity==null)) return {message:'Faltam custos ou quantidades para estimar o lucro.'}
    const cost=items.reduce((n,i)=>n+Number(i.unit_cost||0)*Number(i.quantity||1),0)
    const spent=rows.expenses.filter(e=>inPeriod(e.paid_at || e.due_date || e.created_at)).reduce((n,e)=>n+numeric(e.amount),0)
    if (!Number.isFinite(cost)) throw Error('missing')
    return {message:'Lucro estimado'+suffix,value:money(revenue-cost-spent),warning:'Faturamento − custos dos itens − despesas, conforme o painel.'}
  }
  return {message:'Faturamento'+suffix,value:money(revenue),warning:sales.length===1?'1 venda não cancelada.':sales.length+' vendas não canceladas.'}
}
