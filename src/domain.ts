/**
 * Domínio da demonstração "MEI em Dia + Achável" (Fox Tail).
 *
 * Tudo aqui é fictício e roda só no navegador: nenhum dado real,
 * nenhum certificado, nenhuma emissão de verdade. Valores em centavos.
 */

export type ClientKind = 'PF' | 'PJ'
export type PaymentMethod = 'Pix' | 'Cartão' | 'Dinheiro' | 'Transferência'

/** pendente = falta documento; nota-emitida = NFS-e (simulada); consolidado = PF no fechamento do mês */
export type SaleStatus = 'pendente' | 'nota-emitida' | 'consolidado'

export interface Sale {
  id: string
  description: string
  clientName: string
  clientKind: ClientKind
  amountCents: number
  payment: PaymentMethod
  dateISO: string
  status: SaleStatus
  invoiceId?: string
}

export interface Invoice {
  id: string
  saleId: string
  /** Número fictício, sempre exibido com selo de demonstração. */
  number: string
  /** Chave de acesso fictícia (44 dígitos de exemplo). */
  accessKey: string
  issuedAtISO: string
  amountCents: number
  clientName: string
  description: string
}

export interface DemoState {
  businessName: string
  /** Faturamento simulado dos meses anteriores do ano (para a barra do teto). */
  priorMonthsCents: number
  sales: Sale[]
  invoices: Invoice[]
  nextInvoiceNumber: number
}

/** Teto do MEI em 2027: R$ 110.000,00 (LC 238/2026). */
export const CEILING_2027_CENTS = 110_000_00

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Pix',
  'Cartão',
  'Dinheiro',
  'Transferência',
]

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBRL(cents: number): string {
  return brl.format(cents / 100)
}

/** Aceita "450", "450,90", "1.250,00", "R$ 80". Retorna centavos ou undefined. */
export function parseAmountToCents(raw: string): number | undefined {
  const cleaned = raw.replace(/[R$\s]/g, '')
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(cleaned)) return undefined
  const normalized = cleaned.replace(/\./g, '').replace(',', '.')
  const value = Number(normalized)
  if (!Number.isFinite(value) || value <= 0) return undefined
  return Math.round(value * 100)
}

export interface MonthSummary {
  totalCents: number
  pfCents: number
  pjCents: number
  salesCount: number
  pendingCount: number
  pendingCents: number
  invoicedCount: number
}

export function summarizeMonth(sales: readonly Sale[]): MonthSummary {
  let totalCents = 0
  let pfCents = 0
  let pjCents = 0
  let pendingCount = 0
  let pendingCents = 0
  let invoicedCount = 0
  for (const sale of sales) {
    totalCents += sale.amountCents
    if (sale.clientKind === 'PF') pfCents += sale.amountCents
    else pjCents += sale.amountCents
    if (sale.status === 'pendente') {
      pendingCount += 1
      pendingCents += sale.amountCents
    }
    if (sale.status === 'nota-emitida') invoicedCount += 1
  }
  return {
    totalCents,
    pfCents,
    pjCents,
    salesCount: sales.length,
    pendingCount,
    pendingCents,
    invoicedCount,
  }
}

export interface CeilingProgress {
  yearTotalCents: number
  remainingCents: number
  /** 0–100, limitado a 100 para a barra. */
  percent: number
  level: 'tranquilo' | 'atencao' | 'perto-do-teto'
}

export function ceilingProgress(priorMonthsCents: number, monthCents: number): CeilingProgress {
  const yearTotalCents = priorMonthsCents + monthCents
  const remainingCents = Math.max(0, CEILING_2027_CENTS - yearTotalCents)
  const rawPercent = (yearTotalCents / CEILING_2027_CENTS) * 100
  const percent = Math.min(100, Math.round(rawPercent * 10) / 10)
  let level: CeilingProgress['level'] = 'tranquilo'
  if (rawPercent >= 90) level = 'perto-do-teto'
  else if (rawPercent >= 70) level = 'atencao'
  return { yearTotalCents, remainingCents, percent, level }
}

/** Chave fictícia com formato de chave real (44 dígitos) — só para a demonstração. */
function fakeAccessKey(invoiceNumber: number): string {
  const uf = '35' // SP
  const yearMonth = '2612'
  const fakeCnpj = '00000000000191'
  const model = '55'
  const series = '001'
  const number = String(invoiceNumber).padStart(9, '0')
  const emissionType = '1'
  const randomCode = String(10_000_000 + invoiceNumber * 7919).slice(0, 8)
  const checkDigit = String(invoiceNumber % 10)
  return `${uf}${yearMonth}${fakeCnpj}${model}${series}${number}${emissionType}${randomCode}${checkDigit}`
}

export function formatAccessKey(key: string): string {
  return key.replace(/(\d{4})(?=\d)/g, '$1 ')
}

export function issueSimulatedInvoice(state: DemoState, saleId: string, now: Date): DemoState {
  const sale = state.sales.find((s) => s.id === saleId)
  if (sale === undefined || sale.status === 'nota-emitida') return state
  const number = state.nextInvoiceNumber
  const invoice: Invoice = {
    id: `inv-${number}`,
    saleId: sale.id,
    number: String(number).padStart(6, '0'),
    accessKey: fakeAccessKey(number),
    issuedAtISO: now.toISOString(),
    amountCents: sale.amountCents,
    clientName: sale.clientName,
    description: sale.description,
  }
  return {
    ...state,
    nextInvoiceNumber: number + 1,
    invoices: [invoice, ...state.invoices],
    sales: state.sales.map((s) =>
      s.id === saleId ? { ...s, status: 'nota-emitida' as const, invoiceId: invoice.id } : s,
    ),
  }
}

