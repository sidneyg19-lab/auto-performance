
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import './InventoryPanel.css'

type Product = {
  id: string
  name?: string
  label?: string
  title?: string
  sku?: string
  price?: number
  quantity?: number
  minimum?: number
  cost?: number
}

type Location = {
  id: string
  name: string
  active: boolean
}

type Balance = {
  location_id: string
  product_id: string
  quantity: number
}

type Movement = {
  id: string
  location_id: string
  product_id: string
  quantity_delta: number
  reason: string
  created_at: string
}

export default function InventoryPanel({
  orgId,
  products,
  onUpdated
}: {
  orgId: string
  products: Product[]
  onUpdated: () => void
}) {
  const [tab, setTab] = useState<'stocks' | 'moves' | 'batch'>('stocks')
  const [locations, setLocations] = useState<Location[]>([])
  const [balances, setBalances] = useState<Balance[]>([])
  const [movements, setMovements] = useState<Movement[]>([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const [batchLocation, setBatchLocation] = useState('')
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [ready, setReady] = useState(false)
  const movingRef = useRef(false)

  const [name, setName] = useState('')
  const [product, setProduct] = useState('')
  const [location, setLocation] = useState('')
  const [destination, setDestination] = useState('')
  const [qty, setQty] = useState('1')
  const [reason, setReason] = useState('entry')

  const productName = (p: Product) =>
    String(p.label || p.name || p.title || '').trim() ||
    `Produto ${p.id.slice(0, 8)}`

  const label = (id: string) => {
    const p = products.find(item => item.id === id)
    return p ? productName(p) : `Produto ${id.slice(0, 8)}`
  }

  const load = useCallback(async () => {
    setReady(false)
    const [l, b, m] = await Promise.all([
      supabase
        .from('ap_stock_locations')
        .select('*')
        .eq('organization_id', orgId)
        .order('name'),

      supabase
        .from('ap_stock_balances')
        .select('*')
        .eq('organization_id', orgId),

      supabase
        .from('ap_stock_movements')
        .select('*')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })
        .limit(100)
    ])

    const e = l.error || b.error || m.error

    if (e) {
      setError('Erro ao carregar o estoque: ' + e.message)
      return
    }

    setLocations(l.data || [])
    setBalances(b.data || [])
    setMovements(m.data || [])
    setReady(true)
  }, [orgId])

  useEffect(() => {
    void load()
  }, [load])

  async function createLocation() {
    if (!name.trim() || loading) return

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const { error: e } = await supabase.rpc(
        'ap_stock_create_location',
        {
          p_org: orgId,
          p_name: name.trim()
        }
      )

      if (e) throw e

      setName('')
      await load()
      setSuccess('Local de estoque criado com sucesso!')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível criar o estoque.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function move() {
    if (movingRef.current) return

    const n = Number(qty)

    if (
      !product ||
      !location ||
      !Number.isFinite(n) ||
      n <= 0
    ) {
      setError('Selecione produto, estoque e quantidade válida.')
      setSuccess('')
      return
    }

    if (
      reason === 'transfer' &&
      (!destination || destination === location)
    ) {
      setError(
        'Selecione um estoque de destino diferente da origem.'
      )
      setSuccess('')
      return
    }

    movingRef.current = true
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const { error: e } = await supabase.rpc(
        'ap_stock_adjust',
        {
          p_org: orgId,
          p_product: product,
          p_location: location,
          p_delta: reason === 'entry' ? n : -n,
          p_reason: reason,
          p_destination:
            reason === 'transfer' ? destination : null
        }
      )

      if (e) throw e

      await load()

      const operationName =
        reason === 'entry'
          ? 'Entrada'
          : reason === 'exit'
            ? 'Saída'
            : reason === 'transfer'
              ? 'Transferência'
              : 'Ajuste'

      setSuccess(
        `${operationName} de ${n} unidade(s) registrada com sucesso!`
      )

      setQty('1')

      // Atualiza os indicadores do painel sem recarregar
      // a página inteira.
      onUpdated()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível registrar a movimentação.'
      )
    } finally {
      movingRef.current = false
      setLoading(false)
    }
  }

  const current = (id: string) => Number(balances.find(b => b.product_id === id && b.location_id === batchLocation)?.quantity ?? 0)
  const items = products.filter(p => (counts[p.id] ?? '').trim() !== '').map(p => ({
    product_id: p.id, expected: current(p.id), quantity: Number(counts[p.id])
  }))
  const valid = items.length > 0 && items.every(i => Number.isFinite(i.quantity) && i.quantity >= 0)
  async function saveBatch() {
    if (movingRef.current || loading || !ready || !batchLocation || !valid) return
    if (!window.confirm(`Confirmar inventário de ${items.length} produto(s)? Campos vazios não serão alterados.`)) return
    movingRef.current = true
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const { error: e } = await supabase.rpc('ap_stock_inventory_batch', {
        p_org: orgId, p_location: batchLocation, p_items: items
      })
      if (e) throw e
      setCounts({})
      setSuccess('Inventário registrado com sucesso!')
      await load()
      onUpdated()
    } catch (err) {
      setError((err as { message?: string })?.message || 'Falha ao registrar inventário. Nenhum lançamento parcial é permitido.')
    } finally {
      movingRef.current = false
      setLoading(false)
    }
  }

  const total = (id: string) =>
    balances
      .filter(b => b.product_id === id)
      .reduce((a, b) => a + Number(b.quantity), 0)

  const movementNames: Record<string, string> = {
    inventory_count: 'Inventário físico',
    entry: 'Entrada',
    exit: 'Saída',
    transfer_in: 'Transferência recebida',
    transfer_out: 'Transferência enviada',
    sale: 'Venda',
    sale_reversal: 'Estorno de venda',
    adjustment: 'Ajuste',
    opening_balance: 'Saldo inicial',
    purchase: 'Compra',
    return: 'Devolução',
    transfer: 'Transferência'
  }

  return (
    <section className="panel ap-inventory" aria-busy={loading}>
      <div className="panel-head">
        <div>
          <h3>Locais e movimentações</h3>
          <p>Acompanhe os saldos por local e o histórico de movimentações</p>
        </div>
      </div>

      <div className="ap-inventory-tabs">
        <button
          type="button"
          aria-pressed={tab === 'stocks'} className={tab === 'stocks' ? 'active' : ''}
          onClick={() => setTab('stocks')}
        >
          Estoques e saldos
        </button>

        <button
          type="button"
          aria-pressed={tab === 'moves'} className={tab === 'moves' ? 'active' : ''}
          onClick={() => setTab('moves')}
        >
          Movimentações
        </button>
        <button type="button" aria-pressed={tab === 'batch'} className={tab === 'batch' ? 'active' : ''} onClick={() => setTab('batch')} disabled={loading}>Inventário em lote</button>
      </div>

      {error && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            borderRadius: 10,
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: 'var(--positive)'
          }}
        >
          ✓ {success}
        </div>
      )}

      {tab === 'stocks' ? (
        <>
          <div className="ap-inventory-grid">
            <label>
              Novo local de estoque
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ex.: Depósito, Loja, Prateleira A"
              />
            </label>

            <button
              type="button"
              className="primary-btn"
              disabled={loading || !name.trim()}
              onClick={createLocation}
            >
              {loading ? 'Processando...' : 'Criar estoque'}
            </button>
          </div>

          <h4>Entrada, saída ou transferência</h4>

          <div className="ap-inventory-grid">
            <label>
              Produto
              <select
                className="select"
                value={product}
                onChange={e => setProduct(e.target.value)}
              >
                <option value="">Selecione</option>

                {products.map(p => (
                  <option key={p.id} value={p.id}>
                    {productName(p)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Estoque de origem
              <select
                className="select"
                value={location}
                onChange={e => setLocation(e.target.value)}
              >
                <option value="">Selecione</option>

                {locations
                  .filter(l => l.active)
                  .map(l => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
              </select>
            </label>

            <label>
              Operação
              <select
                className="select"
                value={reason}
                onChange={e => setReason(e.target.value)}
              >
                <option value="entry">Entrada</option>
                <option value="exit">Saída</option>
                <option value="transfer">Transferência</option>
                <option value="adjustment">Ajuste negativo</option>
              </select>
            </label>

            <label>
              Quantidade
              <input
                type="number"
                min="0.001"
                step="0.001"
                value={qty}
                onChange={e => setQty(e.target.value)}
              />
            </label>

            {reason === 'transfer' && (
              <label>
                Destino
                <select
                  className="select"
                  value={destination}
                  onChange={e => setDestination(e.target.value)}
                >
                  <option value="">Selecione</option>

                  {locations
                    .filter(
                      l => l.active && l.id !== location
                    )
                    .map(l => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>

          <button
            type="button"
            className="primary-btn"
            disabled={
              loading ||
              !product ||
              !location ||
              (reason === 'transfer' && !destination)
            }
            onClick={move}
          >
            {loading
              ? 'Processando movimentação...'
              : 'Confirmar movimentação'}
          </button>
          <div className="ap-stock-table">
            <table>
              <thead>
                <tr>
                  <th>Produto</th>
                  {locations.map(l => (
                    <th key={l.id}>{l.name}</th>
                  ))}
                  <th>Total</th>
                  <th>Mínimo</th>
                  <th>Situação</th>
                </tr>
              </thead>

              <tbody>
                {products.map(p => (
                  <tr key={p.id}>
                    <td>{productName(p)}</td>

                    {locations.map(l => (
                      <td key={l.id}>
                        {balances.find(
                          b =>
                            b.product_id === p.id &&
                            b.location_id === l.id
                        )?.quantity ?? 0}
                      </td>
                    ))}

                    <td>{total(p.id)}</td>
                    <td>{p.minimum ?? 0}</td>
                    <td><span className="state-tag" data-state={total(p.id) <= 0 ? "empty" : Number(p.minimum || 0) > 0 && total(p.id) <= Number(p.minimum) ? "low" : "normal"}>{total(p.id) <= 0 ? 'Sem estoque' : Number(p.minimum || 0) > 0 && total(p.id) <= Number(p.minimum) ? 'Estoque baixo' : 'Normal'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </>
      ) : tab === 'batch' ? (
        <>
          <h4>Inventário físico em lote</h4>
          <p>Informe o saldo real por produto. Campos vazios mantêm o saldo; zero zera o saldo.</p>
          <div className="ap-inventory-grid">
            <label>Local de estoque<select className="select" value={batchLocation} disabled={loading} onChange={e => { if (items.length && !window.confirm('Descartar quantidades preenchidas?')) return; setBatchLocation(e.target.value); setCounts({}) }}>
              <option value="">Selecione</option>{locations.filter(l => l.active).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></label>
            <label>Pesquisar produto<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Nome ou SKU" /></label>
          </div>
          <div className="ap-stock-table"><table><thead><tr><th>Produto</th><th>SKU</th><th>Saldo atual</th><th>Saldo real</th><th>Diferença</th></tr></thead><tbody>
            {products.filter(p => `${productName(p)} ${p.sku || ''}`.toLowerCase().includes(search.toLowerCase())).map(p => <tr key={p.id}>
              <td>{productName(p)}</td><td>{p.sku || '—'}</td><td>{batchLocation ? current(p.id) : '—'}</td>
              <td><input className="ap-count-input" aria-label={`Saldo real de ${productName(p)}`} type="number" min="0" step="any" disabled={!batchLocation || loading || !ready} value={counts[p.id] ?? ''} onChange={e => setCounts(old => ({ ...old, [p.id]: e.target.value }))}/></td>
              <td>{batchLocation && (counts[p.id] ?? '') !== '' ? Number(counts[p.id]) - current(p.id) : '—'}</td>
            </tr>)}
          </tbody></table></div>
          <p>{items.length} produto(s) preenchido(s), inclusive os ocultos pela pesquisa.</p>
          <button type="button" className="primary-btn" disabled={loading || !ready || !batchLocation || !valid} onClick={saveBatch}>{loading ? 'Processando...' : 'Salvar inventário em lote'}</button>
          <button type="button" disabled={loading} onClick={() => { if (window.confirm('Limpar quantidades preenchidas?')) setCounts({}) }}>Limpar preenchimento</button>
        </>
      ) : (
        <div className="ap-stock-table">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Produto</th>
                <th>Estoque</th>
                <th>Motivo</th>
                <th>Quantidade</th>
              </tr>
            </thead>

            <tbody>
              {movements.length === 0 && <tr><td colSpan={5}>Nenhuma movimentação registrada.</td></tr>}
              {movements.map(m => (
                <tr key={m.id}>
                  <td>
                    {new Date(m.created_at).toLocaleString('pt-BR')}
                  </td>

                  <td>{label(m.product_id)}</td>

                  <td>
                    {locations.find(
                      l => l.id === m.location_id
                    )?.name || '—'}
                  </td>

                  <td>
                    {movementNames[m.reason] || m.reason}
                  </td>

                  <td
                    style={{
                      color:
                        m.quantity_delta > 0
                          ? 'var(--positive)'
                          : 'var(--accent)'
                    }}
                  >
                    {m.quantity_delta > 0 ? '+' : ''}
                    {m.quantity_delta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
