import { useEffect, useMemo, useRef, useState } from 'react'

import { PanelLeft, Activity, ArrowDownRight, ArrowUpRight, BadgeCheck, BarChart3, Boxes, CalendarDays, BellRing, Volume2, VolumeX, Sun, Moon, CarFront, ChevronDown, CircleDollarSign, ClipboardList, Download, FileDown, MessageCircle, ShieldCheck, Eye, XCircle, Pencil, CreditCard, PackageCheck, ArrowRightCircle, Printer, Flame, Gauge, LayoutDashboard, Menu, Package, Plus, Search, Settings2, ShoppingCart, Target, Trash2, Truck, Users, Wallet, Wrench, X } from 'lucide-react'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import './App.css'
import Assistant from './performance-ai/Assistant'

import { supabase } from './lib/supabase'
import UserAccountMenu from './components/UserAccountMenu'
import WarrantyDialog from './components/WarrantyDialog'
import HRManager from './components/HRManager'
import InventoryPanel from './components/InventoryPanel'
import ReceivablesPanel from './components/ReceivablesPanel'



type RecordItem = { id: string; [key: string]: string | number }

type Collection = Record<string, RecordItem[]>

const initial: Collection = { customers: [], vehicles: [], suppliers: [], products: [], services: [], quotes: [], work_orders: [], sales: [], expenses: [], cash_entries: [], goals: [] }

const modules = [

  { key: 'dashboard', label: 'Visão geral', icon: LayoutDashboard, group: 'PAINEL' },

  { key: 'customers', label: 'Clientes', icon: Users, group: 'GESTÃO' },

  { key: 'vehicles', label: 'Veículos', icon: CarFront, group: 'GESTÃO' },

  { key: 'products', label: 'Produtos', icon: Boxes, group: 'GESTÃO' },

  { key: 'inventory', label: 'Controle de estoque', icon: Package, group: 'GESTÃO' },

  { key: 'services', label: 'Serviços', icon: Wrench, group: 'GESTÃO' },

  { key: 'suppliers', label: 'Fornecedores', icon: Truck, group: 'GESTÃO' },

  { key: 'quotes', label: 'Orçamentos', icon: ClipboardList, group: 'OPERAÇÃO' },

  { key: 'work_orders', label: 'Ordens de serviço', icon: CalendarDays, group: 'OPERAÇÃO' },

  { key: 'sales', label: 'Vendas', icon: ShoppingCart, group: 'OPERAÇÃO' },

  { key: 'receivables', label: 'Contas a receber', icon: CircleDollarSign, group: 'FINANCEIRO' },

  { key: 'expenses', label: 'Despesas', icon: ArrowDownRight, group: 'FINANCEIRO' },

  { key: 'cash_entries', label: 'Movimentação de caixa', icon: Wallet, group: 'FINANCEIRO' },

  { key: 'goals', label: 'Metas', icon: Target, group: 'INTELIGÊNCIA' },

  { key: 'hr', label: 'Funcionários e usuários', icon: Users, group: 'RH' },

  { key: 'settings', label: 'Configurações', icon: Settings2, group: 'SISTEMA' },

] as const

const config: Record<string, { title: string; subtitle: string; fields: { key: string; label: string; type?: string; required?: boolean }[] }> = {

  customers: { title: 'Clientes', subtitle: 'Carteira de clientes e relacionamento', fields: [{ key: 'name', label: 'Nome completo', required: true }, { key: 'phone', label: 'Telefone' }, { key: 'email', label: 'E-mail', type: 'email' }, { key: 'document', label: 'CPF / CNPJ' }] },

  vehicles: { title: 'Veículos', subtitle: 'Histórico e identificação dos veículos', fields: [{ key: 'plate', label: 'Placa', required: true }, { key: 'brand', label: 'Marca' }, { key: 'model', label: 'Modelo', required: true }, { key: 'model_year', label: 'Ano do modelo', type: 'number' }, { key: 'color', label: 'Cor' }, { key: 'customer_id', label: 'Cliente / proprietário' }, { key: 'notes', label: 'Observações' }] },

  products: { title: 'Produtos', subtitle: 'Catálogo, preço, custo e quantidade disponível', fields: [{ key: 'name', label: 'Produto', required: true }, { key: 'sku', label: 'Código / SKU' }, { key: 'category', label: 'Categoria' }, { key: 'price', label: 'Preço de venda (R$)', type: 'number' }, { key: 'cost', label: 'Custo (R$)', type: 'number' }, { key: 'quantity', label: 'Quantidade', type: 'number' }, { key: 'minimum', label: 'Estoque mínimo', type: 'number' }] },

  services: { title: 'Serviços', subtitle: 'Instalações, mão de obra e catálogo de serviços', fields: [{ key: 'name', label: 'Serviço', required: true }, { key: 'category', label: 'Categoria' }, { key: 'price', label: 'Valor (R$)', type: 'number' }, { key: 'duration', label: 'Duração estimada (min)', type: 'number' }] },

  suppliers: { title: 'Fornecedores', subtitle: 'Parceiros e fornecedores cadastrados', fields: [{ key: 'name', label: 'Razão social / nome', required: true }, { key: 'phone', label: 'Telefone' }, { key: 'document', label: 'CNPJ' }, { key: 'email', label: 'E-mail', type: 'email' }] },

  quotes: { title: 'Orçamentos', subtitle: 'Propostas com vários itens, aprovação, PDF e WhatsApp', fields: [{ key: 'customer_id', label: 'Cliente', required: true }, { key: 'vehicle_id', label: 'Veículo' }, { key: 'item_type', label: 'Tipo de item' }, { key: 'item_id', label: 'Produto / Serviço' }, { key: 'quantity', label: 'Quantidade', type: 'number' }, { key: 'unit_price', label: 'Preço unitário (R$)', type: 'number' }, { key: 'discount', label: 'Desconto (R$)', type: 'number' }, { key: 'status', label: 'Situação' }, { key: 'notes', label: 'Observações' }] },

  work_orders: { title: 'Ordens de serviço', subtitle: 'Execução vinculada a cliente, veículo e orçamento aprovado', fields: [{ key: 'customer_id', label: 'Cliente', required: true }, { key: 'vehicle_id', label: 'Veículo' }, { key: 'quote_id', label: 'Orçamento aprovado' }, { key: 'technician', label: 'Técnico responsável' }, { key: 'status', label: 'Situação' }, { key: 'notes', label: 'Serviço solicitado / observações' }] },

  sales: { title: 'Vendas', subtitle: 'Lançamentos de vendas e receitas', fields: [{ key: 'description', label: 'Descrição da venda', required: true }, { key: 'customer_id', label: 'Cliente' }, { key: 'vehicle_id', label: 'Veículo' }, { key: 'amount', label: 'Valor recebido (R$)', type: 'number', required: true }, { key: 'cost', label: 'Custo da venda (R$)', type: 'number' }, { key: 'method', label: 'Forma de pagamento', required: true }, { key: 'installments', label: 'Parcelas', type: 'number' }, { key: 'date', label: 'Data', type: 'date', required: true }] },

  expenses: { title: 'Despesas', subtitle: 'Custos operacionais e saídas financeiras', fields: [{ key: 'description', label: 'Descrição', required: true }, { key: 'category', label: 'Categoria' }, { key: 'amount', label: 'Valor (R$)', type: 'number', required: true }, { key: 'date', label: 'Data', type: 'date', required: true }] },

  cash_entries: { title: 'Movimentação de caixa', subtitle: 'Entradas e saídas avulsas do caixa', fields: [{ key: 'description', label: 'Descrição', required: true }, { key: 'kind', label: 'Tipo (Entrada / Saída)', required: true }, { key: 'amount', label: 'Valor (R$)', type: 'number', required: true }, { key: 'date', label: 'Data', type: 'date', required: true }] },

  goals: { title: 'Metas', subtitle: 'Acompanhamento de objetivos da loja', fields: [{ key: 'name', label: 'Nome da meta', required: true }, { key: 'amount', label: 'Meta em R$', type: 'number', required: true }, { key: 'month', label: 'Mês de referência (AAAA-MM)', required: true }] },

}

const currency = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0)

const number = (v: string | number | undefined) => Number(v || 0)
const statusLabel = (value: string) => ({ draft:'Rascunho', sent:'Enviado', approved:'Aprovado', rejected:'Rejeitado', expired:'Expirado', converted:'Convertido', waiting:'Aguardando', in_progress:'Em andamento', finished:'Concluída', delivered:'Entregue', completed:'Concluída', cancelled:'Cancelada', pending:'Pendente', paid:'Pago' } as Record<string,string>)[value] || value
const cashTypeLabel = (kind: string) => kind === 'income' ? 'Entrada' : kind === 'expense' ? 'Saída' : kind
const isAutomaticCash = (row: RecordItem) => (Boolean(row.source_type) || Boolean(row.source_id) || (Boolean(row.category) && String(row.category) !== 'avulso') || /^Recebimento de venda/i.test(String(row.description || '')))

const today = () => new Date().toLocaleDateString('en-CA')

const uid = () => crypto.randomUUID()

function readStore(): Collection { return { ...initial } } // Dados de teste locais não são importados para o piloto.

