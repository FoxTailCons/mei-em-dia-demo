import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  CEILING_2027_CENTS,
  PAYMENT_METHODS,
  buildReminders,
  ceilingProgress,
  formatAccessKey,
  formatBRL,
  issueSimulatedInvoice,
  markConsolidated,
  parseAmountToCents,
  seedState,
  summarizeMonth,
} from './domain'
import type { ClientKind, DemoState, Invoice, PaymentMethod, Sale } from './domain'
import { EmitModal } from './EmitModal'

const STORAGE_KEY = 'mei-em-dia-demo-v1'

type Tab = 'painel' | 'registrar' | 'notas' | 'lembretes'

function isDemoState(value: unknown): value is DemoState {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    typeof record['businessName'] === 'string' &&
    typeof record['priorMonthsCents'] === 'number' &&
    Array.isArray(record['sales']) &&
    Array.isArray(record['invoices']) &&
    typeof record['nextInvoiceNumber'] === 'number'
  )
}

function loadInitialState(): DemoState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw)
      if (isDemoState(parsed)) return parsed
    }
  } catch {
    // sessionStorage indisponível: segue com a semente em memória
  }
  return seedState(new Date())
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

const STATUS_LABEL: Record<Sale['status'], string> = {
  pendente: 'Falta documento',
  'nota-emitida': 'Nota emitida',
  consolidado: 'No fechamento do mês',
}

