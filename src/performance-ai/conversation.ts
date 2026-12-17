import { normalize } from './engine.ts'

export const metrics={revenue:'Faturamento',profit:'Lucro estimado',ranking:'Produtos mais vendidos',summary:'Resumo gerencial'}
export const periods={today:'hoje',month:'neste mês',year:'neste ano',all:'todo o período'}
export type Context={metric?:keyof typeof metrics; period?:keyof typeof periods; products?:string}

export function rewrite(text:string,context:Context={}) {
  const q=normalize(text)
  if(context.metric){
    const when=/^e (?:no |neste |nesse )?(hoje|mes|ano|todo o periodo)$/.exec(q)?.[1]
    if(when) return metrics[context.metric]+' '+when
    const next=/^e (?:o |os )?(lucro|faturamento|mais vendidos|resumo gerencial)$/.exec(q)?.[1]
    if(next) return next+' '+(context.period?periods[context.period]:'')
  }
  if(context.products && /^e (?:por )?at[ée] (?:r\$\s*)?\d+(?:\.\d{3})*(?:,\d{1,2})?\??$/i.test(text))
    return context.products+' '+text.replace(/^e (?:por )?/i,'')
  return text.replace(/^(?:pode me (?:mostrar|dizer)|gostaria de saber|por favor[,]? me diga)\s+/i,'')
    .replace(/^(?:como (?:anda|está) (?:o |nosso )?|qual (?:é |foi )?a nossa )receita(?= |\?|$)/i,'Faturamento')
    .replace(/^(?:o que (?:preciso|devo) (?:recomprar|comprar|repor)|quais itens estão acabando)\??$/i,'Produtos para reposição')
}

export const generativeEnabled=typeof window!=='undefined' && window.location.origin==='http://127.0.0.1:8787' && import.meta.env.VITE_AI_VALIDATION==='local'

export function plannedQuestion(tool:unknown,text:string,context?:Context){
  if(typeof tool!=='string'||tool==='summary'||!Object.hasOwn(plans,tool)) return
  const query=plans[tool as keyof typeof plans]
  const q=normalize(text)
  const explicit=Array.from(q.matchAll(/\b(hoje|mes|ano|todo o periodo)\b/g))
  if(explicit.length>1) return
  if(tool==='empty'||tool==='restock') return explicit.length?undefined:query
  const period=explicit[0]?.[0] ?? (context?.period && q.startsWith('e ')?periods[context.period]:'')
  return (query+' '+period).trim()
}
export const plans={...metrics,restock:'Produtos para reposição',empty:'Produtos sem estoque'}