export function markConsolidated(state: DemoState, saleId: string): DemoState {
  return {
    ...state,
    sales: state.sales.map((s) =>
      s.id === saleId && s.status === 'pendente' ? { ...s, status: 'consolidado' as const } : s,
    ),
  }
}

export interface Reminder {
  id: string
  kind: 'das' | 'fechamento' | 'dasn' | 'certificado'
  title: string
  detail: string
  dueLabel: string
}

function formatDayMonth(date: Date): string {
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

/** Lembretes calculados a partir de hoje (datas reais, conteúdo de demonstração). */
export function buildReminders(today: Date): Reminder[] {
  const das = new Date(today.getFullYear(), today.getMonth(), 20)
  if (today.getDate() > 20) das.setMonth(das.getMonth() + 1)

  const closing = new Date(today.getFullYear(), today.getMonth() + 1, 0)

  const dasnYear = today.getMonth() > 4 ? today.getFullYear() + 1 : today.getFullYear()
  const dasn = new Date(dasnYear, 4, 31)

  return [
    {
      id: 'das',
      kind: 'das',
      title: 'Pagar o DAS do mês',
      detail: 'Guia mensal do MEI. Pague pelo app ou portal do Empreendedor.',
      dueLabel: `Vence ${formatDayMonth(das)}`,
    },
    {
      id: 'fechamento',
      kind: 'fechamento',
      title: 'Fechar o mês (vendas para pessoa física)',
      detail:
        'Confira as vendas para PF sem CNPJ: elas entram no documento consolidado do mês, sem nota uma a uma.',
      dueLabel: `Até ${formatDayMonth(closing)}`,
    },
    {
      id: 'dasn',
      kind: 'dasn',
      title: 'Declaração anual (DASN-Simei)',
      detail: 'Declaração do faturamento do ano anterior. Sem ela, o CNPJ fica pendente.',
      dueLabel: `Até 31/05/${dasn.getFullYear()}`,
    },
    {
      id: 'certificado',
      kind: 'certificado',
      title: 'Renovar o certificado A1',
      detail:
        'Na versão real, o certificado do seu CNPJ fica guardado com segurança e a gente avisa 30 dias antes de vencer.',
      dueLabel: 'Aviso 30 dias antes',
    },
  ]
}

function daysAgoISO(today: Date, days: number): string {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days)
  return date.toISOString()
}

/** Dados fictícios de demonstração — nenhum cliente real. */
function seedSales(today: Date): Sale[] {
  return [
    {
      id: 'v1',
      description: 'Manutenção preventiva mensal',
      clientName: 'Padaria Trigo Real (empresa)',
      clientKind: 'PJ',
      amountCents: 850_00,
      payment: 'Transferência',
      dateISO: daysAgoISO(today, 9),
      status: 'nota-emitida',
      invoiceId: 'inv-41',
    },
    {
      id: 'v2',
      description: 'Troca de resistência do chuveiro',
      clientName: 'Dona Cida',
      clientKind: 'PF',
      amountCents: 180_00,
      payment: 'Pix',
      dateISO: daysAgoISO(today, 7),
      status: 'consolidado',
    },
    {
      id: 'v3',
      description: 'Instalação de ventilador de teto',
      clientName: 'Seu Jorge',
      clientKind: 'PF',
      amountCents: 250_00,
      payment: 'Pix',
      dateISO: daysAgoISO(today, 5),
      status: 'pendente',
    },
    {
      id: 'v4',
      description: 'Reparo no quadro elétrico',
      clientName: 'Mercado Bom Preço (empresa)',
      clientKind: 'PJ',
      amountCents: 1_200_00,
      payment: 'Transferência',
      dateISO: daysAgoISO(today, 3),
      status: 'pendente',
    },
    {
      id: 'v5',
      description: 'Visita técnica + orçamento',
      clientName: 'Família Souza',
      clientKind: 'PF',
      amountCents: 120_00,
      payment: 'Dinheiro',
      dateISO: daysAgoISO(today, 1),
      status: 'pendente',
    },
    {
      id: 'v6',
      description: 'Contrato de manutenção — 1ª parcela',
      clientName: 'Pousada Vista Alegre (empresa)',
      clientKind: 'PJ',
      amountCents: 2_400_00,
      payment: 'Pix',
      dateISO: daysAgoISO(today, 0),
      status: 'pendente',
    },
  ]
}

export function seedState(today: Date): DemoState {
  const invoices: Invoice[] = [
    {
      id: 'inv-41',
      saleId: 'v1',
      number: '000041',
      accessKey: fakeAccessKey(41),
      issuedAtISO: daysAgoISO(today, 9),
      amountCents: 850_00,
      clientName: 'Padaria Trigo Real (empresa)',
      description: 'Manutenção preventiva mensal',
    },
  ]

  return {
    businessName: 'Zé Serviços Elétricos MEI',
    priorMonthsCents: 58_430_00,
    sales: seedSales(today),
    invoices,
    nextInvoiceNumber: 42,
  }
}