export function App(): React.JSX.Element {
  const [state, setState] = useState<DemoState>(loadInitialState)
  const [tab, setTab] = useState<Tab>('painel')
  const [emitSale, setEmitSale] = useState<Sale | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // sem persistência, a demo continua em memória
    }
  }, [state])

  useEffect(() => {
    if (toast === null) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const summary = useMemo(() => summarizeMonth(state.sales), [state.sales])
  const ceiling = useMemo(
    () => ceilingProgress(state.priorMonthsCents, summary.totalCents),
    [state.priorMonthsCents, summary.totalCents],
  )
  const monthName = new Date().toLocaleDateString('pt-BR', { month: 'long' })

  function handleAddSale(sale: Sale): void {
    setState((prev) => ({ ...prev, sales: [sale, ...prev.sales] }))
    setTab('painel')
    setToast(
      sale.clientKind === 'PJ'
        ? 'Venda registrada. Quando quiser, emita a nota em um toque.'
        : 'Venda registrada. Ela entra no fechamento do mês.',
    )
  }

  function handleIssued(saleId: string): Invoice | undefined {
    const next = issueSimulatedInvoice(state, saleId, new Date())
    setState(next)
    return next.invoices[0]
  }

  function handleConsolidate(saleId: string): void {
    setState((prev) => markConsolidated(prev, saleId))
    setToast('Pronto: venda no fechamento do mês, sem nota uma a uma.')
  }

  function handleReset(): void {
    setState(seedState(new Date()))
    setTab('painel')
    setToast('Demonstração reiniciada com dados de exemplo.')
  }

  return (
    <div className="app">
      <header className="header">
        <img className="header-logo" src="/logo-fox-tail.svg" alt="Fox Tail Consultoria" />
        <div className="header-text">
          <p className="header-title">MEI em Dia + Achável</p>
          <p className="header-sub">{state.businessName}</p>
        </div>
        <span className="demo-badge">Demonstração</span>
      </header>

      <main className="main">
        {tab === 'painel' && (
          <Panel
            monthName={monthName}
            summary={summary}
            ceiling={ceiling}
            sales={state.sales}
            onEmit={setEmitSale}
            onConsolidate={handleConsolidate}
            onGoRegister={() => setTab('registrar')}
          />
        )}
        {tab === 'registrar' && <RegisterForm onAdd={handleAddSale} />}
        {tab === 'notas' && (
          <NotesAndHistory
            invoices={state.invoices}
            sales={state.sales}
            onEmit={setEmitSale}
            onConsolidate={handleConsolidate}
          />
        )}
        {tab === 'lembretes' && <Reminders onReset={handleReset} />}
      </main>

      <nav className="tabbar" aria-label="Navegação principal">
        <TabButton tab="painel" current={tab} onSelect={setTab} label="Painel" icon="▦" />
        <TabButton tab="registrar" current={tab} onSelect={setTab} label="Registrar" icon="＋" />
        <TabButton tab="notas" current={tab} onSelect={setTab} label="Notas" icon="▤" />
        <TabButton tab="lembretes" current={tab} onSelect={setTab} label="Lembretes" icon="◔" />
      </nav>

      {emitSale !== null && (
        <EmitModal
          sale={emitSale}
          onClose={() => setEmitSale(null)}
          onIssue={() => handleIssued(emitSale.id)}
        />
      )}

      {toast !== null && emitSale === null && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  )
}

interface TabButtonProps {
  tab: Tab
  current: Tab
  label: string
  icon: string
  onSelect: (tab: Tab) => void
}

function TabButton({ tab, current, label, icon, onSelect }: TabButtonProps): React.JSX.Element {
  const active = tab === current
  return (
    <button
      type="button"
      className={active ? 'tab-button tab-button-active' : 'tab-button'}
      aria-current={active ? 'page' : undefined}
      onClick={() => onSelect(tab)}
    >
      <span className="tab-icon" aria-hidden="true">
        {icon}
      </span>
      {label}
    </button>
  )
}

interface PanelProps {
  monthName: string
  summary: ReturnType<typeof summarizeMonth>
  ceiling: ReturnType<typeof ceilingProgress>
  sales: readonly Sale[]
  onEmit: (sale: Sale) => void
  onConsolidate: (saleId: string) => void
  onGoRegister: () => void
}

function Panel({
  monthName,
  summary,
  ceiling,
  sales,
  onEmit,
  onConsolidate,
  onGoRegister,
}: PanelProps): React.JSX.Element {
  const pending = sales.filter((s) => s.status === 'pendente')
  const pfPercent =
    summary.totalCents === 0 ? 0 : Math.round((summary.pfCents / summary.totalCents) * 100)

  return (
    <section aria-label="Painel do mês">
      <div className="card card-hero">
        <p className="card-label">Você faturou em {monthName}</p>
        <p className="hero-value">{formatBRL(summary.totalCents)}</p>
        <p className="card-note">
          {summary.salesCount} vendas registradas · {summary.invoicedCount} nota(s) emitida(s)
        </p>
        <div
          className="split-bar"
          role="img"
          aria-label={`Pessoa física ${pfPercent}%, empresa ${100 - pfPercent}%`}
        >
          <div className="split-pf" style={{ width: `${pfPercent}%` }} />
          <div className="split-pj" style={{ width: `${100 - pfPercent}%` }} />
        </div>
        <div className="split-legend">
          <span>
            <span className="dot dot-pf" aria-hidden="true" /> Pessoa física{' '}
            {formatBRL(summary.pfCents)}
          </span>
          <span>
            <span className="dot dot-pj" aria-hidden="true" /> Empresa {formatBRL(summary.pjCents)}
          </span>
        </div>
      </div>

      <CeilingCard ceiling={ceiling} />

      {pending.length > 0 ? (
        <div className="card card-alert">
          <h2>
            {pending.length} venda(s) sem documento · {formatBRL(summary.pendingCents)}
          </h2>
          <p className="card-note">
            Empresa precisa de nota. Pessoa física entra no fechamento do mês, sem nota uma a uma.
          </p>
          <ul className="sale-list">
            {pending.map((sale) => (
              <SaleRow
                key={sale.id}
                sale={sale}
                onEmit={onEmit}
                onConsolidate={onConsolidate}
              />
            ))}
          </ul>
        </div>
      ) : (
        <div className="card card-ok">
          <h2>Tudo documentado ✓</h2>
          <p className="card-note">Nenhuma venda esperando documento neste mês.</p>
        </div>
      )}

      <button type="button" className="button button-primary button-block" onClick={onGoRegister}>
        Registrar uma venda
      </button>
    </section>
  )
}

const LEVEL_LABEL: Record<ReturnType<typeof ceilingProgress>['level'], string> = {
  tranquilo: 'Tranquilo',
  atencao: 'Atenção',
  'perto-do-teto': 'Perto do teto',
}

function CeilingCard({ ceiling }: { ceiling: ReturnType<typeof ceilingProgress> }): React.JSX.Element {
  return (
  <div className="card">
    <div className="card-head">
      <h2>Teto do MEI em 2027</h2>
      <span className={`level level-${ceiling.level}`}>
        {LEVEL_LABEL[ceiling.level]}
      </span>
    </div>
    <div
      className="progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ceiling.percent)}
      aria-label="Uso do teto anual do MEI"
    >
      <div
        className={`progress-fill progress-${ceiling.level}`}
        style={{ width: `${ceiling.percent}%` }}
      />
    </div>
    <p className="card-note">
      {formatBRL(ceiling.yearTotalCents)} de {formatBRL(CEILING_2027_CENTS)} no ano (
      {String(ceiling.percent).replace('.', ',')}%). Ainda faltam{' '}
      <strong>{formatBRL(ceiling.remainingCents)}</strong> para o teto.
    </p>
  </div>
  )
}

interface SaleRowProps {
  sale: Sale
  onEmit: (sale: Sale) => void
  onConsolidate: (saleId: string) => void
}

function SaleRow({ sale, onEmit, onConsolidate }: SaleRowProps): React.JSX.Element {
  return (
    <li className="sale-row">
      <div className="sale-info">
        <p className="sale-desc">{sale.description}</p>
        <p className="sale-meta">
          {sale.clientName} · {sale.clientKind === 'PJ' ? 'Empresa' : 'Pessoa física'} ·{' '}
          {formatDate(sale.dateISO)} · {sale.payment}
        </p>
        <p className={`sale-status status-${sale.status}`}>{STATUS_LABEL[sale.status]}</p>
      </div>
      <div className="sale-side">
        <p className="sale-value">{formatBRL(sale.amountCents)}</p>
        {sale.status === 'pendente' &&
          (sale.clientKind === 'PJ' ? (
            <button type="button" className="button button-small" onClick={() => onEmit(sale)}>
              Emitir nota
            </button>
          ) : (
            <button
              type="button"
              className="button button-small button-ghost"
              onClick={() => onConsolidate(sale.id)}
            >
              Fechar no mês
            </button>
          ))}
      </div>
    </li>
  )
}

interface TextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  error: string | undefined
  inputMode?: 'decimal'
}

function TextField({ label, value, onChange, placeholder, error, inputMode }: TextFieldProps): React.JSX.Element {
  return (
    <label className="field">
      <span>{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} autoComplete="off" />
      {error !== undefined && <span className="field-error">{error}</span>}
    </label>
  )
}

const CLIENT_KIND_OPTIONS: readonly { kind: ClientKind; label: string; hint: string }[] = [
  { kind: 'PF', label: 'Pessoa física', hint: 'Pessoa física sem CNPJ entra no fechamento do mês, sem nota uma a uma.' },
  { kind: 'PJ', label: 'Empresa (CNPJ)', hint: 'Empresa precisa de nota fiscal — você emite aqui em um toque.' },
]

function ClientKindField({ value, onChange }: { value: ClientKind; onChange: (kind: ClientKind) => void }): React.JSX.Element {
  const hint = CLIENT_KIND_OPTIONS.find((o) => o.kind === value)?.hint
  return (
    <fieldset className="field">
      <legend>O cliente é…</legend>
      <div className="segmented" role="radiogroup" aria-label="Tipo de cliente">
        {CLIENT_KIND_OPTIONS.map((option) => (
          <button key={option.kind} type="button" role="radio" aria-checked={value === option.kind} className={value === option.kind ? 'segment segment-active' : 'segment'} onClick={() => onChange(option.kind)}>
            {option.label}
          </button>
        ))}
      </div>
      <span className="field-hint">{hint}</span>
    </fieldset>
  )
}

interface RegisterFormProps {
  onAdd: (sale: Sale) => void
}

function RegisterForm({ onAdd }: RegisterFormProps): React.JSX.Element {
  const [description, setDescription] = useState('')
  const [clientName, setClientName] = useState('')
  const [clientKind, setClientKind] = useState<ClientKind>('PF')
  const [amount, setAmount] = useState('')
  const [payment, setPayment] = useState<PaymentMethod>('Pix')
  const [errors, setErrors] = useState<Record<string, string>>({})

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (description.trim().length < 3) nextErrors['description'] = 'Descreva o serviço ou produto.'
    if (clientName.trim().length < 2) nextErrors['clientName'] = 'Informe o nome do cliente.'
    const amountCents = parseAmountToCents(amount)
    if (amountCents === undefined) nextErrors['amount'] = 'Informe um valor válido, ex.: 450,00.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0 || amountCents === undefined) return

    onAdd({
      id: `v-${Date.now()}`,
      description: description.trim(),
      clientName: clientName.trim(),
      clientKind,
      amountCents,
      payment,
      dateISO: new Date().toISOString(),
      status: 'pendente',
    })
  }

  return (
    <section aria-label="Registrar venda">
      <h2 className="section-title">Registrar venda</h2>
      <p className="section-note">
        Registre na correria, em segundos. O documento a gente resolve depois, com calma.
      </p>
      <form className="card form" onSubmit={handleSubmit} noValidate>
        <TextField label="O que você vendeu ou fez?" value={description} onChange={setDescription} placeholder="Ex.: instalação de chuveiro" error={errors['description']} />

        <TextField label="Nome do cliente" value={clientName} onChange={setClientName} placeholder="Ex.: Dona Cida ou Mercado Bom Preço" error={errors['clientName']} />

        <ClientKindField value={clientKind} onChange={setClientKind} />

        <TextField label="Valor (R$)" value={amount} onChange={setAmount} placeholder="450,00" error={errors['amount']} inputMode="decimal" />

        <label className="field">
          <span>Como pagou?</span>
          <select value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </label>

        <button type="submit" className="button button-primary button-block">
          Salvar venda
        </button>
      </form>
    </section>
  )
}

