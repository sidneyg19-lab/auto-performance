import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { ArrowUp, ArrowUpRight, AudioLines, ChevronDown, Expand, Gauge, LoaderCircle, Minimize2, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { generativeEnabled } from './conversation'
import { money, normalize, sections, type Answer } from './engine'
import { answer, verify, type Scope } from './read'
import './assistant.css'

type Recognition = {
  lang:string; start():void; abort():void
  onresult:(event:{results:{transcript:string}[][]})=>void
  onend:()=>void; onerror:()=>void
}
type Speech = new()=>Recognition
const browser=window as Window & { SpeechRecognition?:Speech; webkitSpeechRecognition?:Speech }
const Voice=browser.SpeechRecognition ?? browser.webkitSpeechRecognition

const prompts:Record<string,string[]> = {
  dashboard:['Resumo gerencial neste mês', 'Quanto falta para atingir a meta mensal?', 'Qual foi o lucro estimado do período?'],
  products:['Quais produtos precisam de reposição?', 'Quais produtos estão sem estoque?', 'Produtos disponíveis até R$ 800'],
  inventory:['Estoque por local','Movimentações de estoque','Produtos sem estoque'],
  sales:['Produtos mais vendidos','Quanto vendemos neste mês?', 'Vendas'],
  quotes:['Quais orçamentos aguardam aprovação?', 'Orçamentos'],
  work_orders:['Ordens de serviço pendentes','Garantias'],
  receivables:['Quais clientes possuem pagamentos em aberto?', 'Contas a receber'],
  expenses:['Despesas','Contas a receber'],
  cash_entries:['Movimentação de caixa','Despesas'],
  goals:['Metas','Quanto falta para atingir a meta mensal?'],
}
type Entry={question:string; result:Answer}
type Props={
  scope:Scope; page:string; options:readonly {key:string;label:string}[]
  navigate:(key:string,id?:string)=>void; ref:Ref<{open:(question?:string)=>void}>
}
const accessError='Não consegui validar seu acesso. Atualize a página ou entre novamente.'
const limit=240

export default function Assistant({scope,page,options,navigate,ref}:Props) {
  const dialog=useRef<HTMLDialogElement>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  const log=useRef<HTMLDivElement>(null)
  const task=useRef<AbortController|null>(null)
  const mic=useRef<Recognition|null>(null)
  const times=useRef<number[]>([])
  const [history,setHistory]=useState<Entry[]>([])
  const [busy,setBusy]=useState(false)
  const [wide,setWide]=useState(false)
  const [listening,setListening]=useState(false)
  const [draft,setDraft]=useState('')
  const [notice,setNotice]=useState('')
  const [visible,setVisible]=useState(false)
  const current=options.find(o=>o.key===page)?.label
  const admin=scope.allowed.includes('dashboard')
  const suggestions=(prompts[page] ?? []).filter(prompt=>{
    if (/vendemos|mais vendidos|meta mensal/.test(prompt)) return admin
    if (prompt.startsWith('Quais clientes')) return scope.allowed.includes('customers') && scope.allowed.includes('sales')
    return true
  })
  if (!suggestions.length && current && Object.values(sections).includes(current)) suggestions.push(current)
  for (const item of options) {
    if (suggestions.length>=3) break
    if (item.key!==page) suggestions.push('Abrir '+item.label)
  }

  const last=history.at(-1)?.result
  if(last?.context?.metric && admin) {
    const next=last.context.metric==='profit'?'E o faturamento?':'E o lucro?'
    suggestions.splice(0,suggestions.length,next,last.context.period==='today'?'E neste mês?':'E hoje?','E os mais vendidos?')
  } else if(last?.comparison) {
    suggestions.splice(0,suggestions.length,'Estoque por local','Produtos para reposição')
  } else if(last?.context?.products) {
    suggestions.splice(0,suggestions.length,'E até R$ 500?', 'Produtos sem estoque','Produtos para reposição')
  }

  function stop() {
    task.current?.abort()
    task.current=null
    mic.current?.abort()
    mic.current=null
    setListening(false)
    setBusy(false)
  }
  function close() {
    stop()
    setVisible(false)
    dialog.current?.close()
  }
  function clear() {
    stop()
    setHistory([])
    setDraft('')
    setNotice('')
  }
  useEffect(()=>{
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
      if (event==='SIGNED_OUT' || session?.user.id!==scope.user) {
        dialog.current?.close()
        task.current?.abort()
        mic.current?.abort()
        setHistory([])
        setDraft('')
        setVisible(false)
      }
    })
    return ()=>{subscription.unsubscribe();task.current?.abort();mic.current?.abort()}
  },[scope.user])
  useEffect(()=>{
    if (!visible || !log.current) return
    const last=log.current.lastElementChild
    if (last instanceof HTMLElement) log.current.scrollTop=last.offsetTop-12
  },[history,busy,visible])

  function visit(key:string,id?:string) {
    if (!scope.allowed.includes(key)) return
    close()
    navigate(key,id)
  }

  async function run(raw:string,link?:{key:string;id:string}) {
    const text=raw.trim()
    if (task.current || text.length>limit) return
    const now=Date.now()
    times.current=times.current.filter(time=>now-time<60000)
    if (times.current.length>=20) {
      setNotice('Limite de 20 solicitações por minuto. Aguarde alguns segundos.')
      return
    }
    times.current.push(now)
    const controller=new AbortController()
    const {signal}=controller
    task.current=controller
    setNotice('')
    setBusy(true)
    const timer=window.setTimeout(()=>{
      if (task.current===controller) {
        stop()
        setNotice('A consulta demorou demais. Tente novamente.')
      }
    },15000)
    try {
      const command=normalize(text).match(/^(?:abra|abrir|acesse|ir para) (?:o |a )?(?:cadastro de )?(.+)$/)
      if (!text || command || link) {
        await verify(scope)
        if (signal.aborted) return
        setVisible(true)
        if (link) {visit(link.key,link.id);return}
        if (command) {
          const item=options.find(o=>normalize(o.label)===command[1])
          if (item) {setDraft('');visit(item.key);return}
          setNotice('Módulo não encontrado ou sem acesso.')
        }
        return
      }
      const result=await answer(text,scope,signal,last?.context)
      if (signal.aborted) return
      setVisible(true)
      setHistory(old=>[...old.slice(-11),{question:text,result}])
      setDraft('')
    } catch (error) {
      if (signal.aborted) return
      const denied=error instanceof Error && ['access','membership','session','scope'].includes(error.message)
      if (denied) {setHistory([]);setVisible(false)}
      setNotice(denied?accessError:'Dados incompletos ou indisponíveis. Consulte o módulo ou tente novamente.')
    } finally {
      clearTimeout(timer)
      if (task.current===controller) {
        task.current=null
        setBusy(false)
        input.current?.focus()
      }
    }
  }

  function open(question='') {
    dialog.current?.showModal()
    input.current?.focus()
    setNotice('')
    if (question) setDraft(question)
    if (question || history.length) void run(question)
    else setVisible(true)
  }
  useImperativeHandle(ref,()=>({open}))

  function dictate() {
    if (mic.current) {stop();return}
    if (!Voice || !confirm('O navegador pode enviar o áudio ao serviço de voz dele. Evite dados pessoais. Deseja ditar a pergunta?')) return
    try {
      const recognition=new Voice()
      mic.current=recognition
      recognition.lang='pt-BR'
      recognition.onresult=event=>{
        if (mic.current===recognition) setDraft(event.results[0][0].transcript.slice(0,limit))
      }
      recognition.onend=()=>{if (mic.current===recognition) {mic.current=null;setListening(false)}}
      recognition.onerror=()=>{if (mic.current===recognition) setNotice('Voz indisponível. Digite sua pergunta.')}
      recognition.start()
      setListening(true)
    } catch {stop();setNotice('Não foi possível iniciar o microfone.')}
  }

  return <>
    <button className="ai-launch" aria-label="Abrir Performance AI" title="Performance AI" onClick={()=>open()}>
      <Sparkles size={17}/><span>Performance AI</span>
    </button>
    <dialog ref={dialog} className="ai-panel" aria-label="Performance AI" data-wide={wide}
      onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current) close()}}>
      <div className="ai-shell">
        <header>
          <span className="ai-mark"><Sparkles size={21}/></span>
          <div><strong>Performance AI</strong><small>Powered by SYGOI</small></div>
          <button onClick={clear} aria-label="Limpar conversa" title="Limpar conversa"><Trash2 size={17}/></button>
          <button className="ai-size" onClick={()=>setWide(!wide)} aria-label={wide?'Recolher painel':'Expandir painel'}>{wide?<Minimize2 size={17}/>:<Expand size={17}/>}</button>
          <button onClick={close} aria-label="Fechar assistente"><X size={20}/></button>
        </header>
        <div className="ai-context"><ShieldCheck size={15}/>Somente leitura <span>{current}</span></div>
        <div className="ai-log" ref={log} role="log" aria-label="Conversa">
          {visible && !history.length && <div className="ai-intro">
            <Gauge size={32}/><h2>O que vamos consultar?</h2>
            <p>Busque por nome, código ou placa. Pergunte pelos indicadores disponíveis ou diga qual módulo abrir.</p>
          </div>}
          {visible && history.map(({question,result},i)=><article key={i+'-'+question}>
            <div className="ai-question">{question}</div>
            <div className="ai-reply"><Sparkles size={16}/><strong>{result.message}</strong></div>
            <small className="ai-source">{result.generated?'Interpretação generativa · Dados nativos':'Nativo'}
              {result.generated?.remaining!==undefined && ' · Limite local restante na consulta de '+result.generated.remaining+' chamadas'}
            </small>
            {result.cards && <div className="ai-cards">{result.cards.map(card=><div key={card.label}>
              <small>{card.label}</small><b>{card.value}</b><small>{card.note}</small>
            </div>)}</div>}
            {result.comparison && <section className="ai-compare">
              <h3>Comparativo</h3>
              <table aria-label="Comparação de produtos">
                <thead><tr><th>Produto</th><th>Preço</th><th>Saldo</th></tr></thead>
                <tbody>{result.comparison.map(hit=><tr key={hit.id}>
                  <th scope="row"><button disabled={busy} onClick={()=>void run('',{key:'products',id:hit.id})}><span>{hit.title} <ArrowUpRight size={13}/></span><small>{hit.info}</small></button></th>
                  <td>{hit.price===undefined?'—':money(hit.price)}</td><td>{hit.units} un.</td>
                </tr>)}</tbody>
              </table>
            </section>}
            {result.value && <div className="ai-value">{result.value}</div>}
            {result.warning && <p>{result.warning}</p>}
            {result.groups?.map(({section,count,hits})=><section key={section}>
              <h3>{sections[section]} <span>{hits.length<count?`${hits.length} de ${count}`:count}</span></h3>
              <table aria-label={sections[section]}><tbody>{hits.map(hit=><tr key={hit.id}>
                <td><details><summary>{hit.title}<ChevronDown size={14}/></summary>
                  <small>{hit.detail}</small><small>Referência {hit.id}</small></details></td>
                <td>{hit.info}
                  {hit.units!==undefined && hits.length>1 && hits.every(h=>h.units!==undefined) &&
                    <meter aria-label={'Unidades de '+hit.title} min={Math.min(0,...hits.map(h=>h.units!))} max={Math.max(1,...hits.map(h=>h.units!))} value={hit.units}/>}
                </td>
                <td>{section!=='warranties' && <button aria-label={'Abrir '+hit.title} title="Abrir registro" disabled={busy} onClick={()=>void run('',{key:section,id:hit.id})}><ArrowUpRight size={17}/></button>}</td>
              </tr>)}</tbody></table>
            </section>)}
          </article>)}
          {busy && <div className="ai-busy" role="status"><LoaderCircle size={17}/>Verificando acesso e consultando dados…</div>}
        </div>
        <footer>
          {notice && <p role="status">{notice}</p>}
          <div className="ai-prompts">{suggestions.map(item=><button disabled={busy||listening} key={item} onClick={()=>void run(item)}>{item}</button>)}</div>
          <form onSubmit={e=>{e.preventDefault();if(draft.trim() && !listening) void run(draft)}}>
            <textarea ref={input} rows={2} maxLength={limit} readOnly={busy} value={draft} placeholder={listening?'Ouvindo…':'Pergunte ou localize um registro…'}
              aria-label="Pergunta" onChange={e=>setDraft(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter' && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}/>
            <div><small>{draft.length}/{limit} · {generativeEnabled?'IA em validação local':'IA generativa desligada'}</small>
              {Voice && <button type="button" disabled={busy} aria-label={listening?'Parar ditado':'Ditar pergunta'} aria-pressed={listening} onClick={dictate}><AudioLines size={18}/></button>}
              <button type="submit" disabled={busy||!draft.trim()||listening} aria-label="Enviar pergunta"><ArrowUp size={18}/></button>
            </div>
          </form>
        </footer>
      </div>
    </dialog>
  </>
}