function App() {

  const [data, setData] = useState<Collection>(readStore)

  const assistant=useRef<{open:(question?:string)=>void}>(null)
  const [sessionUser,setSessionUser]=useState('')
  const [selectedInvoice,setSelectedInvoice]=useState<string>()
  const [orgId, setOrgId] = useState<string | null>(null)
  const [cardRates, setCardRates] = useState<Record<number, number>>({})
  const [rateSaving, setRateSaving] = useState(false)
  const [role, setRole] = useState('')
  const [permissions, setPermissions] = useState<Record<string, {can_view:boolean;can_create:boolean;can_edit:boolean;can_delete:boolean}>>({})
  const [accessReady, setAccessReady] = useState(false)
  const isAdmin = role === 'owner' || role === 'admin'
  const moduleForPage = (p: string) => p === 'inventory' ? 'products' : p === 'expenses' || p === 'cash_entries' || p === 'receivables' ? 'financial' : p
  const can = (p: string, action: 'view'|'create'|'edit'|'delete' = 'view') => {
    if (!accessReady || !orgId) return false
    if (p === 'dashboard' || p === 'settings' || p === 'hr') return isAdmin
    if (isAdmin) return true
    return Boolean(permissions[moduleForPage(p)]?.[`can_${action}`])
  }


  useEffect(()=>{if(orgId)void refreshReceivableAlerts(orgId)},[orgId])

  const [saleDetails, setSaleDetails] = useState<RecordItem | null>(null)
  const [installmentDetails, setInstallmentDetails] = useState<Record<string, {installments:number;rate_percent:number;base_amount:number;fee_amount:number;total_amount:number;card_brand?:string|null;payment_method?:string|null}>>({})
  const [trackedSales, setTrackedSales] = useState<string[]>([])
  const [saleItemRows, setSaleItemRows] = useState<{sale_id:string;item_type:string;product_id:string|null;service_id:string|null;quantity:number;unit_price:number;unit_cost:number}[]>([])
  const [stockLocations, setStockLocations] = useState<{id:string;name:string}[]>([])
  const [stockBalances, setStockBalances] = useState<{location_id:string;product_id:string;quantity:number}[]>([])
  const [stockError, setStockError] = useState('')
  const [quoteItems, setQuoteItems] = useState<{type:'product'|'service';id:string;quantity:number;price:number}[]>([])
  const [paySale, setPaySale] = useState<RecordItem | null>(null)
  const [payMethod, setPayMethod] = useState('pix')
  const [osInvoiceMode,setOsInvoiceMode]=useState(false)
  const [osDueDate,setOsDueDate]=useState('')
  const [osInvoiceNumber,setOsInvoiceNumber]=useState('')
  const [payBrand, setPayBrand] = useState('')
  const [payInstallments, setPayInstallments] = useState('1')
  const [payLocations, setPayLocations] = useState<Record<string,string>>({})
  const [saleItems, setSaleItems] = useState<{type:'product'|'service';id:string;quantity:number;price:number;location_id?:string}[]>([])
  const [pickType, setPickType] = useState<'product'|'service'>('product')
  const [pickId, setPickId] = useState('')
  const [pickLocation, setPickLocation] = useState('')
  const [pickQty, setPickQty] = useState('1')
  const [customerLoading, setCustomerLoading] = useState(true)

  const [customerError, setCustomerError] = useState('')

  const [vehicleLoading, setVehicleLoading] = useState(true)

  const [vehicleError, setVehicleError] = useState('')

  const [saving, setSaving] = useState(false)
  const [quickSaving, setQuickSaving] = useState(false)
  const [quickCustomer, setQuickCustomer] = useState(false)
  const [quickVehicle, setQuickVehicle] = useState(false)
  const [catalogErrors, setCatalogErrors] = useState<Record<string, string>>({})
  const [loadingMetrics, setLoadingMetrics] = useState(true)
  const [financeErrors, setFinanceErrors] = useState<Record<string,string>>({})
  const [operationLoading, setOperationLoading] = useState(true)
  const [operationErrors, setOperationErrors] = useState<Record<string, string>>({})

  const [page, setPage] = useState('dashboard')
  const [receivableAlerts,setReceivableAlerts]=useState<{overdue:number;soon:number;total:number}>({overdue:0,soon:0,total:0})
  const [receivableAlertError,setReceivableAlertError]=useState(false)
  const [receivableSoundEnabled,setReceivableSoundEnabled]=useState(false)
  const [receivableBellOpen,setReceivableBellOpen]=useState(false)
  function playReceivableSound(){
    if(!receivableSoundEnabled || !receivableAlerts.overdue && !receivableAlerts.soon)return
    try {
      const AudioContextCtor=window.AudioContext
      if(!AudioContextCtor)return
      const context=new AudioContextCtor()
      const start=context.currentTime
      for(const [index,frequency] of (receivableAlerts.overdue?[740,554,440]:[660,880]).entries()){
        const oscillator=context.createOscillator(),gain=context.createGain()
        oscillator.type='sine';oscillator.frequency.value=frequency
        gain.gain.setValueAtTime(0.0001,start+index*.18)
        gain.gain.exponentialRampToValueAtTime(.09,start+index*.18+.025)
        gain.gain.exponentialRampToValueAtTime(.0001,start+index*.18+.16)
        oscillator.connect(gain);gain.connect(context.destination)
        oscillator.start(start+index*.18);oscillator.stop(start+index*.18+.17)
      }
      // Close only after the last note finishes.
      window.setTimeout(()=>{void context.close().catch(()=>{})},900)
    }catch { /* Audio is optional; visual alerts continue working. */ }
  }

  const [search, setSearch] = useState('')
  const [pageSize, setPageSize] = useState(20)
  const [listPage, setListPage] = useState(1)

  // Tema individual por navegador, sem alterar dados ou permissões do Supabase.
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    localStorage.getItem('auto-performance-theme') === 'light' ? 'light' : 'dark'
  )
  useEffect(() => {
    document.documentElement.dataset.apTheme = theme
    localStorage.setItem('auto-performance-theme', theme)
  }, [theme])

  const [compact, setCompact] = useState(false)
  const section = modules.find(m => m.key === page)?.group
  const [sidebar, setSidebar] = useState(false)

  const [modal, setModal] = useState(false)
  useEffect(() => {
    if (!modal) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [modal])

  const [editing, setEditing] = useState<string | null>(null)

  const [form, setForm] = useState<Record<string, string>>({})

  const [period, setPeriod] = useState('month')

  const [shopName, setShopName] = useState(() => localStorage.getItem('auto-performance-shop') || 'Aldeir Som Automotivo')

  useEffect(() => {

    let active = true

    async function loadCustomers() {

      setCustomerLoading(true)

      setCustomerError('')

      const { data: auth, error: authError } = await supabase.auth.getUser()

      if (!active) return

      if (authError || !auth.user) {

        setCustomerError('Sessão inválida. Entre novamente na sua conta.')

        setVehicleError('Sessão inválida. Entre novamente na sua conta.')

        setVehicleLoading(false)

        setCustomerLoading(false)
        setOperationLoading(false)

        return

      }

      const { data: membership, error: memberError } = await supabase

        .from('organization_members')

        .select('organization_id,role,active')

        .eq('user_id', auth.user.id)
        .eq('active', true)

        .limit(1)

        .maybeSingle()

      if (!active) return

      if (memberError || !membership?.organization_id) {

        setCustomerError('Não foi possível identificar sua empresa: ' + (memberError?.message || 'vínculo não encontrado'))

        setVehicleError('Não foi possível identificar sua empresa.')

        setVehicleLoading(false)

        setCustomerLoading(false)
        setOperationLoading(false)

        return

      }

      setSessionUser(auth.user.id)
      setOrgId(membership.organization_id)
      const [ratesResult, installmentResult] = await Promise.all([
        supabase.from('ap_card_rates').select('installments,rate_percent').eq('organization_id',membership.organization_id),
        supabase.from('ap_sale_installments').select('sale_id,installments,rate_percent,base_amount,fee_amount,total_amount,card_brand,payment_method').eq('organization_id',membership.organization_id)
      ])
      if (!active) return
      if (ratesResult.error || installmentResult.error) {
        setFinanceErrors(old=>({...old,sales:'Configuracao de cartao indisponivel: '+(ratesResult.error?.message || installmentResult.error?.message)}))
      } else {
        setCardRates(Object.fromEntries((ratesResult.data||[]).map(r=>[r.installments,Number(r.rate_percent)])))
        setInstallmentDetails(Object.fromEntries((installmentResult.data||[]).map(r=>[r.sale_id,{installments:Number(r.installments),rate_percent:Number(r.rate_percent),base_amount:Number(r.base_amount),fee_amount:Number(r.fee_amount),total_amount:Number(r.total_amount),card_brand:r.card_brand,payment_method:r.payment_method}])))
      }
      setRole(membership.role || '')
      const admin = membership.role === 'owner' || membership.role === 'admin'
      if (!admin) {
        const {data: permissionRows, error: permissionError} = await supabase
          .from('user_permissions')
          .select('module,can_view,can_create,can_edit,can_delete')
          .eq('organization_id', membership.organization_id)
          .eq('user_id', auth.user.id)
        if (!active) return
        if (permissionError) {
          setCustomerError('Falha ao carregar permissões: ' + permissionError.message)
          setAccessReady(false)
          return
        }
        setPermissions(Object.fromEntries((permissionRows || []).map(r => [r.module, r])))
        const first = modules.find(m => m.key !== 'dashboard' && m.key !== 'settings' && m.key !== 'hr' && (permissionRows || []).some(r => r.module === (m.key === 'expenses' || m.key === 'cash_entries' || m.key === 'receivables' ? 'financial' : m.key) && r.can_view))
        setPage(first?.key || 'no_access')
      } else setPage('dashboard')
      setAccessReady(true)
      // Financeiro compartilhado. Erros são mostrados e não geram fallback silencioso para localStorage.
      const financialTables = ['sales', 'sale_items', 'payments', 'expenses', 'cash_entries', 'goals'] as const
      const financeResults = await Promise.all(financialTables.map(table => supabase.from(table).select('*').eq('organization_id', membership.organization_id)))
      if (!active) return
      for (let i = 0; i < financeResults.length; i++) {
        const result = financeResults[i]
        if (result.error) setFinanceErrors(old => ({ ...old, [financialTables[i]]: result.error!.message }))
      }
      setLoadingMetrics(false)
      const [salesR, itemsR, paymentsR, expensesR, cashR, goalsR] = financeResults
      if (!itemsR.error) setSaleItemRows(itemsR.data || [])
      const trackedR=await supabase.from('ap_item_sales').select('sale_id').eq('organization_id',membership.organization_id)
      if(!trackedR.error && active)setTrackedSales((trackedR.data||[]).map(x=>x.sale_id))
      if (!salesR.error && !itemsR.error && !paymentsR.error) {
        const mapped = (salesR.data || []).map(s => {
          const items = (itemsR.data || []).filter(i => i.sale_id === s.id)
          const item = items[0]
          const payment = (paymentsR.data || []).find(p => p.sale_id === s.id)
          return { id: s.id, work_order_id:s.work_order_id||'', status:s.status||'completed', description: (items.length>1 ? `${items.length} itens · ${item?.description || 'Venda'}` : item?.description || 'Venda') + (Number((installmentResult.data||[]).find(x=>x.sale_id===s.id)?.installments||1)>1 ? ` · ${(installmentResult.data||[]).find(x=>x.sale_id===s.id)?.installments}x no crédito` : ''), customer_id: s.customer_id || '', vehicle_id: s.vehicle_id || '', amount: Number(s.total ?? payment?.amount ?? 0), cost: items.reduce((sum,i)=>sum+Number(i.unit_cost||0)*Number(i.quantity||1),0), method: payment?.method || '', date: String(payment?.paid_at || s.created_at || '').slice(0, 10), installments: Number((installmentResult.data||[]).find(x=>x.sale_id===s.id)?.installments||1), created_at: s.created_at || '' } as RecordItem
        })
        setData(old => ({ ...old, sales: mapped }))
      }
      if (!expensesR.error) setData(old => ({ ...old, expenses: (expensesR.data || []).map(e => ({ id:e.id, description:e.description || '', category:e.category || '', status:e.status || 'pending', paid_at:e.paid_at || '', amount:Number(e.amount || 0), date:String(e.paid_at || e.due_date || e.created_at || '').slice(0,10), created_at:e.created_at || '' })) }))
      if (!cashR.error) setData(old => ({ ...old, cash_entries: (cashR.data || []).map(c => ({ id:c.id, description:c.description || '', kind:c.entry_type || '', category:c.category || '', source_type:c.source_type || '', source_id:c.source_id || '', amount:Number(c.amount || 0), date:String(c.occurred_at || '').slice(0,10), created_at:c.occurred_at || '' })) }))
      if (!goalsR.error) setData(old => ({ ...old, goals: (goalsR.data || []).map(g => ({ id:g.id, name:'Faturamento', amount:Number(g.revenue_target || 0), month:String(g.period_start || '').slice(0,7), created_at:g.period_start || '' })) }))
      const [locationsR,balancesR] = await Promise.all([
        supabase.from('ap_stock_locations').select('id,name').eq('organization_id',membership.organization_id),
        supabase.from('ap_stock_balances').select('location_id,product_id,quantity').eq('organization_id',membership.organization_id)
      ])
      if (!active) return
      if (locationsR.error || balancesR.error) setStockError(locationsR.error?.message || balancesR.error?.message || 'Estoque indisponível')
      else { setStockError(''); setStockLocations(locationsR.data || []); setStockBalances(balancesR.data || []) }
      // Operações da Fase 2: todos os registros são consultados por organização.
      const [quoteResult, itemResult, osResult] = await Promise.all([
        supabase.from('quotes').select('id,customer_id,vehicle_id,status,discount,notes,created_at').eq('organization_id', membership.organization_id).order('created_at', { ascending: false }),
        supabase.from('quote_items').select('id,quote_id,item_type,product_id,service_id,description,quantity,unit_price').eq('organization_id', membership.organization_id),
        supabase.from('work_orders').select('id,customer_id,vehicle_id,quote_id,status,technician,notes,started_at,finished_at,created_at').eq('organization_id', membership.organization_id).order('created_at', { ascending: false }),
      ])
      if (!active) return
      if (quoteResult.error || itemResult.error) setOperationErrors(old => ({ ...old, quotes: quoteResult.error?.message || itemResult.error?.message || 'Erro nos itens' }))
      else setData(old => ({ ...old, quotes: (quoteResult.data || []).map(q => {
        const items = (itemResult.data || []).filter(i => i.quote_id === q.id)
        const item = items[0]
        const amount = items.reduce((total, i) => total + Number(i.quantity || 1) * Number(i.unit_price || 0), 0) - Number(q.discount || 0)
        return { id: q.id, customer_id: q.customer_id || '', vehicle_id: q.vehicle_id || '', status: q.status || 'draft', discount: Number(q.discount || 0), notes: q.notes || '', item_type: item?.item_type || (item?.product_id ? 'product' : item?.service_id ? 'service' : ''), item_id: item?.product_id || item?.service_id || '', quantity: Number(item?.quantity || 1), unit_price: Number(item?.unit_price || 0), amount: Math.max(0, amount), items: JSON.stringify(items.map(i=>({type:i.item_type,id:i.product_id||i.service_id,quantity:Number(i.quantity),price:Number(i.unit_price)}))), item_count: items.length, item_row_id: item?.id || '', created_at: q.created_at || '' } as RecordItem
      }) }))
      if (osResult.error) setOperationErrors(old => ({ ...old, work_orders: osResult.error!.message }))
      else setData(old => ({ ...old, work_orders: (osResult.data || []).map(o => ({ id: o.id, customer_id: o.customer_id || '', vehicle_id: o.vehicle_id || '', quote_id: o.quote_id || '', status: o.status || 'waiting', technician: o.technician || '', notes: o.notes || '', started_at: o.started_at || '', finished_at: o.finished_at || '', created_at: o.created_at || '' })) }))
      setOperationLoading(false)
      // Catálogos compartilhados entre os usuários da organização.
      const catalogTables = ['products', 'services', 'suppliers'] as const
      for (const table of catalogTables) {
        const result = await supabase.from(table).select('*').eq('organization_id', membership.organization_id)
        if (!active) return
        if (result.error) {
          setCatalogErrors(old => ({ ...old, [table]: result.error!.message }))
          continue
        }
        const items: RecordItem[] = (result.data || []).map((r: Record<string, unknown>) => {
          const row: RecordItem = { id: String(r.id) }
          for (const [key, value] of Object.entries(r)) {
            if (typeof value === 'string' || typeof value === 'number') row[key] = value
          }
          if (table === 'products') {
            row.name = String(r.name || r.label || r.title || '').trim()
            row.price = Number(r.sale_price || 0)
            row.cost = Number(r.cost || 0)
            row.quantity = Number(r.stock_qty || 0)
            row.minimum = Number(r.min_stock || 0)
            row.category = ''
          }
          if (table === 'services') row.duration = Number(r.estimated_minutes || 0)
          return row
        })
        setData(old => ({ ...old, [table]: items }))
      }


      const { data: rows, error } = await supabase

        .from('customers')

        .select('id,name,phone,email,document,notes,created_at')

        .eq('organization_id', membership.organization_id)

        .order('created_at', { ascending: false })

      if (!active) return

      if (error) setCustomerError('Erro ao carregar clientes: ' + error.message)

      else setData(old => ({ ...old, customers: (rows || []).map(r => ({

        id: r.id, name: r.name || '', phone: r.phone || '', email: r.email || '',

        document: r.document || '', notes: r.notes || '', created_at: r.created_at || ''

      })) }))

      setCustomerLoading(false)

      const { data: vehicles, error: vehiclesError } = await supabase.from('vehicles')

        .select('id,customer_id,plate,brand,model,model_year,color,notes,created_at')

        .eq('organization_id', membership.organization_id)

        .order('created_at', { ascending: false })

      if (!active) return

      if (vehiclesError) setVehicleError('Erro ao carregar veículos: ' + vehiclesError.message)

      else setData(old => ({ ...old, vehicles: (vehicles || []).map(v => ({

        id: v.id, customer_id: v.customer_id || '', plate: v.plate || '',

        brand: v.brand || '', model: v.model || '', model_year: v.model_year || '',

        color: v.color || '', notes: v.notes || '', created_at: v.created_at || ''

      })) }))

      setVehicleLoading(false)

    }

    void loadCustomers()

    return () => { active = false }

  }, [])

  useEffect(() => { localStorage.setItem('auto-performance-shop', shopName) }, [shopName])

  // Alertas calculados a partir do catálogo sincronizado do Supabase.
  // Saldos reais consolidados de todos os locais; não usar products.stock_qty para KPIs.
  const stockQuantity = (productId: string) => stockBalances
    .filter(b => b.product_id === productId)
    .reduce((sum, b) => sum + Number(b.quantity || 0), 0)
  const stockAlerts = useMemo(() => (data.products || [])
    .filter(p => Number(p.minimum || 0) > 0 && stockBalances.filter(b => b.product_id === p.id).reduce((sum,b) => sum + Number(b.quantity || 0),0) <= Number(p.minimum || 0))
    .sort((a,b) => stockBalances.filter(x => x.product_id === a.id).reduce((sum,x)=>sum+Number(x.quantity||0),0) - stockBalances.filter(x => x.product_id === b.id).reduce((sum,x)=>sum+Number(x.quantity||0),0)), [data.products, stockBalances])
  const [stockAlertDismissed, setStockAlertDismissed] = useState(false)

  const sales = (data.sales || []).filter(s=>s.status!=='cancelled')

  const expenses = data.expenses || []

  const filteredSales = useMemo(() => sales.filter(x => {

    const d = String(x.date || ''); const now = today()

    return period === 'all' || (period === 'today' ? d === now : period === 'month' ? d.startsWith(now.slice(0, 7)) : d.slice(0, 4) === now.slice(0, 4))

  }), [sales, period])

  const filteredExpenses = useMemo(() => expenses.filter(x => {

    const d = String(x.date || ''); const now = today()

    return period === 'all' || (period === 'today' ? d === now : period === 'month' ? d.startsWith(now.slice(0, 7)) : d.slice(0, 4) === now.slice(0, 4))

  }), [expenses, period])

  const revenue = filteredSales.reduce((s, x) => s + number(x.amount), 0)

  const cost = filteredSales.reduce((s, x) => s + number(x.cost), 0)

  const spent = filteredExpenses.reduce((s, x) => s + number(x.amount), 0)

  const profit = revenue - cost - spent

  const filteredCash = (data.cash_entries || []).filter(x => { const d = String(x.date || ''); const now = today(); return period === 'all' || (period === 'today' ? d === now : period === 'month' ? d.startsWith(now.slice(0,7)) : d.slice(0,4) === now.slice(0,4)) })
  const cashIncome = filteredCash.filter(x => x.kind === 'income').reduce((sum,x) => sum + number(x.amount),0)
  const cashExpense = filteredCash.filter(x => x.kind === 'expense').reduce((sum,x) => sum + number(x.amount),0)

  const monthlyGoal = (data.goals || []).filter(x => String(x.month) === today().slice(0, 7)).reduce((s, x) => s + number(x.amount), 0)

  const goalPct = monthlyGoal > 0 ? Math.min(100, revenue / monthlyGoal * 100) : 0

  // Reuse the dashboard date range. Only plot days with sales in the selected period.
  const chartData = useMemo(() => {

    const dates = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d.toLocaleDateString('en-CA') })

    return dates.map(d => ({ date: d, name: d.slice(8), vendas: sales.filter(x => x.date === d).reduce((s, x) => s + number(x.amount), 0), despesas: expenses.filter(x => x.date === d).reduce((s, x) => s + number(x.amount), 0) }))

  }, [sales, expenses])

  const activity = page === 'dashboard' && !Object.keys(financeErrors).length
    ? chartData.flatMap(({date}) => {
        const rows = filteredSales.filter(row => row.date === date)
        if (!rows.length) return []
        const total = rows.reduce((sum,row) => sum + number(row.amount), 0)
        const costs = rows.reduce((sum,row) => sum + number(row.cost), 0)
        const expenses = filteredExpenses.filter(row => row.date === date).reduce((sum,row) => sum + number(row.amount), 0)
        return [{date, total, profit:total-costs-expenses, count:rows.length, ticket:total/rows.length}]
      })
    : []

  const saleItemPrice=(item:{type:'product'|'service';id:string;quantity:number;price?:number})=>{
    const entry=(item.type==='product'?data.products:data.services).find(p=>p.id===item.id)
    return Number(item.price ?? entry?.price ?? 0)*item.quantity
  }
  const saleItemTotal=saleItems.reduce((sum,item)=>sum+saleItemPrice(item),0)
  const soldItems=saleItemRows.filter(i=>sales.some(s=>s.id===i.sale_id))
  const filteredSoldItems=soldItems.filter(i=>{const sale=filteredSales.find(s=>s.id===i.sale_id);return !!sale})
  const productRanking=Object.values(filteredSoldItems.filter(i=>i.item_type==='product'&&i.product_id).reduce((acc,i)=>{const id=String(i.product_id);if(!acc[id])acc[id]={id,quantity:0,revenue:0,profit:0};acc[id].quantity+=Number(i.quantity||0);acc[id].revenue+=Number(i.quantity||0)*Number(i.unit_price||0);acc[id].profit+=Number(i.quantity||0)*(Number(i.unit_price||0)-Number(i.unit_cost||0));return acc},{} as Record<string,{id:string;quantity:number;revenue:number;profit:number}>)).sort((a,b)=>b.quantity-a.quantity).slice(0,5)
  const serviceRanking=Object.values(filteredSoldItems.filter(i=>i.item_type==='service'&&i.service_id).reduce((acc,i)=>{const id=String(i.service_id);if(!acc[id])acc[id]={id,quantity:0};acc[id].quantity+=Number(i.quantity||0);return acc},{} as Record<string,{id:string;quantity:number}>)).sort((a,b)=>b.quantity-a.quantity).slice(0,5)
  const stockTotalValue=data.products.reduce((sum,p)=>sum+stockQuantity(p.id)*Number(p.cost||0),0)
  const soldUnits=filteredSoldItems.filter(i=>i.item_type==='product').reduce((sum,i)=>sum+Number(i.quantity||0),0)
  const title = page === 'dashboard' ? 'Visão geral' : page === 'settings' ? 'Configurações' : page === 'inventory' ? 'Controle de estoque' : page === 'hr' ? 'Funcionários e usuários' : modules.find(m => m.key === page)?.label ?? config[page]?.title

  function navigate(p: string, recordId?:string) { if (!can(p)) return; setSelectedInvoice(p==='receivables'?recordId:undefined); setPage(p); setSearch(recordId??''); setSidebar(false); window.scrollTo(0, 0) }

  const [warrantyOrder, setWarrantyOrder] = useState<RecordItem | null>(null)
  const [warrantySale, setWarrantySale] = useState<RecordItem | null>(null)
  const [celebration, setCelebration] = useState(0)
  useEffect(() => {
    if (!celebration) return
    const timer = window.setTimeout(() => setCelebration(0), 2300)
    return () => window.clearTimeout(timer)
  }, [celebration])

  async function approveQuote(r:RecordItem){
    if(!orgId||!window.confirm('Cliente aprovou o orçamento? Gerar OS agora?'))return
    const {data:id,error}=await supabase.rpc('ap_approve_quote_create_os',{p_org:orgId,p_quote:r.id})
    if(error){alert(error.message);return}
    const {data:os,error:readError}=await supabase.from('work_orders').select('*').eq('id',id).eq('organization_id',orgId).single()
    if(readError||!os){alert(readError?.message||'OS não localizada');return}
    const row:RecordItem={...os,id:os.id,customer_id:os.customer_id||'',vehicle_id:os.vehicle_id||'',quote_id:os.quote_id||''}
    setData(old=>({...old,quotes:old.quotes.map(q=>q.id===r.id?{...q,status:'approved'}:q),work_orders:[row,...old.work_orders.filter(x=>x.id!==id)]}))
    setPage('work_orders');setSearch('');setEditing(id);setForm(Object.fromEntries(Object.entries(row).map(([k,v])=>[k,String(v??'')])));setModal(true)
  }
  async function finishOs(r:RecordItem){
    if(!orgId||!window.confirm('Concluir a OS e preparar a venda pendente?'))return
    const {error}=await supabase.rpc('ap_finish_os_prepare_sale',{p_org:orgId,p_os:r.id})
    if(error){alert(error.message);return}
    setData(old=>({...old,work_orders:old.work_orders.map(o=>o.id===r.id?{...o,status:'finished'}:o)}))
    await refreshAfterSale(orgId);setPage('sales');setSearch('');alert('Venda pendente criada. Clique em Receber quando o cliente pagar.')
  }
  async function deliverOs(r:RecordItem){
    if(!orgId||!window.confirm('Confirmar entrega do veículo e disponibilizar garantia?'))return
    const {error}=await supabase.rpc('ap_deliver_os',{p_org:orgId,p_os:r.id})
    if(error){alert(error.message);return}
    const row={...r,status:'delivered'}
    setData(old=>({...old,work_orders:old.work_orders.map(o=>o.id===r.id?row:o)}))
    setWarrantyOrder(row)
  }
  async function cancelOsSale(r:RecordItem){
    if(!orgId||!window.confirm('Cancelar esta venda pendente?'))return
    const {error}=await supabase.rpc('ap_cancel_os_sale',{p_org:orgId,p_sale:r.id})
    if(error){alert(error.message);return}await refreshAfterSale(orgId)
  }
  async function confirmOsInvoice(){
    if(!orgId||!paySale)return
    if(!osDueDate){alert('Informe o vencimento.');return}
    const products=saleItemRows.filter(i=>i.sale_id===paySale.id&&i.item_type==='product')
    if(products.some(i=>!payLocations[String(i.product_id)])){alert('Selecione o estoque de origem de cada produto.');return}
    setSaving(true)
    const {error}=await supabase.rpc('ap_invoice_os_sale',{p_org:orgId,p_sale:paySale.id,p_due_date:osDueDate,p_invoice:osInvoiceNumber||null,p_locations:payLocations})
    setSaving(false)
    if(error){alert('Falha ao faturar: '+error.message);return}
    setPaySale(null);setOsInvoiceMode(false);await refreshAfterSale(orgId);alert('Venda faturada. Nenhum pagamento foi registrado.')
  }
  async function confirmOsPayment(){
    if(!orgId||!paySale)return
    const products=saleItemRows.filter(i=>i.sale_id===paySale.id&&i.item_type==='product')
    if(products.some(i=>!payLocations[String(i.product_id)])){alert('Selecione o estoque de origem de cada produto.');return}
    setSaving(true)
    const {error}=await supabase.rpc('ap_pay_os_sale',{p_org:orgId,p_sale:paySale.id,p_method:payMethod,p_installments:payMethod==='credit'?Number(payInstallments):1,p_brand:['credit','debit'].includes(payMethod)?payBrand:null,p_locations:payLocations})
    setSaving(false)
    if(error){alert('Pagamento não realizado: '+error.message);return}
    setPaySale(null);await refreshAfterSale(orgId);alert('Pagamento confirmado, caixa e estoque atualizados.');setCelebration(previous => previous + 1)
  }
  function quoteHtml(r:RecordItem){
    const customer=data.customers.find(c=>c.id===r.customer_id)
    const vehicle=data.vehicles.find(v=>v.id===r.vehicle_id)
    const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,ch=>(({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' } as Record<string,string>)[ch]||ch))
    const items=JSON.parse(String(r.items||'[]')) as {type:'product'|'service';id:string;quantity:number;price:number}[]
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Orçamento ${esc(r.id.slice(0,8))}</title><style>body{font:14px Arial,sans-serif;margin:35px;color:#272424}h1{color:#bf1827}table{width:100%;border-collapse:collapse;margin:25px 0}td,th{padding:10px;border:1px solid #d7d5d5;text-align:left}th{background:#f5f3f4}.total{text-align:right;font-size:20px}</style></head><body><h1>${esc(shopName)} — Orçamento</h1><p>Número: ${esc(r.id.slice(0,8))} · Emissão: ${new Date().toLocaleDateString('pt-BR')}</p><p>Cliente: ${esc(customer?.name||'Não informado')} · Veículo: ${esc(vehicle?.plate||'Não informado')}</p><table><tr><th>Descrição</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr>${items.map(i=>`<tr><td>${esc((i.type==='product'?data.products:data.services).find(x=>x.id===i.id)?.name||'Item')}</td><td>${i.quantity}</td><td>${currency(i.price)}</td><td>${currency(i.price*i.quantity)}</td></tr>`).join('')}</table><p>Desconto: ${currency(Number(r.discount||0))}</p><p class="total"><b>Total: ${currency(Number(r.amount||0))}</b></p><p>${esc(r.notes||'')}</p><p>Proposta sujeita à aprovação do cliente. Não substitui nota fiscal.</p></body></html>`
  }
  function printQuote(r:RecordItem){const popup=window.open('','_blank');if(!popup){alert('Permita pop-ups para salvar PDF');return}popup.document.write(quoteHtml(r));popup.document.close();popup.focus();popup.print()}
  // Gera um PDF real a partir de canvas, preservando acentos sem bibliotecas externas.
  // Cada página é uma imagem JPEG dentro de um PDF A4 válido.
  function quotePdf(r:RecordItem, pdfData?: {title:string;items:{name:string;quantity:number;price:number}[];notes:string;total:number;discount:number}):Blob {
    const customer=data.customers.find(c=>c.id===r.customer_id)
    const vehicle=data.vehicles.find(v=>v.id===r.vehicle_id)
    const items=pdfData?.items || (JSON.parse(String(r.items||'[]')) as {type:'product'|'service';id:string;quantity:number;price:number}[]).map(i=>({...i,name:String((i.type==='product'?data.products:data.services).find(x=>x.id===i.id)?.name||'Item')}))
    const width=1240, height=1754, margin=76, right=width-margin
    const pages:Uint8Array[]=[]
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
    const ctx = canvas.getContext('2d')!
if (!ctx) throw new Error('Canvas indisponível')
    const pdfCtx: CanvasRenderingContext2D = ctx
let y = 0
    function textLine(value:string,x:number,yy:number,size=25,bold=false,color='#272424'){
      pdfCtx.fillStyle=color;pdfCtx.font=`${bold?'bold ':''}${size}px Arial, sans-serif`;pdfCtx.fillText(value,x,yy)
    }
    function wrap(value:string,maxWidth:number,size=24,bold=false):string[]{
      ctx.font=`${bold?'bold ':''}${size}px Arial, sans-serif`
      const result:string[]=[]
      for(const paragraph of String(value).split('\n')){
        let line=''
        for(const word of paragraph.split(/\s+/)){
          const next=line?`${line} ${word}`:word
          if(ctx.measureText(next).width>maxWidth&&line){result.push(line);line=word}else line=next
        }
        result.push(line)
      }
      return result
    }
    function addPage(){
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,width,height)
      ctx.fillStyle='#bf1827';ctx.fillRect(0,0,width,12)
      y=104
      textLine(`${shopName} — ${pdfData?.title || 'Orçamento'}`,margin,y,37,true,'#bf1827');y+=58
      textLine(`Nº ${r.id.slice(0,8)}  •  Emissão: ${new Date(r.created_at||Date.now()).toLocaleDateString('pt-BR')}`,margin,y,23);y+=44
      for(const line of wrap(`Cliente: ${customer?.name||'Não informado'}  •  Veículo: ${vehicle?.plate||'Não informado'}`,right-margin,23)){textLine(line,margin,y,23);y+=34}
      y+=30
      ctx.fillStyle='#f5f3f4';ctx.fillRect(margin,y,right-margin,53)
      textLine('Descrição',margin+12,y+35,23,true);textLine('Qtd.',730,y+35,23,true);textLine('Unitário',842,y+35,23,true);textLine('Total',1054,y+35,23,true)
      y+=53
    }
    function finishPage(){
      const jpeg=canvas.toDataURL('image/jpeg',0.9).split(',')[1]
      const binary=atob(jpeg), bytes=new Uint8Array(binary.length)
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i)
      pages.push(bytes)
    }
    addPage()
    for(const item of items){
      const lines=wrap(item.name,600,23)
      const rowHeight=Math.max(57,lines.length*32+24)
      if(y+rowHeight>height-270){finishPage();addPage()}
      ctx.strokeStyle='#d7d5d5';ctx.strokeRect(margin,y,right-margin,rowHeight)
      lines.forEach((line,i)=>textLine(line,margin+12,y+35+i*32,23))
      textLine(String(item.quantity),730,y+35,23)
      textLine(currency(item.price),842,y+35,23)
      textLine(currency(item.price*item.quantity),1054,y+35,23)
      y+=rowHeight
    }
    if(y>height-350){finishPage();addPage()}
    y+=55;textLine(`Desconto: ${currency(pdfData?.discount ?? Number(r.discount||0))}`,margin,y,24);y+=54
    textLine(`Total: ${currency(pdfData?.total ?? Number(r.amount||0))}`,right-440,y,32,true,'#bf1827');y+=60
    for(const line of wrap(pdfData?.notes ?? String(r.notes||''),right-margin,23)){if(y>height-140){finishPage();addPage()}textLine(line,margin,y,23);y+=35}
    y+=30
    textLine(pdfData ? 'Documento informativo. Não substitui nota fiscal.' : 'Proposta sujeita à aprovação do cliente. Não substitui nota fiscal.',margin,y,21)
    finishPage()
    // PDF A4 com imagens JPEG embutidas e tabela de referências cruzadas.
    const encoder=new TextEncoder(), chunks:Uint8Array[]=[], offsets:number[]=[0]
    let position=0
    function put(value:string|Uint8Array){const bytes=typeof value==='string'?encoder.encode(value):value;chunks.push(bytes);position+=bytes.length}
    function object(id:number,body:string){offsets[id]=position;put(`${id} 0 obj\n${body}\nendobj\n`)}
    put('%PDF-1.4\n')
    const kids=pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')
    object(1,'<< /Type /Catalog /Pages 2 0 R >>')
    object(2,`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`)
    pages.forEach((jpeg,i)=>{
      const pageId=3+i*3,imgId=pageId+1,contentId=pageId+2
      object(pageId,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`)
      offsets[imgId]=position
      put(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`)
      put(jpeg);put('\nendstream\nendobj\n')
      const content=`q 595.28 0 0 841.89 0 0 cm /Im${i} Do Q`
      object(contentId,`<< /Length ${encoder.encode(content).length} >>\nstream\n${content}\nendstream`)
    })
    const start=position, count=3+pages.length*3
    put(`xref\n0 ${count}\n0000000000 65535 f \n`)
    for(let id=1;id<count;id++)put(`${String(offsets[id]).padStart(10,'0')} 00000 n \n`)
    put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`)
    return new Blob(chunks as BlobPart[],{type:'application/pdf'})
  }
  async function shareQuote(r:RecordItem){
    const customer=data.customers.find(c=>c.id===r.customer_id)
    const phone=String(customer?.phone||'').replace(/\D/g,'')
    const message=`Olá, ${customer?.name||''}! Segue o orçamento ${r.id.slice(0,8)} da ${shopName}, no valor de ${currency(Number(r.amount||0))}. Podemos prosseguir com sua aprovação?`
    const filename=`orcamento-${r.id.slice(0,8)}.pdf`
    // Abrir imediatamente durante o clique evita bloqueadores de pop-up após await.
    const whatsapp=window.open('about:blank','_blank')
    try{
      const blob=quotePdf(r),file=new File([blob],filename,{type:'application/pdf'})
      if(navigator.share&&navigator.canShare?.({files:[file]})){
        whatsapp?.close()
        try{await navigator.share({files:[file],title:`Orçamento ${r.id.slice(0,8)}`,text:message});return}
        catch(error){if((error as Error)?.name==='AbortError')return}
      }
      const url=URL.createObjectURL(blob),link=document.createElement('a')
      link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),60000)
      const target=`https://wa.me/${phone}?text=${encodeURIComponent(message)}`
      if(whatsapp)whatsapp.location.href=target
      else window.open(target,'_blank')
      alert(`O PDF ${filename} foi baixado. No WhatsApp, clique no clipe (Anexar) e selecione esse arquivo na pasta Downloads.`)
    }catch(error){whatsapp?.close();alert(`Não foi possível preparar o PDF: ${error instanceof Error?error.message:String(error)}`)}
  }
  // PDF de vendas e OS: usa o mesmo gerador A4 dos orçamentos, com os dados reais já carregados.
  function operationDocument(kind:'sales'|'work_orders', record:RecordItem) {
    const vehicle=data.vehicles.find(v=>v.id===record.vehicle_id)
    const vehicleText=vehicle ? [vehicle.brand,vehicle.model,vehicle.plate].filter(Boolean).join(' · ') : 'Não vinculado'
    const title=kind==='sales'?'Comprovante de venda':'Ordem de serviço'
    const items=kind==='sales'
      ? saleItemRows.filter(i=>i.sale_id===record.id).map(i=>({
          name:String(i.item_type==='product' ? data.products.find(p=>p.id===i.product_id)?.name||'Produto' : data.services.find(p=>p.id===i.service_id)?.name||'Serviço'),
          quantity:Number(i.quantity||1),price:Number(i.unit_price||0)
        }))
      : (()=>{
          const quote=data.quotes.find(q=>q.id===record.quote_id)
          if(!quote)return []
          try{return (JSON.parse(String(quote.items||'[]')) as {type:'product'|'service';id:string;quantity:number;price:number}[]).map(i=>({
            name:String((i.type==='product'?data.products:data.services).find(p=>p.id===i.id)?.name||'Item'),quantity:Number(i.quantity||1),price:Number(i.price||0)
          }))}catch{return []}
        })()
    const relatedQuote=kind==='work_orders'?data.quotes.find(q=>q.id===record.quote_id):null
    const total=kind==='sales'?Number(record.amount||0):Number(relatedQuote?.amount||0)
    const discount=kind==='work_orders'?Number(relatedQuote?.discount||0):0
    const details=[`Situação: ${statusLabel(String(record.status||''))}`,`Veículo: ${vehicleText}`]
    if(kind==='sales'){
      details.push(`Descrição: ${String(record.description||'Venda')}`)
      if(record.method)details.push(`Pagamento: ${String(record.method)}`)
      if(record.date)details.push(`Data: ${String(record.date)}`)
    }else{
      details.push(`Técnico: ${String(record.technician||'Não informado')}`)
      if(record.notes)details.push(`Serviço/observações: ${String(record.notes)}`)
      if(!relatedQuote)details.push('Sem orçamento vinculado: valores não informados')
    }
    if(!items.length)items.push({name:kind==='sales'?String(record.description||'Venda'):'Serviço descrito nas observações',quantity:1,price:total})
    return {title,items,notes:details.join('\n'),total,discount}
  }

  function downloadOperationPdf(kind:'sales'|'work_orders',record:RecordItem) {
    const filename=`${kind==='sales'?'venda':'os'}-${record.id.slice(0,8)}.pdf`
    const blob=quotePdf(record,operationDocument(kind,record))
    const url=URL.createObjectURL(blob),link=document.createElement('a')
    link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),60000)
  }

  async function shareOperationPdf(kind:'sales'|'work_orders',record:RecordItem) {
    const customer=data.customers.find(c=>c.id===record.customer_id)
    if(!customer){alert('Vincule um cliente antes de compartilhar.');return}
    const raw=String(customer.phone||'').replace(/\D/g,'')
    const phone=raw.startsWith('55')&&(raw.length===12||raw.length===13)?raw:(raw.length===10||raw.length===11?`55${raw}`:'')
    if(!phone){alert('Cadastre um telefone com DDD válido no cliente.');return}
    const filename=`${kind==='sales'?'venda':'os'}-${record.id.slice(0,8)}.pdf`
    const message=`Olá, ${customer.name}! Segue ${kind==='sales'?'o comprovante da venda':'a ordem de serviço'} ${record.id.slice(0,8)} da ${shopName}.`
    const popup=window.open('about:blank','_blank')
    try{
      const blob=quotePdf(record,operationDocument(kind,record))
      const file=new File([blob],filename,{type:'application/pdf'})
      if(navigator.share&&navigator.canShare?.({files:[file]})){
        popup?.close()
        try{await navigator.share({files:[file],title:filename,text:message});return}
        catch(error){if((error as Error)?.name==='AbortError')return}
      }
      const url=URL.createObjectURL(blob),link=document.createElement('a')
      link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),60000)
      const target=`https://wa.me/${phone}?text=${encodeURIComponent(message)}`
      if(popup)popup.location.href=target
      else window.open(target,'_blank','noopener,noreferrer')
      alert(`O PDF ${filename} foi baixado. Anexe-o manualmente na conversa do WhatsApp.`)
    }catch(error){popup?.close();alert('Falha ao preparar PDF: '+(error instanceof Error?error.message:String(error)))}
  }

  async function saveQuickCustomer() {
    if (!orgId || !can('customers', 'create') || quickSaving) { alert('Sem permissão para cadastrar clientes.'); return }
    const name = (form.new_customer_name || '').trim()
    if (!name) { alert('Informe o nome do cliente.'); return }
    setQuickSaving(true)
    try {
      const { data: saved, error } = await supabase.from('customers').insert({
        organization_id: orgId, name, phone: form.new_customer_phone?.trim() || null,
        email: form.new_customer_email?.trim() || null, document: form.new_customer_document?.trim() || null
      }).select('id,name,phone,email,document,notes,created_at').single()
      if (error || !saved) throw new Error(error?.message || 'Sem retorno do banco')
      setData(old => ({ ...old, customers: [{ id:saved.id, name:saved.name, phone:saved.phone||'', email:saved.email||'', document:saved.document||'', notes:saved.notes||'', created_at:saved.created_at||'' }, ...old.customers] }))
      setForm(old => ({ ...old, customer_id:saved.id, customer_mode:'existing', vehicle_id:'', vehicle_mode:'none', quote_id:'' }))
      setQuickCustomer(false)
    } catch (error) { alert('Cliente não cadastrado: ' + (error instanceof Error ? error.message : String(error))) }
    finally { setQuickSaving(false) }
  }

  async function saveQuickVehicle() {
    if (!orgId || !can('vehicles', 'create') || quickSaving) { alert('Sem permissão para cadastrar veículos.'); return }
    const plate = (form.new_vehicle_plate || '').trim().toUpperCase()
    const model = (form.new_vehicle_model || '').trim()
    if (!plate || !model) { alert('Informe placa e modelo do veículo.'); return }
    if (form.new_vehicle_year && (!Number.isInteger(Number(form.new_vehicle_year)) || Number(form.new_vehicle_year)<1900 || Number(form.new_vehicle_year)>2100)) { alert('Ano inválido.'); return }
    setQuickSaving(true)
    try {
      const { data: saved, error } = await supabase.from('vehicles').insert({
        organization_id:orgId, customer_id:form.customer_id || null, plate, model,
        brand:form.new_vehicle_brand?.trim() || null,
        model_year:form.new_vehicle_year ? Number(form.new_vehicle_year) : null
      }).select('id,customer_id,plate,brand,model,model_year,color,notes,created_at').single()
      if (error || !saved) throw new Error(error?.message || 'Sem retorno do banco')
      setData(old => ({ ...old, vehicles:[{id:saved.id,customer_id:saved.customer_id||'',plate:saved.plate||'',brand:saved.brand||'',model:saved.model||'',model_year:saved.model_year||'',color:saved.color||'',notes:saved.notes||'',created_at:saved.created_at||''}, ...old.vehicles] }))
      setForm(old => ({ ...old, vehicle_id:saved.id, vehicle_mode:'existing' }))
      setQuickVehicle(false)
    } catch (error) { alert('Veículo não cadastrado: ' + (error instanceof Error ? error.message : String(error))) }
    finally { setQuickSaving(false) }
  }

  const quickCustomerFields = <div className="quick-sale-grid">
    <label>Nome completo *<input value={form.new_customer_name||''} onChange={e=>setForm(old=>({...old,new_customer_name:e.target.value}))}/></label>
    <label>Telefone<input value={form.new_customer_phone||''} onChange={e=>setForm(old=>({...old,new_customer_phone:e.target.value}))}/></label>
    <label>CPF/CNPJ<input value={form.new_customer_document||''} onChange={e=>setForm(old=>({...old,new_customer_document:e.target.value}))}/></label>
    <label>E-mail<input type="email" value={form.new_customer_email||''} onChange={e=>setForm(old=>({...old,new_customer_email:e.target.value}))}/></label>
    <button type="button" className="primary-btn" disabled={quickSaving} onClick={()=>void saveQuickCustomer()}>{quickSaving?'Salvando…':'Salvar cliente e selecionar'}</button>
  </div>
  const quickVehicleFields = <div className="quick-sale-grid">
    <label>Placa *<input maxLength={8} value={form.new_vehicle_plate||''} onChange={e=>setForm(old=>({...old,new_vehicle_plate:e.target.value.toUpperCase()}))}/></label>
    <label>Marca<input value={form.new_vehicle_brand||''} onChange={e=>setForm(old=>({...old,new_vehicle_brand:e.target.value}))}/></label>
    <label>Modelo *<input value={form.new_vehicle_model||''} onChange={e=>setForm(old=>({...old,new_vehicle_model:e.target.value}))}/></label>
    <label>Ano<input type="number" min="1900" max="2100" value={form.new_vehicle_year||''} onChange={e=>setForm(old=>({...old,new_vehicle_year:e.target.value}))}/></label>
    <button type="button" className="primary-btn" disabled={quickSaving} onClick={()=>void saveQuickVehicle()}>{quickSaving?'Salvando…':'Salvar veículo e selecionar'}</button>
  </div>

  function openNew(moduleKey = page) { if (!can(moduleKey, 'create')) return; setQuickCustomer(false); setQuickVehicle(false); setQuoteItems([]); setSaleItems([]); setPickId(''); setPickLocation(''); setPickQty('1'); setEditing(null); setForm(moduleKey === 'quotes' ? { status: 'draft', item_type: 'service', quantity: '1' } : moduleKey === 'work_orders' ? { status: 'waiting' } : moduleKey === 'sales' ? { payment_condition:'immediate', date: today(), method: 'pix', installments: '1', card_brand: '', customer_mode: 'existing', vehicle_mode: 'none' } : moduleKey === 'expenses' ? { date: today(), status: 'paid', payment_method: 'pix' } : moduleKey === 'cash_entries' ? { date: today(), kind: 'income' } : moduleKey === 'goals' ? { month: today().slice(0, 7) } : {}); setModal(true) }

  function openEdit(row: RecordItem) { if (!can(page, 'edit')) return; if (page === 'quotes' && !['draft', 'sent'].includes(String(row.status))) { alert('Orçamentos aprovados ou encerrados são somente para consulta.'); return }; if (page === 'work_orders' && !['waiting', 'in_progress'].includes(String(row.status))) { alert('OS concluídas ou entregues não podem ser editadas diretamente.'); return }; if (page === 'sales' && (row.status !== 'draft' || Boolean(row.work_order_id))) { alert('Esta venda não pode ser editada diretamente. Utilize as ações próprias de recebimento ou cancelamento.'); return }; if(page==='quotes') {try{setQuoteItems(JSON.parse(String(row.items||'[]')))}catch{setQuoteItems([])}}; if(page==='products') { alert('Para alterar quantidades, use Controle de estoque. Os demais dados do produto podem ser editados.'); } setEditing(row.id); setForm(Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v)]))); setModal(true) }

  // Atualiza as colecoes afetadas pela venda sem desmontar a aplicacao nem perder a pagina atual.
  async function refreshStockDashboard(organizationId: string) {
    const [balances, products] = await Promise.all([
      supabase.from('ap_stock_balances').select('location_id,product_id,quantity').eq('organization_id', organizationId),
      supabase.from('products').select('*').eq('organization_id', organizationId)
    ])
    if (balances.error || products.error) {
      setStockError(balances.error?.message || products.error?.message || 'Não foi possível atualizar o estoque')
      return
    }
    setStockError('')
    setStockBalances(balances.data || [])
    setData(old => ({ ...old, products: (products.data || []).map(row => ({
      id:row.id, name:String(row.name || row.label || row.title || '').trim(),
      price:Number(row.sale_price || 0), cost:Number(row.cost || 0),
      quantity:Number(row.stock_qty || 0), minimum:Number(row.min_stock || 0), category:''
    })) }))
  }

  async function refreshReceivableAlerts(organizationId:string){
    const [a,b,c]=await Promise.all([
      supabase.from('ap_receivables').select('id,amount,due_date').eq('organization_id',organizationId),
      supabase.from('ap_receivable_receipts').select('receivable_id,payments(amount)').eq('organization_id',organizationId),
      supabase.from('sales').select('id').eq('organization_id',organizationId)
    ])
    if(a.error||b.error||c.error){setReceivableAlertError(true);return}
    setReceivableAlertError(false)
    const now=today();const future=new Date();future.setDate(future.getDate()+5);const soon=[future.getFullYear(),String(future.getMonth()+1).padStart(2,'0'),String(future.getDate()).padStart(2,'0')].join('-')
    const rows=(a.data||[]) as {id:string;amount:number;due_date:string}[]
    const payments=(b.data||[]) as unknown as {receivable_id:string;payments:{amount:number}|null}[]
    const open=rows.filter(r=>Number(r.amount)>payments.filter(p=>p.receivable_id===r.id).reduce((n,p)=>n+Number(p.payments?.amount||0),0)+0.005)
    setReceivableAlerts({overdue:open.filter(r=>r.due_date<now).length,soon:open.filter(r=>r.due_date>=now&&r.due_date<=soon).length,total:open.length})
  }
  async function refreshAfterSale(organizationId: string) {
    void refreshReceivableAlerts(organizationId)
    const [salesR, itemsR, paymentsR, installmentsR, customersR, vehiclesR, trackedR, cashR, balancesR, productsR] = await Promise.all([
      supabase.from('sales').select('*').eq('organization_id', organizationId),
      supabase.from('sale_items').select('*').eq('organization_id', organizationId),
      supabase.from('payments').select('*').eq('organization_id', organizationId),
      supabase.from('ap_sale_installments').select('sale_id,installments,rate_percent,base_amount,fee_amount,total_amount,card_brand,payment_method').eq('organization_id', organizationId),
      supabase.from('customers').select('id,name,phone,email,document,notes,created_at').eq('organization_id', organizationId),
      supabase.from('vehicles').select('id,customer_id,plate,brand,model,model_year,color,notes,created_at').eq('organization_id', organizationId),
      supabase.from('ap_item_sales').select('sale_id').eq('organization_id', organizationId),
      supabase.from('cash_entries').select('*').eq('organization_id', organizationId),
      supabase.from('ap_stock_balances').select('location_id,product_id,quantity').eq('organization_id', organizationId),
      supabase.from('products').select('*').eq('organization_id', organizationId)
    ])
    const failures = [salesR, itemsR, paymentsR, installmentsR, customersR, vehiclesR, trackedR, cashR, balancesR, productsR]
      .filter(r => r.error).map(r => r.error!.message)
    if (failures.length) throw new Error('Venda gravada, mas houve falha ao atualizar a tela: ' + failures.join('; '))
    const installments = new Map((installmentsR.data || []).map(i => [i.sale_id, i]))
    const mappedSales: RecordItem[] = (salesR.data || []).map(sale => {
      const items = (itemsR.data || []).filter(item => item.sale_id === sale.id)
      const payment = (paymentsR.data || []).find(item => item.sale_id === sale.id)
      const installment = installments.get(sale.id)
      const count = Number(installment?.installments || 1)
      const description = items.length > 1 ? `${items.length} itens · ${items[0]?.description || 'Venda'}` : items[0]?.description || 'Venda'
      return {
        id: sale.id, work_order_id:sale.work_order_id||'', status: sale.status || 'completed',
        description: description + (count > 1 ? ` · ${count}x no crédito` : ''),
        customer_id: sale.customer_id || '', vehicle_id: sale.vehicle_id || '',
        amount: Number(sale.total ?? payment?.amount ?? 0),
        cost: items.reduce((sum, item) => sum + Number(item.unit_cost || 0) * Number(item.quantity || 1), 0),
        method: payment?.method || '', date: String(payment?.paid_at || sale.created_at || '').slice(0, 10),
        installments: count, created_at: sale.created_at || ''
      }
    })
    setSaleItemRows(itemsR.data || [])
    setInstallmentDetails(Object.fromEntries((installmentsR.data || []).map(r=>[r.sale_id,{installments:Number(r.installments),rate_percent:Number(r.rate_percent),base_amount:Number(r.base_amount),fee_amount:Number(r.fee_amount),total_amount:Number(r.total_amount),card_brand:r.card_brand,payment_method:r.payment_method}])))
    setTrackedSales((trackedR.data || []).map(row => row.sale_id))
    setStockBalances(balancesR.data || [])
    setData(old => ({
      ...old,
      sales: mappedSales,
      customers: (customersR.data || []).map(row => ({id:row.id, name:row.name || '', phone:row.phone || '', email:row.email || '', document:row.document || '', notes:row.notes || '', created_at:row.created_at || ''})),
      vehicles: (vehiclesR.data || []).map(row => ({id:row.id, customer_id:row.customer_id || '', plate:row.plate || '', brand:row.brand || '', model:row.model || '', model_year:row.model_year || '', color:row.color || '', notes:row.notes || '', created_at:row.created_at || ''})),
      cash_entries: (cashR.data || []).map(row => ({id:row.id, description:row.description || '', kind:row.entry_type || '', category:row.category || '', source_type:row.source_type || '', source_id:row.source_id || '', amount:Number(row.amount || 0), date:String(row.occurred_at || '').slice(0,10), created_at:row.occurred_at || ''})),
      products: (productsR.data || []).map(row => ({id:row.id, name:String(row.name || row.label || row.title || '').trim(), price:Number(row.sale_price || 0), cost:Number(row.cost || 0), quantity:Number(row.stock_qty || 0), minimum:Number(row.min_stock || 0), category:''}))
    }))
  }

  async function save() {
    if (!can(page, editing ? 'edit' : 'create')) { alert('Ação não autorizada.'); return }
    if (editing && page === 'quotes' && !['draft','sent'].includes(String(data.quotes.find(q => q.id === editing)?.status))) { alert('Orçamento protegido contra edição.'); return }
    if (editing && page === 'work_orders' && !['waiting','in_progress'].includes(String(data.work_orders.find(o => o.id === editing)?.status))) { alert('OS protegida contra edição direta.'); return }
    if (editing && page === 'sales' && (data.sales.find(s => s.id === editing)?.status !== 'draft' || Boolean(data.sales.find(s => s.id === editing)?.work_order_id))) { alert('Venda protegida contra edição direta.'); return }
    if (page === 'sales' && editing && data.sales.some(s => s.id === editing && s.status === 'cancelled')) { alert('Não é permitido alterar uma venda cancelada.'); return }

    const fields = config[page]?.fields || []

    if (fields.some(f => f.required && !(page === 'sales' && saleItems.length>0 && ['description','amount'].includes(f.key)) && !(page === 'sales' && f.key === 'installments') && !(page === 'sales' && form.payment_condition==='term' && f.key==='method') && !String(form[f.key] || '').trim())) { alert('Preencha os campos obrigatórios.'); return }
    if (page === 'sales') {
      if (saleItems.length && form.customer_mode === 'new') { alert('Clique em Salvar cliente e selecionar antes de finalizar a venda.'); return }
      if (saleItems.length && form.vehicle_mode === 'new') { alert('Clique em Salvar veículo e selecionar antes de finalizar a venda.'); return }
      if (form.customer_mode === 'new' && !form.new_customer_name?.trim()) { alert('Informe o nome do novo cliente.'); return }
      if (form.customer_mode !== 'new' && form.customer_id && !data.customers.some(c => c.id === form.customer_id)) { alert('Cliente inválido.'); return }
      if (form.vehicle_mode === 'new' && (!form.new_vehicle_plate?.trim() || !form.new_vehicle_model?.trim())) { alert('Informe placa e modelo do novo veículo.'); return }
      if (form.vehicle_mode === 'existing' && form.vehicle_id && !data.vehicles.some(v => v.id === form.vehicle_id && (!v.customer_id || v.customer_id === form.customer_id))) { alert('Veículo inválido para o cliente.'); return }
      if (!['pix', 'cash', 'debit', 'credit'].includes(form.method || '')) { alert('Selecione uma forma de pagamento válida.'); return }
      if (['credit','debit'].includes(form.method) && !['visa','mastercard','elo','amex','other'].includes(form.card_brand || '')) { alert('Selecione a bandeira do cartão.'); return }
      if (form.method === 'credit' && (!Number.isInteger(Number(form.installments)) || Number(form.installments) < 1 || Number(form.installments) > 18)) { alert('Selecione de 1 a 18 parcelas.'); return }
    }

    if (page === 'customers') {

      if (!orgId || customerLoading) { alert('Aguarde a conexão com a empresa.'); return }

      setSaving(true)

      const payload = {

        name: form.name.trim(), phone: form.phone?.trim() || null,

        email: form.email?.trim() || null, document: form.document?.trim() || null,

      }

      const query = editing

        ? supabase.from('customers').update(payload).eq('id', editing).eq('organization_id', orgId)

        : supabase.from('customers').insert({ ...payload, organization_id: orgId })

      const { data: saved, error } = await query.select('id,name,phone,email,document,notes,created_at').single()

      setSaving(false)

      if (error || !saved) { alert('Não foi possível salvar o cliente: ' + (error?.message || 'sem retorno do banco')); return }

      const row: RecordItem = { id: saved.id, name: saved.name, phone: saved.phone || '', email: saved.email || '', document: saved.document || '', notes: saved.notes || '', created_at: saved.created_at || '' }

      setData(old => ({ ...old, customers: editing ? old.customers.map(x => x.id === editing ? row : x) : [row, ...old.customers] }))

      setModal(false)

      return

    }

    if (page === 'vehicles') {

      if (!orgId || vehicleLoading || vehicleError) { alert('A conexão com os veículos não está disponível.'); return }

      if (form.model_year && (!Number.isInteger(Number(form.model_year)) || Number(form.model_year) < 1900 || Number(form.model_year) > 2200)) { alert('Informe um ano válido.'); return }

      if (form.customer_id && !data.customers.some(c => c.id === form.customer_id)) { alert('Selecione um cliente válido.'); return }

      setSaving(true)

      const payload = {

        plate: form.plate?.trim().toUpperCase() || null, brand: form.brand?.trim() || null,

        model: form.model?.trim() || null, model_year: form.model_year ? Number(form.model_year) : null,

        color: form.color?.trim() || null, customer_id: form.customer_id || null,

        notes: form.notes?.trim() || null,

      }

      const query = editing

        ? supabase.from('vehicles').update(payload).eq('id', editing).eq('organization_id', orgId)

        : supabase.from('vehicles').insert({ ...payload, organization_id: orgId })

      const { data: saved, error } = await query.select('id,customer_id,plate,brand,model,model_year,color,notes,created_at').single()

      setSaving(false)

      if (error || !saved) { alert('Não foi possível salvar o veículo: ' + (error?.message || 'sem retorno do banco')); return }

      const row: RecordItem = { id: saved.id, customer_id: saved.customer_id || '', plate: saved.plate || '', brand: saved.brand || '', model: saved.model || '', model_year: saved.model_year || '', color: saved.color || '', notes: saved.notes || '', created_at: saved.created_at || '' }

      setData(old => ({ ...old, vehicles: editing ? old.vehicles.map(v => v.id === editing ? row : v) : [row, ...old.vehicles] }))

      setModal(false)

      return

    }

    if (page === 'quotes' || page === 'work_orders') {
      if (!orgId || operationLoading || operationErrors[page]) { alert('Operações indisponíveis: ' + (operationErrors[page] || 'aguarde a conexão')); return }
      if (!data.customers.some(c => c.id === form.customer_id)) { alert('Selecione um cliente cadastrado.'); return }
      if (form.vehicle_id && !data.vehicles.some(v => v.id === form.vehicle_id && (!v.customer_id || v.customer_id === form.customer_id))) { alert('O veículo precisa pertencer ao cliente selecionado.'); return }
      if (page === 'work_orders') {
        const quote = data.quotes.find(q => q.id === form.quote_id)
        if (form.quote_id && (!quote || quote.status !== 'approved' || quote.customer_id !== form.customer_id)) { alert('Selecione um orçamento aprovado deste cliente.'); return }
        if (form.status === 'delivered') { alert('Use o botão Entregar após confirmar o pagamento.');return }
        if (form.status === 'finished') {
          if (!editing) { alert('Salve a OS antes de concluir.'); return }
          setSaving(true)
          const { error } = await supabase.rpc('ap_finish_os_prepare_sale',{p_org:orgId,p_os:editing})
          setSaving(false)
          if(error){alert('Erro ao concluir OS: '+error.message);return}
          setData(old=>({...old,work_orders:old.work_orders.map(o=>o.id===editing?{...o,status:'finished',finished_at:new Date().toISOString()}:o)}))
          setModal(false); await refreshAfterSale(orgId); setPage('sales');setSearch('')
          alert('OS concluída. Venda pendente criada. Confirme o pagamento na tela de vendas.');return
        }
        const payload = { customer_id: form.customer_id, vehicle_id: form.vehicle_id || null, quote_id: form.quote_id || null, technician: form.technician?.trim() || null, status: form.status || 'waiting', notes: form.notes?.trim() || null,
          started_at: form.status === 'in_progress' ? (editing ? (data.work_orders.find(o => o.id === editing)?.started_at || new Date().toISOString()) : new Date().toISOString()) : (editing ? data.work_orders.find(o => o.id === editing)?.started_at || null : null),
          finished_at: editing ? data.work_orders.find(o => o.id === editing)?.finished_at || null : null }
        setSaving(true)
        const query = editing ? supabase.from('work_orders').update(payload).eq('id', editing).eq('organization_id', orgId) : supabase.from('work_orders').insert({ ...payload, organization_id: orgId })
        const { data: saved, error } = await query.select('*').single()
        setSaving(false)
        if (error || !saved) { alert('Erro ao salvar OS: ' + (error?.message || 'sem retorno')); return }
        const row: RecordItem = { id: saved.id, customer_id: saved.customer_id || '', vehicle_id: saved.vehicle_id || '', quote_id: saved.quote_id || '', technician: saved.technician || '', status: saved.status || '', notes: saved.notes || '', started_at: saved.started_at || '', finished_at: saved.finished_at || '', created_at: saved.created_at || '' }
        setData(old => ({ ...old, work_orders: editing ? old.work_orders.map(o => o.id === editing ? row : o) : [row, ...old.work_orders] }))
        setModal(false);return
      }
      if (editing && data.work_orders.some(o => o.quote_id === editing)) { alert('Orçamento vinculado a OS não pode ser editado.'); return }
      if (!quoteItems.length) { alert('Adicione ao menos um produto ou serviço.'); return }
      if (form.status === 'approved') { alert('Para aprovar, salve o orçamento e use Aprovar e gerar OS.'); return }
      const discount=Number(form.discount||0)
      if(!Number.isFinite(discount)||discount<0){alert('Desconto inválido.');return}
      setSaving(true)
      const {data:quoteId,error}=await supabase.rpc('ap_save_quote',{
        p_org:orgId,p_quote:editing||null,p_customer:form.customer_id,p_vehicle:form.vehicle_id||null,
        p_discount:discount,p_notes:form.notes?.trim()||null,p_status:form.status||'draft',p_items:quoteItems
      })
      setSaving(false)
      if(error||!quoteId){alert('Erro ao salvar orçamento: '+(error?.message||'sem retorno'));return}
      const row:RecordItem={id:quoteId,customer_id:form.customer_id,vehicle_id:form.vehicle_id||'',status:form.status||'draft',notes:form.notes||'',discount,
        item_type:quoteItems[0].type,item_id:quoteItems[0].id,quantity:quoteItems[0].quantity,unit_price:quoteItems[0].price,
        amount:Math.max(0,quoteItems.reduce((n,i)=>n+i.quantity*i.price,0)-discount),item_count:quoteItems.length,items:JSON.stringify(quoteItems),created_at:new Date().toISOString()}
      setData(old=>({...old,quotes:editing?old.quotes.map(q=>q.id===editing?row:q):[row,...old.quotes]}))
      setModal(false);return
    }
    if (page === 'products' || page === 'services' || page === 'suppliers') {
      if (!orgId || catalogErrors[page]) { alert('Conexão com Supabase indisponível: ' + (catalogErrors[page] || 'empresa não encontrada')); return }
      const payload = page === 'products' ? {
        name: form.name.trim(), sku: form.sku?.trim() || null,
        sale_price: Number(form.price || 0), cost: Number(form.cost || 0),
        ...(editing ? {} : {stock_qty:Number(form.quantity||0)}), min_stock: Number(form.minimum || 0),
      } : page === 'services' ? {
        name: form.name.trim(), price: Number(form.price || 0),
        estimated_minutes: form.duration ? Number(form.duration) : null,
      } : {
        name: form.name.trim(), phone: form.phone?.trim() || null,
        document: form.document?.trim() || null, email: form.email?.trim() || null,
      }
      setSaving(true)
      const query = editing
        ? supabase.from(page).update(payload).eq('id', editing).eq('organization_id', orgId)
        : supabase.from(page).insert({ ...payload, organization_id: orgId })
      const { data: saved, error } = await query.select('*').single()
      setSaving(false)
      if (error || !saved) { alert('Não foi possível salvar: ' + (error?.message || 'sem retorno')); return }
      const row: RecordItem = { id: saved.id, ...form, name: saved.name || '', created_at: saved.created_at || '' }
      if (page === 'products') {
        row.price = Number(saved.sale_price || 0)
        row.quantity = Number(saved.stock_qty || 0)
        row.minimum = Number(saved.min_stock || 0)
        row.cost = Number(saved.cost || 0)
        row.sku = saved.sku || ''
      }
      if (page === 'services') { row.price = Number(saved.price || 0); row.duration = Number(saved.estimated_minutes || 0) }
      setData(old => ({ ...old, [page]: editing ? old[page].map(x => x.id === editing ? row : x) : [row, ...old[page]] }))
      setModal(false)
      return
    }

    if (['sales','expenses','cash_entries','goals'].includes(page)) {
      if (!orgId) { alert('Empresa não identificada.'); return }
      if (financeErrors[page]) { alert('Financeiro indisponível: ' + financeErrors[page]); return }
      if (page === 'cash_entries' && editing && isAutomaticCash((data.cash_entries || []).find(x => x.id === editing) || {id:editing})) { alert('Lançamentos automáticos não podem ser editados diretamente.'); return }
      if (page === 'sales' && editing) { alert('Edição de venda exige estorno transacional e será habilitada após a validação do fluxo.'); return }
      const amount = page === 'sales' && saleItems.length ? saleItemTotal - Number(form.discount || 0) : Number(form.amount || 0)
      if (page === 'sales' && form.method === 'credit' && cardRates[Number(form.installments||1)] === undefined) { alert('Taxa nao configurada para o parcelamento escolhido.'); return }
      if (!(amount > 0) || !Number.isFinite(amount)) { alert('Informe um valor maior que zero.'); return }
      setSaving(true)
      try {
        if (page === 'sales') {
          if(form.payment_condition==='term'){
            if(!saleItems.length){alert('Venda a prazo exige itens cadastrados.');return}
            if(!form.customer_id||form.customer_mode==='new'){alert('Selecione um cliente cadastrado para venda a prazo.');return}
            if(!form.due_date){alert('Informe a data de vencimento.');return}
            if(saleItems.some(i=>!Number.isFinite(i.price)||i.price<0)){alert('Preço negociado inválido.');return}
            const {error}=await supabase.rpc('ap_create_credit_sale',{p_org:orgId,p_items:saleItems,p_customer:form.customer_id,p_vehicle:form.vehicle_mode==='existing'?form.vehicle_id||null:null,p_discount:Number(form.discount||0),p_due_date:form.due_date,p_invoice:form.invoice_number||null})
            if(error)throw error
            setModal(false);setPage('receivables');await refreshAfterSale(orgId);alert('Venda a prazo registrada, sem pagamento antecipado.');return
          }
          // Itens do catálogo usam a RPC transacional que também baixa estoque.
          if (saleItems.length) {
            if(saleItems.some(i=>!Number.isFinite(i.price)||i.price<0)){alert('Preço negociado inválido.');setSaving(false);return}
            const { error: itemError } = await supabase.rpc('ap_sale_with_items_card_v2', {
              p_org:orgId, p_items:saleItems, p_method:form.method,
              p_customer:form.customer_id || null,
              p_vehicle:form.vehicle_mode==='existing' ? form.vehicle_id || null : null,
              p_discount:Number(form.discount || 0),
              p_installments:form.method==='credit'?Number(form.installments):1,
              p_brand:['credit','debit'].includes(form.method)?form.card_brand:null
            })
            if (itemError) throw itemError
            setModal(false)
            setPage('sales')
            setSearch('')
            try { await refreshAfterSale(orgId) }
            catch (refreshError) { console.error('Venda salva; falha na atualização:', refreshError); alert('Venda salva, mas não foi possível atualizar todos os dados. Reabra a tela para consultar.'); return }
            setCelebration(previous => previous + 1)
            return
          }
          // RPC legada: venda avulsa, cliente e veículo novos.
          const { error } = await supabase.rpc('ap_register_sale_card_v2', {
            p_org: orgId, p_description: form.description.trim(), p_amount: amount,
            p_cost: Number(form.cost || 0),
            p_method: form.method,
            p_installments:form.method==='credit'?Number(form.installments):1,
              p_brand:['credit','debit'].includes(form.method)?form.card_brand:null,
p_date: form.date || today(),
            p_customer_id: form.customer_mode === 'new' ? null : form.customer_id || null,
            p_new_customer_name: form.customer_mode === 'new' ? form.new_customer_name?.trim() : null,
            p_new_customer_phone: form.customer_mode === 'new' ? form.new_customer_phone?.trim() || null : null,
            p_new_customer_email: form.customer_mode === 'new' ? form.new_customer_email?.trim() || null : null,
            p_new_customer_document: form.customer_mode === 'new' ? form.new_customer_document?.trim() || null : null,
            p_vehicle_id: form.vehicle_mode === 'existing' ? form.vehicle_id || null : null,
            p_new_vehicle_plate: form.vehicle_mode === 'new' ? form.new_vehicle_plate?.trim().toUpperCase() : null,
            p_new_vehicle_brand: form.vehicle_mode === 'new' ? form.new_vehicle_brand?.trim() || null : null,
            p_new_vehicle_model: form.vehicle_mode === 'new' ? form.new_vehicle_model?.trim() : null,
            p_new_vehicle_year: form.vehicle_mode === 'new' && form.new_vehicle_year ? Number(form.new_vehicle_year) : null
          })
          if (error) throw error
          setModal(false)
          setPage('sales')
          setSearch('')
          try { await refreshAfterSale(orgId) }
          catch (refreshError) { console.error('Venda salva; falha na atualização:', refreshError); alert('Venda salva, mas não foi possível atualizar todos os dados. Reabra a tela para consultar.'); return }
          setCelebration(previous => previous + 1)
        } else {
          const payload = page === 'expenses' ? {
            organization_id:orgId, description:form.description.trim(), category:form.category || null,
            amount, due_date:form.date || today(), paid_at:form.status === 'pending' ? null : new Date((form.date || today()) + 'T12:00:00').toISOString(), status:form.status === 'pending' ? 'pending' : 'paid', payment_method:form.status === 'pending' ? null : form.payment_method || null
          } : page === 'cash_entries' ? {
            organization_id:orgId, description:form.description.trim(), entry_type:form.kind,
            category:'avulso', amount, occurred_at:new Date((form.date || today()) + 'T12:00:00').toISOString()
          } : {
            organization_id:orgId, period_start:(form.month || today().slice(0,7)) + '-01',
            period_end:new Date(Number((form.month || today().slice(0,7)).slice(0,4)), Number((form.month || today().slice(0,7)).slice(5,7)), 0).toLocaleDateString('en-CA'),
            revenue_target:amount, profit_target:0
          }
const q = editing
  ? supabase.from(page)
      .update(payload as never)
      .eq('id', editing)
      .eq('organization_id', orgId)
  : supabase.from(page).insert(payload as never)

const { data: saved, error } = await q.select('*').single()
          if (error || !saved) throw (error || new Error('Registro não retornado'))
          const row: RecordItem = { ...form, id:saved.id, amount, created_at:saved.created_at || today() }
          setData(old => ({ ...old, [page]: editing ? old[page].map(x => x.id === editing ? row : x) : [row,...old[page]] }))
        }
        setModal(false)
      } catch (e: unknown) {
  console.error('Erro ao salvar venda:', e)

  const erro =
    e && typeof e === 'object' && 'message' in e
      ? String(e.message)
      : typeof e === 'string'
        ? e
        : JSON.stringify(e)

  alert('Erro ao salvar a venda: ' + erro)
}
      finally { setSaving(false) }
      return
    }

    const row: RecordItem = { ...form, installments: page === 'sales' ? (form.method === 'credit' ? Number(form.installments || 1) : 1) : (form.installments || ''), id: editing || uid(), created_at: editing ? form.created_at || today() : today() }

    setData(old => ({ ...old, [page]: editing ? (old[page] || []).map(x => x.id === editing ? row : x) : [row, ...(old[page] || [])] }))

    setModal(false)

  }



  async function remove(id: string) {
    if (!can(page, 'delete')) { alert('Ação não autorizada.'); return }
    const record = (data[page] || []).find(item => item.id === id)
    if (page === 'sales') { alert('Vendas devem ser canceladas pelo fluxo próprio, sem exclusão direta.'); return }
    if (page === 'quotes' && (!record || !['draft', 'sent'].includes(String(record.status)))) {
      alert('Orçamentos aprovados ou encerrados não podem ser excluídos.'); return
    }
    if (page === 'work_orders' && (!record || !['waiting', 'in_progress'].includes(String(record.status)))) {
      alert('Ordens de serviço concluídas ou entregues não podem ser excluídas.'); return
    }
    if (page === 'work_orders' && data.sales.some(s => s.work_order_id === id)) {
      alert('Esta OS possui uma venda vinculada e não pode ser excluída.'); return
    }
    if (!confirm('Deseja realmente excluir este registro?')) return

    if (['sales','expenses','cash_entries','goals'].includes(page)) {
      if (page === 'sales') { alert('Exclusão de vendas bloqueada até o fluxo de cancelamento/estorno ser implementado.'); return }
      if (!orgId) return
      if (page === 'cash_entries' && isAutomaticCash((data.cash_entries || []).find(x => x.id === id) || {id})) { alert('Lançamento automático: altere a operação de origem. Estornos devem preservar o histórico.'); return }
      const { data: deleted, error } = await supabase.from(page).delete().eq('id',id).eq('organization_id',orgId).select('id')
      if (error || !deleted?.length) { alert('Falha ao excluir no Supabase: ' + (error?.message || 'Sem permissão')); return }
      setData(old => ({ ...old, [page]: old[page].filter(x => x.id !== id) }))
      return
    }
    if (page === 'customers') {

      if (!orgId || customerLoading) { alert('Conexão com a empresa indisponível.'); return }

      const { data: deleted, error } = await supabase.from('customers')

        .delete().eq('id', id).eq('organization_id', orgId).select('id')

      if (error || !deleted?.length) { alert('Não foi possível excluir: ' + (error?.message || 'sem permissão ou registro não encontrado')); return }

      setData(old => ({ ...old, customers: old.customers.filter(x => x.id !== id) }))

      return

    }

    if (page === 'vehicles') {

      if (!orgId || vehicleLoading || vehicleError) { alert('Conexão com a empresa indisponível.'); return }

      const { data: deleted, error } = await supabase.from('vehicles')

        .delete().eq('id', id).eq('organization_id', orgId).select('id')

      if (error || !deleted?.length) { alert('Não foi possível excluir o veículo: ' + (error?.message || 'sem permissão ou registro não encontrado')); return }

      setData(old => ({ ...old, vehicles: old.vehicles.filter(v => v.id !== id) }))

      return

    }

    if (page === 'quotes' || page === 'work_orders') {
      if (!orgId || operationLoading || operationErrors[page]) { alert('Conexão indisponível.'); return }
      if (page === 'quotes') {
        if (!['draft', 'sent'].includes(String(data.quotes.find(q => q.id === id)?.status))) { alert('Orçamento protegido contra exclusão.'); return }
        if (data.work_orders.some(o => o.quote_id === id)) { alert('Este orçamento possui uma OS vinculada e não pode ser excluído.'); return }
        if (Number(data.quotes.find(q => q.id === id)?.item_count || 0) > 0) { alert('Para preservar os itens, não exclua orçamentos com itens nesta fase.'); return }
      }
      const { data: deleted, error } = await supabase.from(page).delete().eq('id', id).eq('organization_id', orgId).select('id')
      if (error || !deleted?.length) { alert('Não foi possível excluir: ' + (error?.message || 'sem permissão')); return }
      setData(old => ({ ...old, [page]: old[page].filter(x => x.id !== id) }))
      return
    }
    if (page === 'products' || page === 'services' || page === 'suppliers') {
      if (!orgId || catalogErrors[page]) { alert('Conexão com Supabase indisponível.'); return }
      const { data: deleted, error } = await supabase.from(page).delete().eq('id', id).eq('organization_id', orgId).select('id')
      if (error || !deleted?.length) { alert('Não foi possível excluir: ' + (error?.message || 'sem permissão ou registro vinculado')); return }
    }
    setData(old => ({ ...old, [page]: old[page].filter(x => x.id !== id) }))

  }



  async function cancelTrackedSale(id:string){
    if(!orgId||!can('sales','edit')||!trackedSales.includes(id))return
    if(!window.confirm('Cancelar esta venda? O estoque será estornado e o pagamento removido.'))return
    const {error}=await supabase.rpc('ap_cancel_item_sale',{p_org:orgId,p_sale:id})
    if(error)alert('Não foi possível cancelar: '+error.message)
    else { try { await refreshAfterSale(orgId); setPage('sales'); setSearch(''); setSaleDetails(null) } catch (e) { alert('Venda cancelada, mas falhou a atualização da tela: ' + (e instanceof Error ? e.message : String(e))) } }
  }

  function exportCsv() {
    if (!can(page, 'view')) return

    const fields = config[page]?.fields || []; const rows = data[page] || []

    const esc = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`

    const csv = '\ufeff' + [fields.map(f => esc(f.label)).join(';'), ...rows.map(r => fields.map(f => esc(r[f.key])).join(';'))].join('\r\n')

    const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.href = url; a.download = `auto-performance-${page}.csv`; a.click(); URL.revokeObjectURL(url)

  }

  const moduleIcon = modules.find(item => item.key === page)?.icon ?? Boxes
  const listLoading = (page === 'customers' && customerLoading)
    || (page === 'vehicles' && vehicleLoading)
    || (['quotes','work_orders'].includes(page) && operationLoading)
    || (['sales','expenses','cash_entries','goals'].includes(page) && loadingMetrics)
  const createLabels: Record<string,string> = {
    customers:'Novo cliente', vehicles:'Novo veículo', products:'Novo produto',
    services:'Novo serviço', suppliers:'Novo fornecedor', quotes:'Novo orçamento',
    work_orders:'Nova OS', sales:'Nova venda', expenses:'Nova despesa',
    cash_entries:'Novo lançamento', goals:'Nova meta'
  }
  const createLabel = createLabels[page] || 'Novo registro'
  const visibleRows = (data[page] || []).filter(r => Object.values(r).some(v => String(v).toLowerCase().includes(search.trim().toLowerCase())))
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / pageSize))
  const currentListPage = Math.min(listPage, totalPages)
  const paginatedRows = visibleRows.slice((currentListPage - 1) * pageSize, currentListPage * pageSize)
  useEffect(() => { setListPage(1) }, [page, search, pageSize])

  return <div className="app-shell" data-compact={compact}>

    {sidebar && <div className="mobile-overlay" onClick={() => setSidebar(false)} />}

    <aside className={`sidebar ${sidebar ? 'open' : ''}`}>

      <div className="brand"><div className="brand-symbol"><Gauge size={24}/></div><div><strong>AUTO<span>PERFORMANCE</span></strong><small>GESTÃO INTELIGENTE</small></div><button aria-label="Fechar menu" className="mobile-close" onClick={() => setSidebar(false)}><X size={20}/></button></div>

      <div className="tenant"><div className="tenant-avatar">{ /aldeir/i.test(shopName) ? <img className="ap-tenant-logo" src={`${import.meta.env.BASE_URL}aldeir-logo.webp`} alt="Aldeir Auto Som"/> : 'AP' }</div><div className="tenant-text"><strong>{shopName}</strong><small>Minha empresa</small></div></div>

      <nav aria-label="Módulos">{['PAINEL', 'GESTÃO', 'OPERAÇÃO', 'FINANCEIRO', 'INTELIGÊNCIA', 'RH', 'SISTEMA'].map(g => <div className="nav-group" key={g}><div className="nav-heading">{g}</div>{modules.filter(m => m.group === g && can(m.key)).map(m => { const Icon = m.icon; return <button key={m.key} title={m.label} aria-label={m.label} aria-current={page === m.key ? "page" : undefined} className={`nav-item ${page === m.key ? 'active' : ''}`} onClick={() => navigate(m.key)}><Icon size={18}/><span>{m.label}</span>{m.key==='receivables'&&receivableAlerts.overdue+receivableAlerts.soon>0&&<span className={'ap-debt-nav-count '+(receivableAlerts.overdue?'is-overdue':'')}>{receivableAlerts.overdue+receivableAlerts.soon}</span>}{page === m.key && <span className="nav-dot"/>}</button> })}</div>)}</nav>

      <div className="sidebar-bottom"><div className="system-pill"><span className="status-dot"/> {customerLoading ? 'Carregando dados…' : customerError ? 'Falha na conexão' : 'Sistema operacional' }</div><small>Auto Performance · Versão 2.0</small></div>

    </aside>

    <div className="main-shell"><header className="topbar"><div className="top-left"><button aria-expanded={sidebar} className="icon-btn menu-btn" onClick={() => setSidebar(true)} aria-label="Abrir menu"><Menu size={22}/></button><button type="button" className="rail-toggle" aria-label={compact ? 'Expandir menu' : 'Recolher menu'} aria-expanded={!compact} onClick={() => setCompact(!compact)}><PanelLeft size={18}/></button><div className="breadcrumb"><span className="section-label">{section} / </span> <strong>{title}</strong></div></div><div className="top-right">
        <ModuleFinder options={modules.filter(item => can(item.key))} navigate={navigate}
          ask={query=>assistant.current?.open(query)}/>
        {accessReady && orgId && sessionUser && <Assistant key={sessionUser+':'+orgId} ref={assistant}
          page={page} scope={{org:orgId,user:sessionUser,period,allowed:modules.filter(item=>can(item.key)).map(item=>item.key)}}
          options={modules.filter(item=>can(item.key))} navigate={navigate}/>}
        <span className="date-chip"><CalendarDays size={15}/> {new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}</span>{isAdmin && stockAlerts.length > 0 && !stockAlertDismissed && <button type="button" className="stock-shortcut" title="Estoque mínimo — abrir produtos" aria-label={`Estoque mínimo em ${stockAlerts.length} produtos. Abrir produtos`} onClick={() => { setStockAlertDismissed(true); navigate('products') }}><Boxes size={16}/>{stockAlerts.length}</button>}{can('receivables')&&<div className="ap-debt-alert-wrap"><button type="button" className={'ap-debt-bell '+(receivableAlerts.overdue?'is-overdue':receivableAlerts.soon?'is-soon':'')} onClick={()=>{setReceivableBellOpen(v=>!v);playReceivableSound()}} title="Alertas de contas a receber" aria-label="Abrir alertas de cobranças" aria-expanded={receivableBellOpen}><BellRing size={19}/>{receivableAlerts.overdue+receivableAlerts.soon>0&&<span className="ap-debt-count">{receivableAlerts.overdue+receivableAlerts.soon}</span>}</button>{receivableBellOpen&&<div className="ap-debt-popover"><strong>Central de cobranças</strong>{receivableAlertError?<p>Não foi possível consultar os alertas. Verifique as permissões.</p>:<><p>🔥 {receivableAlerts.overdue} vencidas · 🔔 {receivableAlerts.soon} vencendo em até 5 dias</p><p>{receivableAlerts.total} contas em aberto</p></>}<div className="ap-debt-actions"><button type="button" onClick={()=>setReceivableSoundEnabled(v=>!v)}>{receivableSoundEnabled?<Volume2 size={15}/>:<VolumeX size={15}/>} {receivableSoundEnabled?'Som ligado':'Som desligado'}</button><button type="button" onClick={()=>{setReceivableBellOpen(false);navigate('receivables')}}>Ver cobranças</button></div></div>}</div>}<button type="button" className="ap-theme-toggle" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} aria-pressed={theme === 'light'}>{theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}<span>{theme === 'dark' ? 'Claro' : 'Escuro'}</span></button><UserAccountMenu /></div></header>

      <main className="content" data-module={page}>

        {!accessReady ? <div className="notice">Validando acesso à empresa e permissões…</div> : !can(page) ? <div className="notice">Acesso não autorizado para este módulo. Solicite permissão ao administrador.</div> : page === 'dashboard' && loadingMetrics ? <div role="status" className="loading-metrics">
          Preparando indicadores…<div>{[1,2,3,4].map(i => <i key={i}/>)}</div>
        </div> : page === 'dashboard' ? <>

          <div className="page-heading"><div><div className="eyebrow"><Activity size={14}/> PAINEL COMERCIAL</div><h1>Visão geral</h1></div><div className="heading-actions"><select className="select" aria-label="Período dos indicadores" value={period} onChange={e => setPeriod(e.target.value)}><option value="today">Hoje</option><option value="month">Este mês</option><option value="year">Este ano</option><option value="all">Todo o período</option></select><button className="primary-btn" disabled={!can('sales', 'create') || !can('sales') || !!financeErrors.sales}
            onClick={() => { navigate('sales'); openNew('sales') }}><Plus size={17}/> Nova venda</button></div></div>

          <div className="kpi-grid">

            <Kpi icon={CircleDollarSign} label="Faturamento" activity={activity} metric="total" value={currency(revenue)} foot="Vendas no período" tone="blue" />

            <Kpi icon={ArrowUpRight} label="Lucro estimado" activity={activity} metric="profit" value={currency(profit)} foot="Receita − custos − despesas" tone="green" />

            <Kpi icon={ShoppingCart} label="Vendas realizadas" activity={activity} metric="count" value={String(filteredSales.length)} foot="Registros no período" tone="purple" />

            <Kpi icon={BarChart3} label="Ticket médio" activity={activity} metric="ticket" value={currency(filteredSales.length ? revenue / filteredSales.length : 0)} foot="Valor médio por venda" tone="orange" />
          </div>
          {activity.length >= 3 && <div className="trend-key">Dias com vendas · últimos 7 dias dentro do filtro</div>}
          {isAdmin && stockAlerts.length > 0 && (
            <details className="stock-watch">
              <summary>
                <Boxes size={17} aria-hidden="true"/>
                Estoque mínimo
                <b>{stockAlerts.length}</b>
                <span><span className="closed-caption">Ver detalhes</span><span className="open-caption">Recolher</span></span><ChevronDown size={16} aria-hidden="true"/>
              </summary>
              <ul>{stockAlerts.map(product => {
                const units = stockQuantity(product.id)
                return <li key={product.id}>
                  <strong>{product.name}</strong>
                  <span data-empty={units <= 0}>{units <= 0 && 'Esgotado · '}Disponível {units} · Mínimo {Number(product.minimum || 0)}</span>
                </li>
              })}</ul>
              <button type="button" className="text-action" onClick={() => navigate('products')}>Ver produtos →</button>
            </details>
          )}
          {can('receivables')&&receivableAlerts.overdue+receivableAlerts.soon>0&&<button type="button" className={'ap-debt-banner '+(receivableAlerts.overdue?'is-overdue':'is-soon')} onClick={()=>navigate('receivables')}><span className="ap-debt-banner-icon">{receivableAlerts.overdue?<Flame size={24}/>:<BellRing size={24}/>}</span><span><strong>{receivableAlerts.overdue?'Cobranças vencidas exigem atenção':'Cobranças próximas do vencimento'}</strong><small>{receivableAlerts.overdue} vencidas · {receivableAlerts.soon} vencendo em até 5 dias · {receivableAlerts.total} em aberto</small></span><span className="ap-debt-banner-link">Ver cobranças →</span></button>}
          <div className="dashboard-grid"><section className="panel chart-panel"><div className="panel-head"><div><h3>Desempenho financeiro</h3><p>Últimos 7 dias</p></div><span className="legend"><i style={{background:'var(--positive)'}}/> Vendas <i style={{background:'var(--accent)',marginLeft:8}}/> Despesas</span></div><div className="chart-wrap" aria-label="Vendas e despesas nos últimos sete dias">
              {!chartData.some(day => day.vendas || day.despesas) && <span className="chart-empty">Sem valores nos últimos 7 dias</span>}<ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} barGap={4}><CartesianGrid stroke="var(--line)" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="name" stroke="var(--secondary)" fontSize={12} tickLine={false} axisLine={false}/><YAxis stroke="var(--secondary)" fontSize={12} tickLine={false} axisLine={false} width={65} tickFormatter={value => Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL',notation:'compact',maximumFractionDigits:1})}/><Tooltip cursor={{ fill: 'var(--raised)' }} content={({active,payload}) => {
                const day = payload?.[0]?.payload
                if (!active || !day) return null
                return <div className="day-tooltip">
                  <strong>{day.date.split('-').reverse().join('/')}</strong>
                  <div>Vendas <b>{currency(day.vendas)}</b></div>
                  <div>Despesas <b>{currency(day.despesas)}</b></div>
                </div>
              }}/><Bar isAnimationActive="auto" animationDuration={480} dataKey="vendas" name="Vendas" fill="var(--positive)" radius={[5,5,0,0]} maxBarSize={28}/><Bar isAnimationActive="auto" animationDuration={480} dataKey="despesas" name="Despesas" fill="var(--accent)" radius={[5,5,0,0]} maxBarSize={28}/></BarChart></ResponsiveContainer></div></section>
            <section className="panel goal-panel"><div className="panel-head"><div><h3>Meta de faturamento</h3><p>Receita selecionada sobre a meta mensal</p></div><Target size={19} className="muted-icon"/></div><GoalDial percent={goalPct} enabled={monthlyGoal > 0}/><div className="goal-values"><span><small>Faturamento</small>{currency(revenue)}</span><span><small>Meta mensal</small>{monthlyGoal ? currency(monthlyGoal) : 'Meta não definida'}</span></div><div className="progress-track"><div style={{width:`${goalPct}%`}}/></div><button className="text-action" onClick={() => navigate('goals')}>{monthlyGoal ? 'Gerenciar metas' : 'Definir primeira meta'} →</button></section></div>

          <div className="kpi-grid ledger">
            <Kpi icon={ArrowDownRight} label="Despesas registradas" value={currency(spent)} foot="Despesas do período · não confundir com custos" tone="red" />
            <Kpi icon={ArrowDownRight} label="Entradas no caixa" value={currency(cashIncome)} foot="Recebimentos efetivamente lançados" tone="green" />
            <Kpi icon={ArrowUpRight} label="Saídas do caixa" value={currency(cashExpense)} foot="Pagamentos efetivamente lançados" tone="red" />
            <Kpi icon={Wallet} label="Saldo movimentado" value={currency(cashIncome - cashExpense)} foot="Entradas − saídas do período; não é saldo bancário" tone="blue" />

          </div>

          <div className="ap-stock-dashboard">
            <div className="panel ap-stock-dashboard-inner"><div className="panel-head"><div><h3>Inteligência de produtos e estoque</h3><p>Indicadores reais do catálogo e das vendas do período</p></div><button className="text-action" onClick={()=>navigate('inventory')}>Gerenciar estoque →</button></div>
              <div className="ap-stock-kpis"><div><small>Produtos cadastrados</small><strong>{data.products.length}</strong></div><div><small>Unidades vendidas</small><strong>{soldUnits}</strong></div><div><small>Estoque baixo</small><strong className="stock-count">{stockAlerts.length}</strong></div><div><small>Valor em estoque (custo)</small><strong>{currency(stockTotalValue)}</strong></div></div>
              {stockError&&<p className="ap-stock-hint">Estoque por local ainda indisponível: execute a migração SQL para habilitar os novos controles.</p>}
            </div>
            <div className="ap-stock-rankings"><section className="panel"><h3>Top 5 produtos mais vendidos</h3><p>Por quantidade no período selecionado</p>{productRanking.length?productRanking.map((r,i)=><div className="ap-rank" key={r.id}><span>{i+1}. {data.products.find(p=>p.id===r.id)?.name||'Produto removido'}</span><b>{r.quantity} un.</b></div>):<p>Sem vendas de produtos neste período.</p>}</section><section className="panel"><h3>Serviços mais realizados</h3><p>Por quantidade no período selecionado</p>{serviceRanking.length?serviceRanking.map((r,i)=><div className="ap-rank" key={r.id}><span>{i+1}. {data.services.find(p=>p.id===r.id)?.name||'Serviço removido'}</span><b>{r.quantity}</b></div>):<p>Sem serviços vendidos neste período.</p>}</section></div>
          </div>
          <div className="bottom-grid"><section className="panel"><div className="panel-head"><div><h3>Atividade recente</h3><p>Últimas vendas cadastradas</p></div><button className="text-action" onClick={() => navigate('sales')}>Ver todas →</button></div>{sales.length ? <div className="activity-list">{sales.slice(0,5).map(s => <div className="activity-item" key={s.id}><span className="activity-icon"><ShoppingCart size={17}/></span><div><strong>{s.description}</strong><small>{s.customer || 'Venda avulsa'} · {s.date || 'Sem data'}</small></div><b>{currency(number(s.amount))}</b></div>)}</div> : <Empty text="As vendas cadastradas aparecerão aqui."/>}</section>

            <section className="panel"><div className="panel-head"><div><h3>Pulso da loja <Flame size={18} className={filteredSales.length ? "ignition" : ""} aria-hidden="true"/></h3><p>Indicadores operacionais</p></div></div><div className="pulse-list"><Pulse icon={Package} label="Produtos cadastrados" value={String(data.products.length)}/><Pulse icon={ArrowDownRight} label="Produtos em estoque baixo" value={String(stockAlerts.length)}/><Pulse icon={ClipboardList} label="Orçamentos abertos" value={String(data.quotes.filter(x => ['draft','sent'].includes(String(x.status))).length)}/><Pulse icon={Wrench} label="Ordens em andamento" value={String(data.work_orders.filter(x => ['waiting','in_progress'].includes(String(x.status))).length)}/></div></section></div>

        </> : page === 'receivables' ? (orgId ? <ReceivablesPanel key={selectedInvoice} initialId={selectedInvoice} orgId={orgId} canReceive={can('sales','create')} onReceived={async()=>{await refreshAfterSale(orgId)}}/> : null) : page === 'inventory' ? (orgId ? <><div className="page-heading"><div><h1>Controle de estoque</h1><p>Controle por local, entradas, saídas e transferências</p></div></div><div className="ap-inventory-theme"><InventoryPanel orgId={orgId} products={data.products.map((p) => ({
  ...p,
  name: String(p.label || p.name || 'Produto sem nome').trim()
}))} onUpdated={() => { if (orgId) void refreshStockDashboard(orgId) }}/></div></> : null) : page === 'hr' ? (orgId ? <HRManager orgId={orgId} /> : <div className="notice">Empresa não identificada.</div>) : page === 'settings' ? <><div className="page-heading"><div><div className="eyebrow">PREFERÊNCIAS</div><h1>Configurações</h1><p>Personalize as preferências da loja.</p></div></div><div className="panel settings-panel"><h3>Identidade da loja</h3><label>Nome da loja<input value={shopName} onChange={e => setShopName(e.target.value)} placeholder="Nome da empresa"/></label><p>O nome é salvo automaticamente apenas neste navegador. As permissões dos funcionários são gerenciadas por empresa.</p><div className="notice"><BadgeCheck size={17}/> Não use esta prévia com dados reais ou sensíveis antes da autenticação e validação das políticas RLS.</div></div><div className="panel settings-panel" style={{marginTop:16}}><h3>Taxas do cartão de crédito (1x a 18x)</h3><p>Taxas base por parcela, sem o adicional de 1 ponto percentual para Elo e Amex. Débito: 2,99%.</p><div className="form-grid">{Array.from({length:18},(_,i)=>i+1).map(n=><label key={n}>{n}x — acréscimo (%)<input type="number" min="0" max="100" step="0.01" value={cardRates[n]??''} onChange={e=>setCardRates(old=>({...old,[n]:Number(e.target.value)}))}/></label>)}</div><button className="primary-btn" disabled={rateSaving||!orgId} onClick={async()=>{if(!orgId)return;setRateSaving(true);try{const rows=Array.from({length:18},(_,i)=>({organization_id:orgId,installments:i+1,rate_percent:cardRates[i+1]}));if(rows.some(r=>r.rate_percent===undefined||!Number.isFinite(r.rate_percent)||r.rate_percent<0||r.rate_percent>100))throw Error('Preencha taxas validas de 1x a 18x');const {error}=await supabase.from('ap_card_rates').upsert(rows,{onConflict:'organization_id,installments'});if(error)throw error;alert('Taxas atualizadas com sucesso.');}catch(e){alert('Erro ao salvar taxas: '+(e instanceof Error?e.message:String(e)))}finally{setRateSaving(false)}}}>{rateSaving?'Salvando…':'Salvar tabela de taxas'}</button></div></> : <>

          <div key={page} className="page-heading"><div><div className="eyebrow">{section}</div><h1>{config[page].title}</h1><p>{config[page].subtitle}</p></div><div className="heading-actions"><button className="outline-btn" onClick={exportCsv}><Download size={17}/> Exportar CSV</button><button className="primary-btn" onClick={() => openNew()} disabled={!can(page, 'create') || (page === 'customers' && (customerLoading || !!customerError)) || (['sales','expenses','cash_entries','goals'].includes(page) && !!financeErrors[page]) || (page === 'vehicles' && (vehicleLoading || !!vehicleError)) || (['quotes','work_orders'].includes(page) && (operationLoading || !!operationErrors[page]))}><Plus size={17}/> {createLabel}</button></div></div>



          {['sales','expenses','cash_entries','goals'].includes(page) && Object.keys(financeErrors).length > 0 && <div className="notice">Falha ao consultar financeiro: {Object.entries(financeErrors).map(([t,e]) => t + ': ' + e).join('; ')}</div>}
          {page === 'customers' && (customerLoading || customerError) && <div className="notice">{customerLoading ? 'Carregando clientes…' : customerError}</div>}

          {page === 'vehicles' && (vehicleLoading || vehicleError) && <div className="notice">{vehicleLoading ? 'Carregando veículos…' : vehicleError}</div>}

          {['quotes','work_orders'].includes(page) && (operationLoading || operationErrors[page]) && <div className="notice">{operationLoading ? 'Carregando operações…' : operationErrors[page]}</div>}

          {page === 'goals' && can('dashboard') && monthlyGoal > 0 && (
            <section className="panel goal-stages">
              <GoalDial percent={goalPct} enabled />
              <div>
                <h3>Meta do mês · {currency(monthlyGoal)}</h3>
                <p>Período do painel · {({today:'Hoje',month:'Este mês',year:'Este ano',all:'Todo o período'} as Record<string,string>)[period]}</p>
                <ol>{[25,50,75,100].map(mark => (
                  <li key={mark} data-reached={goalPct >= mark}>
                    <span>{mark === 25 ? 'Largada' : mark === 50 ? 'Metade' : mark === 75 ? 'Reta final' : 'Meta'}</span>
                    {goalPct >= mark ? <Flame className="ignition" aria-label="Atingido"/> : <Target aria-label="Pendente"/>}
                    {mark}%
                  </li>
                ))}</ol>
              </div>
            </section>
          )}
          <section className="panel table-panel" aria-busy={listLoading}><div className="table-tools"><div className="list-title"><h3>Registros</h3>
            <span aria-live="polite">{search ? visibleRows.length+' de ' : ''}{data[page]?.length || 0}</span>
          </div><div className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} aria-label="Pesquisar registros" placeholder={`Pesquisar em ${title.toLowerCase()}`}/>
            {search && <button type="button" aria-label="Limpar pesquisa" onClick={() => setSearch('')}><X size={16}/></button>}</div></div><div className="table-scroll"><table aria-label={config[page].title}><thead><tr>{config[page].fields.slice(0,5).map(f => <th scope="col" data-field={f.key} key={f.key}>{f.label}</th>)}<th>Ações</th></tr></thead><tbody>{paginatedRows.map(r => <tr key={r.id}>{config[page].fields.slice(0,5).map(f => <td data-label={f.label} data-field={f.key} key={f.key}>
              {f.key === 'name' && ['customers','suppliers'].includes(page) &&
                <span aria-hidden="true" className="initial">{String(r.name || '—').trim().slice(0,1).toUpperCase()}</span>}
              {f.key === 'name' && page === 'products' && <Package size={15} className="product-icon" aria-hidden="true"/>}
              {f.key === 'plate' ? <span className="license-plate">{String(r.plate || '—')}</span>
              : ['amount','price','cost'].includes(f.key) && !(page === 'cash_entries' && f.key === 'amount') ? currency(number(r[f.key])) : ['vehicles','sales'].includes(page) && f.key === 'customer_id' ? (data.customers.find(c => c.id === r.customer_id)?.name || (r.customer_id ? 'Cliente não encontrado' : 'Sem proprietário')) : ['quotes','work_orders'].includes(page) && f.key === 'customer_id' ? (data.customers.find(c => c.id === r.customer_id)?.name || '—') : ['quotes','work_orders','sales'].includes(page) && f.key === 'vehicle_id' ? (data.vehicles.find(v => v.id === r.vehicle_id)?.plate || '—') : f.key === 'item_id' ? ([...data.products,...data.services].find(i => i.id === r.item_id)?.name || '—') : f.key === 'item_type' ? (r.item_type === 'product' ? 'Produto' : r.item_type === 'service' ? 'Serviço' : '—') : page === 'cash_entries' && f.key === 'kind' ? <span className={`ap-movement ${r.kind === 'income' ? 'in' : 'out'}`}>{r.kind === 'income' ? '↙' : '↗'} {cashTypeLabel(String(r.kind || ''))}</span> : page === 'cash_entries' && f.key === 'amount' ? <span className={`ap-movement ${r.kind === 'income' ? 'in' : 'out'}`}>{r.kind === 'income' ? '+' : '−'} {currency(number(r.amount))}</span> : page === 'cash_entries' && f.key === 'description' ? <>{String(r.description || '').startsWith('Recebimento de venda') ? 'Recebimento de venda' : String(r.description || '')}{isAutomaticCash(r) && <small className="ap-auto-label">Automático</small>}</> : page === 'work_orders' && f.key === 'quote_id' ? (r.quote_id ? `Orçamento ${String(r.quote_id).slice(0,8)}` : '—') : f.key === 'status' ? <span className="state-tag" data-state={r.status}>{statusLabel(String(r.status || ''))}</span> : String(r[f.key] ?? '—')}
              {page === 'quotes' && f.key === 'customer_id' && r.status && <small className="state-tag" data-state={r.status}>{statusLabel(String(r.status))}</small>}
              {page === 'sales' && f.key === 'description' && r.status && <small className="state-tag" data-state={r.status}>{statusLabel(String(r.status))}</small>}
            </td>)}<td data-label="Ações"><div className="table-actions" style={{display:'flex',alignItems:'center',justifyContent:'flex-start',flexWrap:'nowrap',gap:6,minWidth:'max-content'}}>
          {page==='quotes' && <button type="button" className="ap-icon-action" onClick={()=>printQuote(r)} title="PDF / Imprimir" aria-label="PDF / Imprimir"><Printer size={17}/></button>}
          {page==='quotes' && <button type="button" className="ap-icon-action" onClick={()=>shareQuote(r)} title="Compartilhar orçamento pelo WhatsApp" aria-label="Compartilhar orçamento pelo WhatsApp"><MessageCircle size={17}/></button>}
          {(page === 'sales' || page === 'work_orders') && can(page, 'view') && <button type="button" className="ap-icon-action" onClick={() => downloadOperationPdf(page as 'sales' | 'work_orders', r)} title="Baixar PDF" aria-label="Baixar PDF"><FileDown size={17}/></button>}
          {(page === 'sales' || page === 'work_orders') && can(page, 'view') && <button type="button" className="ap-icon-action" onClick={() => void shareOperationPdf(page as 'sales' | 'work_orders', r)} title="WhatsApp + PDF" aria-label="Compartilhar pelo WhatsApp com PDF"><MessageCircle size={17}/></button>}
          {page==='quotes' && can('quotes','edit') && can('work_orders','create') && ['draft','sent'].includes(String(r.status)) && <button type="button" className="ap-icon-action" onClick={()=>void approveQuote(r)} title="Aprovar e gerar OS" aria-label="Aprovar e gerar OS"><ClipboardList size={17}/></button>}
          {page==='work_orders' && can('work_orders','edit') && can('sales','create') && r.status!=='cancelled' && r.status!=='delivered' && <button type="button" className="ap-icon-action" onClick={()=>void finishOs(r)} title={r.status==='finished'?'Abrir venda':'Concluir OS e gerar venda'} aria-label={r.status==='finished'?'Abrir venda':'Concluir OS e gerar venda'}><ArrowRightCircle size={17}/></button>}
          {page==='work_orders' && r.status==='finished' && can('work_orders','edit') && <button type="button" className="ap-icon-action" onClick={()=>void deliverOs(r)} title="Entregar / Garantia" aria-label="Entregar / Garantia"><PackageCheck size={17}/></button>}
          {page==='sales' && r.status==='draft' && can('sales','create') && <button type="button" className="ap-icon-action" onClick={()=>{setOsInvoiceMode(false);setOsDueDate('');setOsInvoiceNumber('');setPaySale(r);setPayMethod('pix');setPayBrand('');setPayInstallments('1');setPayLocations({})}} title="Receber pagamento" aria-label="Receber pagamento"><CreditCard size={17}/></button>}
          {page==='sales' && r.status==='cancelled' && <span title="Venda cancelada" aria-label="Venda cancelada" style={{display:'inline-flex',alignItems:'center'}}><XCircle size={17}/></span>}
          {page==='sales' && r.status==='draft' && can('sales','edit') && <button type="button" className="ap-icon-action" onClick={()=>void cancelOsSale(r)} title="Cancelar venda pendente" aria-label="Cancelar venda pendente"><XCircle size={17}/></button>}
          {page === 'sales' && r.status !== 'draft' && r.status !== 'cancelled' && can('sales','view') && <button type="button" className="ap-icon-action" onClick={() => setWarrantySale(r)} title="Emitir termo de garantia" aria-label="Emitir termo de garantia"><ShieldCheck size={17}/></button>}
          {page === 'sales' && <button type="button" className="ap-icon-action" onClick={() => setSaleDetails(r)} title="Consultar detalhes da venda" aria-label="Consultar detalhes da venda"><Eye size={17}/></button>}
          {can(page, 'edit') && !(page === 'quotes' && !['draft','sent'].includes(String(r.status))) && !(page === 'work_orders' && !['waiting','in_progress'].includes(String(r.status))) && !(page === 'sales' && (r.status !== 'draft' || Boolean(r.work_order_id))) && !(page === 'cash_entries' && isAutomaticCash(r)) && <button type="button" className="ap-icon-action" onClick={() => openEdit(r)} title="Editar" aria-label="Editar"><Pencil size={17}/></button>}
          {page === 'sales' && can('sales','edit') && trackedSales.includes(r.id) && r.status!=='cancelled' && <button type="button" className="ap-icon-action" onClick={()=>void cancelTrackedSale(r.id)} title="Cancelar venda" aria-label="Cancelar venda"><XCircle size={17}/></button>}
          {page === 'work_orders' && can(page, 'edit') && r.status === 'delivered' && <button type="button" className="ap-icon-action" onClick={() => setWarrantyOrder(r)} title="Emitir termo de garantia" aria-label="Emitir termo de garantia"><ShieldCheck size={17}/></button>}
          {can(page, 'delete') && page !== 'sales' && !(page === 'quotes' && !['draft','sent'].includes(String(r.status))) && !(page === 'work_orders' && (!['waiting','in_progress'].includes(String(r.status)) || data.sales.some(s => s.work_order_id === r.id))) && !(page === 'cash_entries' && isAutomaticCash(r)) && <button type="button" className="delete-btn ap-icon-action" onClick={() => remove(r.id)} title="Excluir" aria-label="Excluir"><Trash2 size={17}/></button>}</div></td></tr>)}</tbody></table>{listLoading && !visibleRows.length ? <div className="loading-rows" role="status" aria-label="Carregando registros"><i/><i/><i/></div> :
            !visibleRows.length && <Empty icon={search ? Search : moduleIcon}
              heading={search ? 'Nenhum resultado' : config[page].title+' · sem registros'} text={search ? 'Nenhum registro corresponde à pesquisa.' : can(page,'create') ? `Use “${createLabel}” para começar.` : 'Nenhum registro cadastrado.'}/>}</div>
          <div className="pager">
            <label style={{display:'flex',alignItems:'center',gap:10,fontSize:13}}>Registros por página
              <select className="select" style={{width:88}} value={pageSize} onChange={e=>setPageSize(Number(e.target.value))} aria-label="Registros por página">
                {[20,50,100].map(n=><option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
              <span style={{fontSize:13,opacity:.8}}>{visibleRows.length ? `${(currentListPage-1)*pageSize+1}–${Math.min(currentListPage*pageSize,visibleRows.length)} de ${visibleRows.length}` : '0 registros'} · Página {currentListPage} de {totalPages}</span>
              <button type="button" className="outline-btn" disabled={currentListPage===1} onClick={()=>setListPage(1)} aria-label="Primeira página">«</button>
              <button type="button" className="outline-btn" disabled={currentListPage===1} onClick={()=>setListPage(p=>Math.max(1,p-1))} aria-label="Página anterior">‹</button>
              <button type="button" className="outline-btn" disabled={currentListPage===totalPages} onClick={()=>setListPage(p=>Math.min(totalPages,p+1))} aria-label="Próxima página">›</button>
              <button type="button" className="outline-btn" disabled={currentListPage===totalPages} onClick={()=>setListPage(totalPages)} aria-label="Última página">»</button>
            </div>
          </div>
          </section>

        </>}

      </main>

    </div>

    {celebration > 0 && <div key={celebration}>
      <div className="sale-toast" role="status"><span className="finish-flag"><Flame className="ignition" aria-hidden="true"/></span>Venda confirmada<BadgeCheck size={18} aria-hidden="true"/></div>
      <div aria-hidden="true" className="ap-celebration">{Array.from({length:32},(_,i)=><span key={i} style={{left:`${(i*37)%100}%`,animationDelay:`${(i%7)*0.09}s`,background:['#ee364a','#ef7c86','#35e1cc','#ffc857'][i%4]}} />)}</div></div>}
    {paySale && <div className="modal-backdrop"><div className="modal" style={{maxWidth:650,padding:22}}><h2>Finalizar venda da OS</h2><p>Valor aprovado: <strong>{currency(number(paySale.amount))}</strong>. O caixa só será atualizado após a confirmação.</p>
      <label style={{display:'block',marginTop:10}}>Condição<select className="select" value={osInvoiceMode?'term':'immediate'} onChange={e=>setOsInvoiceMode(e.target.value==='term')}><option value="immediate">Recebimento imediato</option><option value="term">Faturar a prazo</option></select></label>{osInvoiceMode&&<div className="form-grid"><label>Vencimento *<input type="date" min={today()} value={osDueDate} onChange={e=>setOsDueDate(e.target.value)}/></label><label>Número da NF<input value={osInvoiceNumber} onChange={e=>setOsInvoiceNumber(e.target.value)}/></label></div>}<div className="form-grid">{!osInvoiceMode&&<label>Forma de pagamento<select className="select" value={payMethod} onChange={e=>{setPayMethod(e.target.value);setPayBrand('');setPayInstallments('1')}}><option value="pix">PIX</option><option value="cash">Dinheiro</option><option value="debit">Débito</option><option value="credit">Crédito</option></select></label>}
      {!osInvoiceMode&&['credit','debit'].includes(payMethod)&&<label>Bandeira<select className="select" value={payBrand} onChange={e=>setPayBrand(e.target.value)}><option value="">Selecione</option><option value="visa">Visa</option><option value="mastercard">Mastercard</option><option value="elo">Elo</option><option value="amex">Amex</option><option value="other">Outra</option></select></label>}
      {!osInvoiceMode&&payMethod==='credit'&&<label>Parcelas<select className="select" value={payInstallments} onChange={e=>setPayInstallments(e.target.value)}>{Array.from({length:18},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}x · {cardRates[n]??'Taxa indisponível'}%</option>)}</select></label>}</div>
      {saleItemRows.filter(i=>i.sale_id===paySale.id&&i.item_type==='product').map((i,n)=><label key={n} style={{display:'block',marginTop:12}}>Estoque de origem — {data.products.find(p=>p.id===i.product_id)?.name||'Produto'}<select className="select" value={payLocations[String(i.product_id)]||''} onChange={e=>setPayLocations(old=>({...old,[String(i.product_id)]:e.target.value}))}><option value="">Selecione estoque</option>{stockLocations.filter(l=>stockBalances.some(b=>b.location_id===l.id&&b.product_id===i.product_id&&b.quantity>=i.quantity)).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>)}
      {!osInvoiceMode&&<p style={{marginTop:15}}>Total com taxas: <strong>{currency(Math.round(number(paySale.amount)*(1+((payMethod==='credit'?Number(cardRates[Number(payInstallments)]||0):payMethod==='debit'?2.99:0)+(['elo','amex'].includes(payBrand)?1:0))/100)*100)/100)}</strong></p>}
      <div className="modal-actions"><button type="button" className="outline-btn" onClick={()=>setPaySale(null)}>Voltar</button><button type="button" className="primary-btn" disabled={saving||(!osInvoiceMode&&['credit','debit'].includes(payMethod)&&!payBrand)} onClick={()=>void (osInvoiceMode?confirmOsInvoice():confirmOsPayment())}>{saving?'Processando…':osInvoiceMode?'Faturar a prazo':'Confirmar pagamento'}</button></div></div></div>}
    {warrantyOrder && <WarrantyDialog organizationId={orgId||''} saleId={String(data.sales.find(x=>x.work_order_id===warrantyOrder.id)?.id||'')} orderId={warrantyOrder.id} customer={String(data.customers.find(c=>c.id===warrantyOrder.customer_id)?.name || 'Cliente não identificado')} vehicle={(()=>{const v=data.vehicles.find(v=>v.id===warrantyOrder.vehicle_id);return v ? [v.brand,v.model,v.plate].filter(Boolean).join(' · ') : 'Não informado'})()} technician={String(warrantyOrder.technician || '')} finishedAt={String(warrantyOrder.finished_at || '')} onClose={()=>setWarrantyOrder(null)}/>}
    {warrantySale && (() => {
      const order = data.work_orders.find(o => o.id === warrantySale.work_order_id)
      const vehicle = data.vehicles.find(v => v.id === warrantySale.vehicle_id)
      return <WarrantyDialog key={`sale-warranty-${warrantySale.id}`} organizationId={orgId||''} saleId={warrantySale.id} orderId={order?.id || ''} customer={String(data.customers.find(c=>c.id===warrantySale.customer_id)?.name || 'Cliente não identificado')} vehicle={vehicle ? [vehicle.brand,vehicle.model,vehicle.plate].filter(Boolean).join(' · ') : 'Não informado'} technician={String(order?.technician || '')} finishedAt={String(order?.finished_at || warrantySale.date || '')} onClose={()=>setWarrantySale(null)}/>
    })()}
    {saleDetails && page === 'sales' && (() => {
      const sale = data.sales.find(r => r.id === saleDetails.id) || saleDetails
      const info = installmentDetails[sale.id]
      const count = Math.max(1, Number(info?.installments || sale.installments || 1))
      const totalCents = Math.round(Number(info?.total_amount ?? sale.amount ?? 0) * 100)
      const base = Number(info?.base_amount ?? sale.amount ?? 0)
      const fee = Number(info?.fee_amount ?? 0)
      const client = data.customers.find(c => c.id === sale.customer_id)
      const vehicle = data.vehicles.find(v => v.id === sale.vehicle_id)
      const items = saleItemRows.filter(item => item.sale_id === sale.id)
      const method = ({credit_card:'Cartão de crédito',debit_card:'Cartão de débito',pix:'PIX',cash:'Dinheiro',transfer:'Transferência'} as Record<string,string>)[String(sale.method)] || String(sale.method || 'Não informado')
      const summary = `Venda: ${String(sale.description || '')}\nCliente: ${String(client?.name || 'Não informado')}\nPagamento: ${method} · ${count}x · Bandeira: ${info?.card_brand || 'Não informada'}\nValor original: ${currency(base)}\nTaxa: ${Number(info?.rate_percent || 0)}% (${currency(fee)})\nTotal: ${currency(totalCents/100)}`
      return <div className="ap-detail-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSaleDetails(null)}}>
        <aside className="ap-detail-drawer" role="dialog" aria-modal="true" aria-label="Detalhes da venda">
          <div className="ap-detail-head"><div><div className="eyebrow">AUTO PERFORMANCE / VENDAS</div><h2>Detalhes da venda</h2></div><button className="icon-btn" type="button" onClick={()=>setSaleDetails(null)} aria-label="Fechar detalhes"><X size={21}/></button></div>
          <div className="ap-detail-body">
            <div className="ap-detail-total"><span>Total cobrado</span><strong>{currency(totalCents/100)}</strong><small>{sale.status==='cancelled'?'Cancelada':'Venda registrada'} · {String(sale.date || '')}</small></div>
            <section className="ap-detail-section"><h3>Pagamento</h3><div className="ap-detail-line"><span>Forma de pagamento</span><b>{method}</b></div><div className="ap-detail-line"><span>Parcelas</span><b>{count}x</b></div><div className="ap-detail-line"><span>Bandeira</span><b>{info?.card_brand || "Não informada"}</b></div><div className="ap-detail-line"><span>Valor original</span><b>{currency(base)}</b></div><div className="ap-detail-line"><span>Taxa aplicada</span><b>{info?`${info.rate_percent}%`:'Não registrada'}</b></div><div className="ap-detail-line"><span>Acréscimo</span><b>{info?currency(fee):'Não registrado'}</b></div><div className="ap-detail-line ap-detail-emphasis"><span>Valor final</span><b>{currency(totalCents/100)}</b></div></section>
            {info && count > 1 && <section className="ap-detail-section"><h3>Divisão das parcelas</h3><p className="ap-detail-hint">Valores informativos. O recebimento é lançado integralmente na venda.</p>{Array.from({length:Math.min(count,24)},(_,i)=>{const basic=Math.floor(totalCents/count);const cents=basic+(i<totalCents%count?1:0);return <div className="ap-detail-line" key={i}><span>Parcela {String(i+1).padStart(2,'0')}/{String(count).padStart(2,'0')}</span><b>{currency(cents/100)}</b></div>})}</section>}
            <section className="ap-detail-section"><h3>Cliente e veículo</h3><div className="ap-detail-line"><span>Cliente</span><b>{String(client?.name || 'Não informado')}</b></div><div className="ap-detail-line"><span>Veículo</span><b>{String(vehicle?.plate || 'Não vinculado')}</b></div><div className="ap-detail-line"><span>Descrição</span><b>{String(sale.description || 'Venda')}</b></div></section>
            {items.length>0 && <section className="ap-detail-section"><h3>Itens da venda</h3>{items.map((item,i)=><div className="ap-detail-line" key={i}><span>{item.quantity}x {item.item_type==='product'?(data.products.find(p=>p.id===item.product_id)?.name || 'Produto'):(data.services.find(p=>p.id===item.service_id)?.name || 'Serviço')}</span><b>{currency(Number(item.unit_price)*Number(item.quantity))}</b></div>)}</section>}
            <button type="button" className="outline-btn ap-detail-copy" onClick={()=>{void navigator.clipboard.writeText(summary).then(()=>alert('Resumo copiado!')).catch(()=>alert('Não foi possível copiar o resumo.'))}}>Copiar resumo da venda</button>
          </div>
        </aside>
      </div>
    })()}
    {modal && config[page] && <div className="modal-backdrop" onMouseDown={e => { if(e.target === e.currentTarget) setModal(false) }}>
      <div className="modal record-dialog" data-record={page} role="dialog" aria-modal="true" aria-labelledby="record-title"
        onKeyDown={event => {
          if (event.key === 'Escape' && !saving) setModal(false)
          if (event.key !== 'Tab') return
          const fields = event.currentTarget.querySelectorAll<HTMLElement>('button:enabled,input:enabled:not([type=hidden]),select:enabled,textarea:enabled,a[href]')
          const first = fields[0], last = fields[fields.length-1]
          if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus() }
          if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus() }
        }}>
      <div className="modal-head"><div><div className="eyebrow">{editing ? 'EDITAR' : 'CADASTRAR'}</div><h2 id="record-title">{editing ? config[page].title : createLabel}</h2></div><button autoFocus className="icon-btn" onClick={() => setModal(false)} aria-label="Fechar"><X size={21}/></button></div><form onSubmit={e => { e.preventDefault(); save() }}>
      {page === 'sales' && !editing && <div className="quick-sale-relations">
        <h3>Cliente</h3>
        <label>Como identificar o cliente?
          <select className="select" value={form.customer_mode || 'existing'} onChange={e => setForm(old => ({ ...old, customer_mode:e.target.value, customer_id:'', vehicle_id:'', vehicle_mode:'none' }))}>
            <option value="existing">Selecionar cliente cadastrado</option>
            <option value="new">+ Cadastrar cliente nesta venda</option>
          </select>
        </label>
        {form.customer_mode === 'new' ? (saleItems.length ? quickCustomerFields : <div className="quick-sale-grid">
          <label>Nome completo *<input required value={form.new_customer_name || ''} onChange={e => setForm(old => ({ ...old, new_customer_name:e.target.value }))}/></label>
          <label>Telefone<input value={form.new_customer_phone || ''} onChange={e => setForm(old => ({ ...old, new_customer_phone:e.target.value }))}/></label>
          <label>CPF/CNPJ<input value={form.new_customer_document || ''} onChange={e => setForm(old => ({ ...old, new_customer_document:e.target.value }))}/></label>
          <label>E-mail<input type="email" value={form.new_customer_email || ''} onChange={e => setForm(old => ({ ...old, new_customer_email:e.target.value }))}/></label>
        </div>) : <label>Cliente existente
          <select className="select" value={form.customer_id || ''} onChange={e => setForm(old => ({ ...old, customer_id:e.target.value, vehicle_id:'', vehicle_mode:'none' }))}>
            <option value="">Venda de balcão / sem cliente</option>
            {data.customers.map(c => <option key={c.id} value={c.id}>{c.name} {c.phone ? `· ${c.phone}` : ''}</option>)}
          </select>
        </label>}
        <h3>Veículo</h3>
        <label>Veículo da venda
          <select className="select" value={form.vehicle_mode || 'none'} onChange={e => setForm(old => ({ ...old, vehicle_mode:e.target.value, vehicle_id:'' }))}>
            <option value="none">Venda sem veículo</option>
            {form.customer_mode !== 'new' && form.customer_id && <option value="existing">Selecionar veículo cadastrado</option>}
            <option value="new">+ Cadastrar veículo nesta venda</option>
          </select>
        </label>
        {form.vehicle_mode === 'existing' && <label>Veículo cadastrado
          <select className="select" value={form.vehicle_id || ''} onChange={e => setForm(old => ({ ...old, vehicle_id:e.target.value }))} required>
            <option value="">Selecione o veículo</option>
            {data.vehicles.filter(v => v.customer_id === form.customer_id).map(v => <option key={v.id} value={v.id}>{v.plate} · {v.brand} {v.model}</option>)}
          </select>
        </label>}
        {form.vehicle_mode === 'new' && (saleItems.length ? quickVehicleFields : <div className="quick-sale-grid">
          <label>Placa *<input required maxLength={8} value={form.new_vehicle_plate || ''} onChange={e => setForm(old => ({ ...old, new_vehicle_plate:e.target.value.toUpperCase() }))}/></label>
          <label>Marca<input value={form.new_vehicle_brand || ''} onChange={e => setForm(old => ({ ...old, new_vehicle_brand:e.target.value }))}/></label>
          <label>Modelo *<input required value={form.new_vehicle_model || ''} onChange={e => setForm(old => ({ ...old, new_vehicle_model:e.target.value }))}/></label>
          <label>Ano<input type="number" min="1900" max="2100" value={form.new_vehicle_year || ''} onChange={e => setForm(old => ({ ...old, new_vehicle_year:e.target.value }))}/></label>
        </div>)}
        <p>{saleItems.length ? 'Para vendas com itens, salve e selecione os novos cadastros antes de finalizar.' : 'Cliente e veículo novos serão cadastrados automaticamente ao finalizar a venda.'}</p>
      </div>}
      {page === 'sales' && !editing && <section className="ap-sale-items">
        <h3>Produtos e serviços da venda</h3><p>Selecione itens cadastrados. A baixa de estoque ocorre somente ao finalizar a venda.</p>
        {stockError&&<p className="ap-stock-hint">Para vendas com produtos, execute o SQL de estoque: {stockError}</p>}
        <div className="ap-sale-picker">
          <label>Tipo<select className="select" value={pickType} onChange={e=>{setPickType(e.target.value as 'product'|'service');setPickId('');setPickLocation('')}}><option value="product">Produto</option><option value="service">Serviço</option></select></label>
          <label>Item<select className="select" value={pickId} onChange={e=>{setPickId(e.target.value);setPickLocation('')}}><option value="">Selecione</option>{(pickType==='product'?data.products:data.services).map(p=><option key={p.id} value={p.id}>{p.name} · {currency(Number(p.price||0))}</option>)}</select></label>
          {pickType==='product'&&<label>Estoque de origem<select className="select" value={pickLocation} onChange={e=>setPickLocation(e.target.value)}><option value="">Selecione</option>{stockLocations.map(l=><option key={l.id} value={l.id}>{l.name} · {stockBalances.find(b=>b.location_id===l.id&&b.product_id===pickId)?.quantity??0} disponível</option>)}</select></label>}
          <label>Quantidade<input type="number" min="1" step="1" value={pickQty} onChange={e=>setPickQty(e.target.value)}/></label>
          <button type="button" className="outline-btn" onClick={()=>{
            const n=Number(pickQty);if(!pickId||!Number.isInteger(n)||n<=0){alert('Selecione um item e quantidade inteira positiva.');return}
            if(pickType==='product'){
              if(!pickLocation){alert('Selecione o estoque de origem.');return}
              const available=Number(stockBalances.find(b=>b.location_id===pickLocation&&b.product_id===pickId)?.quantity||0)
              const already=saleItems.filter(i=>i.type==='product'&&i.id===pickId&&i.location_id===pickLocation).reduce((sum,i)=>sum+i.quantity,0)
              if(already+n>available){alert(`Estoque insuficiente: ${available-already} unidade(s) disponíveis.`);return}
            }
            setSaleItems(old=>{const idx=old.findIndex(i=>i.type===pickType&&i.id===pickId&&i.location_id===(pickType==='product'?pickLocation:undefined));if(idx<0)return [...old,{type:pickType,id:pickId,quantity:n,price:Number((pickType==='product'?data.products:data.services).find(p=>p.id===pickId)?.price||0),...(pickType==='product'?{location_id:pickLocation}:{})}];return old.map((i,j)=>j===idx?{...i,quantity:i.quantity+n}:i)})
            setPickId('');setPickQty('1')
          }}>+ Adicionar item</button>
        </div>
        {saleItems.map((item,i)=><div className="ap-sale-item" key={`${item.type}-${item.id}-${item.location_id||''}`}><span>{(item.type==='product'?data.products:data.services).find(p=>p.id===item.id)?.name||'Item'} · {item.quantity} × <label style={{display:'inline-flex',alignItems:'center',gap:5}}>R$ <input aria-label="Preço unitário negociado" type="number" min="0" step="0.01" style={{width:100}} value={item.price} onChange={e=>setSaleItems(old=>old.map((v,j)=>j===i?{...v,price:Number(e.target.value)}:v))}/></label></span><strong>{currency(saleItemPrice(item))}</strong><button type="button" className="icon-btn" onClick={()=>setSaleItems(old=>old.filter((_,j)=>j!==i))} aria-label="Remover item"><Trash2 size={15}/></button></div>)}
        {saleItems.length>0&&<><div className="ap-sale-item-total"><strong>Subtotal: {currency(saleItemTotal)}</strong><label>Desconto (R$)<input type="number" min="0" max={saleItemTotal} step="0.01" value={form.discount||'0'} onChange={e=>setForm(old=>({...old,discount:e.target.value}))}/></label><strong>Total: {currency(Math.max(0,saleItemTotal-Number(form.discount||0)))}</strong></div><p>Preço negociado será registrado na venda; custo e estoque são conferidos pelo servidor. Para cliente ou veículo novo, use Salvar e selecionar antes de concluir a venda.</p></>}
        <small>Sem itens selecionados, a venda avulsa atual continua disponível.</small>
      </section>}
      {page === 'quotes' && <section className="ap-sale-items"><h3>Itens do orçamento</h3>
        <div className="form-grid"><label>Tipo<select className="select" value={form.item_type||'service'} onChange={e=>setForm(old=>({...old,item_type:e.target.value,item_id:'',unit_price:''}))}><option value="service">Serviço</option><option value="product">Produto</option></select></label>
        <label>Produto / serviço<select className="select" value={form.item_id||''} onChange={e=>{const item=(form.item_type==='product'?data.products:data.services).find(i=>i.id===e.target.value);setForm(old=>({...old,item_id:e.target.value,unit_price:item?String(item.price||0):''}))}}><option value="">Selecione</option>{(form.item_type==='product'?data.products:data.services).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
        <label>Quantidade<input type="number" min="0.01" step="any" value={form.quantity||'1'} onChange={e=>setForm(old=>({...old,quantity:e.target.value}))}/></label>
        <label>Preço unitário<input type="number" min="0" step="0.01" value={form.unit_price||'0'} onChange={e=>setForm(old=>({...old,unit_price:e.target.value}))}/></label></div>
        <button type="button" className="outline-btn" onClick={()=>{const id=form.item_id;const quantity=Number(form.quantity||1);const price=Number(form.unit_price||0);if(!id||!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(price)||price<0){alert('Selecione item, quantidade e preço válidos.');return}setQuoteItems(old=>[...old,{type:form.item_type==='product'?'product':'service',id,quantity,price}]);setForm(old=>({...old,item_id:'',quantity:'1',unit_price:''}))}}>+ Adicionar item</button>
        {quoteItems.map((i,n)=><div className="ap-sale-item" key={n}><span>{(i.type==='product'?data.products:data.services).find(x=>x.id===i.id)?.name||'Item'} · {i.quantity} × <label style={{display:'inline-flex',alignItems:'center',gap:5}}>R$ <input aria-label="Preço unitário do orçamento" type="number" min="0" step="0.01" style={{width:100}} value={i.price} onChange={e=>setQuoteItems(old=>old.map((v,j)=>j===n?{...v,price:Number(e.target.value)}:v))}/></label></span><strong>{currency(i.quantity*i.price)}</strong><button type="button" className="icon-btn" onClick={()=>setQuoteItems(old=>old.filter((_,j)=>j!==n))}><Trash2 size={15}/></button></div>)}
        <div className="ap-sale-item-total"><strong>Total: {currency(Math.max(0,quoteItems.reduce((n,i)=>n+i.quantity*i.price,0)-Number(form.discount||0)))}</strong></div>
      </section>}
      {page === 'products' && editing && <p className="ap-stock-hint">A quantidade é controlada exclusivamente em Controle de estoque. Alterações aqui não modificam o saldo.</p>}
      {page === 'expenses' && <div className="ap-expense-options"><label>Situação da despesa<select className="select" value={form.status || 'paid'} onChange={e=>setForm(old=>({...old,status:e.target.value}))}><option value="paid">Paga — movimentar o caixa</option><option value="pending">Pendente — não movimentar o caixa</option></select></label>{form.status !== 'pending' && <label>Forma de pagamento<select className="select" value={form.payment_method || 'pix'} onChange={e=>setForm(old=>({...old,payment_method:e.target.value}))}><option value="pix">PIX</option><option value="cash">Dinheiro</option><option value="debit">Débito</option><option value="credit">Crédito</option><option value="transfer">Transferência</option><option value="other">Outro</option></select></label>}</div>}
      {page === 'sales' && form.payment_condition!=='term' && ['credit','debit'].includes(form.method || '') && <div className="form-grid"><label>Bandeira do cartão <span className="required">*</span><select className="select" value={form.card_brand || ''} onChange={e=>setForm(old=>({...old,card_brand:e.target.value}))} required><option value="">Selecione a bandeira</option><option value="visa">Visa</option><option value="mastercard">Mastercard</option><option value="elo">Elo (+1 p.p.)</option><option value="amex">Amex (+1 p.p.)</option><option value="other">Outra</option></select></label></div>}
      {page === 'sales' && form.payment_condition!=='term' && ['credit','debit'].includes(form.method || '') && (()=>{const base=saleItems.length?Math.max(0,saleItemTotal-number(form.discount)):number(form.amount);const rate=(form.method==='debit'?2.99:(cardRates[Number(form.installments||1)]??0)) + (['elo','amex'].includes(form.card_brand||'')?1:0);const fee=Math.round(base*rate)/100;return <p style={{margin:'10px 0',opacity:.9}}>Taxa aplicada: <strong>{rate.toFixed(2)}%</strong> · Acréscimo: <strong>{currency(fee)}</strong> · Total previsto: <strong>{currency(Math.round((base+fee)*100)/100)}</strong></p>})()}
      {['quotes','work_orders'].includes(page) && <div className="quick-sale-relations">
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
          <button type="button" className="outline-btn" disabled={!can('customers','create') || quickSaving} onClick={()=>{setQuickCustomer(v=>!v);setQuickVehicle(false)}}>+ Novo cliente</button>
          <button type="button" className="outline-btn" disabled={!can('vehicles','create') || quickSaving || !form.customer_id} onClick={()=>{setQuickVehicle(v=>!v);setQuickCustomer(false)}}>+ Novo veículo</button>
        </div>
        {quickCustomer && quickCustomerFields}
        {quickVehicle && quickVehicleFields}
      </div>}
      {page==='sales'&&!editing&&<section className="ap-sale-items"><h3>Condição de pagamento</h3><div className="form-grid"><label>Tipo de venda<select className="select" value={form.payment_condition||'immediate'} onChange={e=>setForm(old=>({...old,payment_condition:e.target.value}))}><option value="immediate">Recebimento imediato</option><option value="term">Venda a prazo / faturada</option></select></label>{form.payment_condition==='term'&&<><label>Vencimento *<input type="date" min={today()} required value={form.due_date||''} onChange={e=>setForm(old=>({...old,due_date:e.target.value}))}/></label><label>Número da NF<input value={form.invoice_number||''} onChange={e=>setForm(old=>({...old,invoice_number:e.target.value}))}/></label></>}</div>{form.payment_condition==='term'&&<p>Venda a prazo: exige cliente cadastrado e itens. O estoque será baixado uma vez; o caixa somente após receber.</p>}</section>}
      <div className="form-grid">{config[page].fields.filter(f => !(page === 'products' && editing && f.key === 'quantity') && !(page === 'quotes' && ['item_type','item_id','quantity','unit_price'].includes(f.key)) && !(page === 'sales' && (f.key === 'customer_id' || f.key === 'vehicle_id' || (saleItems.length>0 && ['description','amount','cost'].includes(f.key)) || (f.key === 'installments' && (form.method !== 'credit'||form.payment_condition==='term')) || (f.key==='method'&&form.payment_condition==='term')))).map(f => <label key={f.key}>{f.label}{f.required && <span className="required"> *</span>}{(['vehicles','quotes','work_orders'].includes(page) && f.key === 'customer_id') ? <select className="select" value={form.customer_id || ''} onChange={e => setForm(old => ({ ...old, customer_id: e.target.value, vehicle_id: '', quote_id: '' }))}><option value="">{page === 'vehicles' ? 'Sem proprietário' : 'Selecione o cliente'}</option>{data.customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select> : (['quotes','work_orders','sales'].includes(page) && f.key === 'vehicle_id') ? <select className="select" value={form.vehicle_id || ''} onChange={e => setForm(old => ({ ...old, vehicle_id: e.target.value }))}><option value="">Sem veículo</option>{data.vehicles.filter(v => !v.customer_id || v.customer_id === form.customer_id).map(v => <option key={v.id} value={v.id}>{v.plate || v.model || v.id.slice(0,8)}</option>)}</select> : (page === 'work_orders' && f.key === 'quote_id') ? <select className="select" value={form.quote_id || ''} onChange={e => setForm(old => ({ ...old, quote_id: e.target.value }))}><option value="">Sem orçamento</option>{data.quotes.filter(q => q.status === 'approved' && q.customer_id === form.customer_id).map(q => <option key={q.id} value={q.id}>Orçamento {q.id.slice(0,8)} · {currency(number(q.amount))}</option>)}</select> : (page === 'quotes' && f.key === 'item_type') ? <select className="select" value={form.item_type || 'service'} onChange={e => setForm(old => ({ ...old, item_type: e.target.value, item_id: '', unit_price: '' }))}><option value="service">Serviço</option><option value="product">Produto</option></select> : (page === 'quotes' && f.key === 'item_id') ? <select className="select" value={form.item_id || ''} onChange={e => { const item = (form.item_type === 'product' ? data.products : data.services).find(i => i.id === e.target.value); setForm(old => ({ ...old, item_id: e.target.value, unit_price: item ? String(item.price || 0) : '' })) }}><option value="">Sem item</option>{(form.item_type === 'product' ? data.products : data.services).map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select> : (['quotes','work_orders'].includes(page) && f.key === 'status') ? <select className="select" value={form.status || (page === 'quotes' ? 'draft' : 'waiting')} onChange={e => setForm(old => ({ ...old, status: e.target.value }))}>{(page === 'quotes' ? [['draft','Rascunho'],['sent','Aguardando aprovação do cliente'],['rejected','Recusado']] : [['waiting','Aguardando'],['in_progress','Em andamento'],['finished','Concluída'],['delivered','Entregue'],['cancelled','Cancelada']]).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select> : (page === 'cash_entries' && f.key === 'kind') ? <select className="select" value={form.kind || 'income'} onChange={e => setForm(old => ({...old,kind:e.target.value}))}><option value="income">Entrada — dinheiro recebido</option><option value="expense">Saída — dinheiro pago</option></select> : (page === 'sales' && f.key === 'method') ? <select className="select" value={['pix','cash','debit','credit'].includes(form.method || '') ? form.method : form.method ? 'legacy' : ''} onChange={e => setForm(old => ({ ...old, method: e.target.value, installments: '1', card_brand: '' }))} required><option value="" disabled>Selecione a forma de pagamento</option>{form.method && !['pix','cash','debit','credit'].includes(form.method) && <option value="legacy" disabled>Anterior: {form.method} — selecione uma opção</option>}<option value="pix">PIX</option><option value="cash">Dinheiro</option><option value="debit">Cartão de débito</option><option value="credit">Cartão de crédito</option></select> : (page === 'sales' && f.key === 'installments') ? <><select className="select" value={form.installments || '1'} onChange={e => setForm(old => ({ ...old, installments: e.target.value }))}>{Array.from({ length: 18 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}x — {cardRates[n]===undefined?'taxa não configurada':cardRates[n]+'%'}</option>)}</select><small style={{ display: 'block', marginTop: 6, opacity: .8 }}>Taxa base: {cardRates[Number(form.installments||1)] ?? 'não configurada'}% · Elo/Amex: +1 p.p.</small></> : <input type={f.type || 'text'} step={f.type === 'number' ? 'any' : undefined} min={f.type === 'number' ? '0' : undefined} value={form[f.key] || ''} onChange={e => setForm(old => ({ ...old, [f.key]: e.target.value }))} required={f.required}/>}</label>)}</div><div className="modal-actions" aria-busy={saving}>
        {page === 'quotes' && <strong className="summary-value">Total {currency(Math.max(0,quoteItems.reduce((n,i)=>n+i.quantity*i.price,0)-Number(form.discount||0)))}</strong>}
        {page === 'sales' && !editing && <strong className="summary-value">Valor base {currency(saleItems.length ? Math.max(0,saleItemTotal-Number(form.discount||0)) : Number(form.amount||0))}</strong>}
        <button type="button" className="outline-btn" onClick={() => setModal(false)}>Cancelar</button><button type="submit" className="primary-btn" disabled={saving}>{saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar'}</button></div></form></div></div>}

  </div>

}

type DailyActivity = { date:string; total:number; profit:number; count:number; ticket:number }
type Metric = Exclude<keyof DailyActivity, 'date'>

function Kpi({icon:Icon,label,value,foot,tone,activity,metric}:{
  icon:typeof Activity; label:string; value:string; foot:string; tone:string
  activity?: DailyActivity[]; metric?: Metric
}) {
  return <div className="kpi-card">
    <div className="kpi-top"><span>{label}</span><span className={`kpi-icon ${tone}`}><Icon size={18}/></span></div>
    <strong>{value}</strong>
    <small>{foot}</small>
    {activity && metric && activity.length >= 3 && <Trend days={activity} metric={metric} label={label}/>}
  </div>
}

function Trend({days,metric,label}:{days:DailyActivity[];metric:Metric;label:string}) {
  const values = days.map(day => day[metric])
  const min = Math.min(...values)
  const span = Math.max(...values) - min
  const points = days.map(({date},i) => ({
    x: 4 + (Date.parse(date)-Date.parse(days[0].date))/(Date.parse(days[days.length-1].date)-Date.parse(days[0].date))*152,
    y: span ? 26 - (values[i]-min)/span*22 : 15
  }))
  const description = days.map(day => day.date.slice(5).split('-').reverse().join('/')+' · '+
    (metric === 'count' ? day.count : currency(day[metric]))).join(', ')
  return <div className="trend" title={description}>
    <svg viewBox="0 0 160 30" role="img" aria-label={label+' nos dias com vendas. '+description}>
      <polyline fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" points={points.map(p => p.x+','+p.y).join(' ')}/>
      {points.map((p,i) => <circle key={days[i].date} cx={p.x} cy={p.y} r={i===points.length-1 ? 3.5 : 2.2} fill="currentColor"/>)}
    </svg>
  </div>
}

function Pulse({icon:Icon,label,value}:{icon:typeof Activity;label:string;value:string}) { return <div className="pulse-row"><span><Icon size={17}/>{label}</span><strong>{value}</strong></div> }

function Empty({text,icon:Icon=ShoppingCart,heading='Nenhuma venda registrada'}:{
  text:string; icon?:typeof Activity; heading?:string
}) {
  return <div className="empty-state">
    <Icon size={28} aria-hidden="true"/>
    <strong>{heading}</strong>
    <p>{text}</p>
  </div>
}

export default App


function GoalDial({ percent, enabled }: { percent: number; enabled: boolean }) {
  const arc = 'M 32 136 A 96 96 0 1 1 208 136'
  const sweep = Math.min(100, Math.max(0, percent))
  return <div className="goal-dial">
    <svg viewBox="0 -10 240 166" aria-hidden="true" fill="none">
      <path d={arc} stroke="var(--line)" strokeWidth="8" strokeLinecap="round" />
      <path className="dial-value" d={arc} stroke="var(--accent)" strokeWidth="8"
        pathLength="100" strokeDasharray="100" strokeDashoffset={100 - sweep}
        opacity={enabled && percent > 0 ? 1 : 0} strokeLinecap="round" />
      {enabled && <g className="needle" transform={`rotate(${(sweep-50)*2.27} 120 98)`}>
        <path d="M115 14 L120 -1 L125 14 Z" fill="var(--ink)" stroke="var(--panel)" strokeWidth="1.5"/>
      </g>}
      {Array.from({length:31}, (_,i) => <path key={i}
        transform={`rotate(${(i-15)*7.5} 120 98)`} d={i%5 ? 'M120 15v4' : 'M120 15v10'}
        stroke="var(--secondary)" strokeWidth={i%5 ? 1 : 2} />)}
    </svg>
    <strong>{enabled ? percent.toFixed(0)+'%' : '—'}</strong>
    <small>{enabled ? 'da meta mensal' : 'Sem meta definida'}</small>
  </div>
}

function ModuleFinder({options,navigate,ask}:{ask:(text:string)=>void; options: (typeof modules)[number][]; navigate:(key:string)=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query,setQuery] = useState('')
  const normalize = (value:string) => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
  const matches = options.filter(item => normalize(item.label+' '+item.group).includes(normalize(query)))

  function open() {
    setQuery('')
    dialog.current?.showModal()
    input.current?.focus()
  }

  useEffect(() => {
    function shortcut(event:KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
      if (document.querySelector('dialog[open],.modal-backdrop,.ap-detail-overlay,.mobile-overlay,[aria-expanded=true][aria-label="Abrir minha conta"]')) return
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable]')) return
      event.preventDefault()
      open()
    }
    window.addEventListener('keydown',shortcut)
    return () => window.removeEventListener('keydown',shortcut)
  },[])

  function searchRecords() {
    dialog.current?.close()
    ask(query.trim())
  }

  function choose(key:string) {
    dialog.current?.close()
    navigate(key)
  }

  return <>
    <button className="finder-trigger" type="button" onClick={open} aria-label="Buscar módulo" aria-keyshortcuts="Control+k Meta+k">
      <Search size={16}/><span>Buscar módulo</span><kbd>Ctrl K</kbd>
    </button>
    <dialog className="finder" ref={dialog} aria-label="Buscar módulo"
      onKeyDown={event => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        event.preventDefault()
        const results = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('li button'))
        const index = results.findIndex(button => button === event.target)
        const next = index < 0 && event.key === 'ArrowUp' ? results.length-1 : index+(event.key === 'ArrowDown' ? 1 : -1)
        const target = results[next] ?? input.current
        target?.focus()
      }}>
      <div>
        <Search size={18}/>
        <input ref={input} value={query} maxLength={240} placeholder="Módulo, nome, código ou pergunta" aria-label="Nome do módulo"
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { if (matches.length) choose(matches[0].key); else searchRecords() } }}/>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Fechar busca"><X size={18}/></button>
      </div>
      <ul>
        {matches.map(({key,label,icon:Icon,group}) =>
          <li key={key}><button type="button" onClick={() => choose(key)}><Icon size={18}/>{label}<small>{group}</small></button></li>)}
        {!matches.length && <li role="status">Nenhum módulo encontrado.</li>}
      </ul>
      <button className="ai-global" onClick={searchRecords}><Search size={17}/> {query.trim()?'Pesquisar registros com Performance AI':'Abrir Performance AI'}</button>
    </dialog>
  </>
}