interface NotesProps {
  invoices: readonly Invoice[]
  sales: readonly Sale[]
  onEmit: (sale: Sale) => void
  onConsolidate: (saleId: string) => void
}

function NotesAndHistory({ invoices, sales, onEmit, onConsolidate }: NotesProps): React.JSX.Element {
  return (
    <section aria-label="Notas e histórico">
      <h2 className="section-title">Notas emitidas</h2>
      {invoices.length === 0 ? (
        <p className="section-note">Nenhuma nota emitida ainda nesta demonstração.</p>
      ) : (
        <ul className="invoice-list">
          {invoices.map((invoice) => (
            <li key={invoice.id} className="card invoice-card">
              <div className="card-head">
                <h3>NFS-e nº {invoice.number}</h3>
                <span className="demo-badge">Demonstração</span>
              </div>
              <p className="sale-desc">{invoice.description}</p>
              <p className="sale-meta">
                {invoice.clientName} · {formatDate(invoice.issuedAtISO)}
              </p>
              <p className="invoice-value">{formatBRL(invoice.amountCents)}</p>
              <p className="access-key">Chave de exemplo: {formatAccessKey(invoice.accessKey)}</p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="section-title">Histórico de vendas do mês</h2>
      <div className="card">
        <ul className="sale-list">
          {sales.map((sale) => (
            <SaleRow key={sale.id} sale={sale} onEmit={onEmit} onConsolidate={onConsolidate} />
          ))}
        </ul>
      </div>
    </section>
  )
}

function Reminders({ onReset }: { onReset: () => void }): React.JSX.Element {
  const reminders = useMemo(() => buildReminders(new Date()), [])
  return (
    <section aria-label="Lembretes">
      <h2 className="section-title">Lembretes</h2>
      <p className="section-note">A gente avisa antes. Você não precisa guardar data na cabeça.</p>
      <ul className="reminder-list">
        {reminders.map((reminder) => (
          <li key={reminder.id} className="card reminder-card">
            <div className="card-head">
              <h3>{reminder.title}</h3>
              <span className="due-badge">{reminder.dueLabel}</span>
            </div>
            <p className="card-note">{reminder.detail}</p>
          </li>
        ))}
      </ul>

      <div className="card">
        <h3>Sobre esta demonstração</h3>
        <p className="card-note">
          Dados fictícios, sem login e sem emissão real. Na versão de verdade, a nota sai direto
          daqui pela API oficial da NFS-e, com o certificado A1 do seu CNPJ guardado com
          segurança — e sua ficha no Google e seu Instagram arrumados pela Fox Tail.
        </p>
        <button type="button" className="button button-ghost" onClick={onReset}>
          Reiniciar demonstração
        </button>
      </div>
    </section>
  )
}
