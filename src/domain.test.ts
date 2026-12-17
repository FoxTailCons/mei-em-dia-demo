import { describe, expect, it } from 'vitest'
import {
  CEILING_2027_CENTS,
  buildReminders,
  ceilingProgress,
  formatBRL,
  issueSimulatedInvoice,
  markConsolidated,
  parseAmountToCents,
  seedState,
  summarizeMonth,
} from './domain'

const today = new Date(2026, 11, 17) // 17/12/2026

describe('parseAmountToCents', () => {
  it('aceita formatos comuns em pt-BR', () => {
    expect(parseAmountToCents('450')).toBe(450_00)
    expect(parseAmountToCents('450,90')).toBe(450_90)
    expect(parseAmountToCents('1.250,00')).toBe(1_250_00)
    expect(parseAmountToCents('R$ 80')).toBe(80_00)
  })

  it('rejeita inválidos e zero', () => {
    expect(parseAmountToCents('')).toBeUndefined()
    expect(parseAmountToCents('abc')).toBeUndefined()
    expect(parseAmountToCents('0')).toBeUndefined()
    expect(parseAmountToCents('-50')).toBeUndefined()
  })
})

describe('resumo do mês e teto 2027', () => {
  it('soma PF × PJ e pendências da semente', () => {
    const state = seedState(today)
    const summary = summarizeMonth(state.sales)
    expect(summary.totalCents).toBe(5_000_00)
    expect(summary.pfCents).toBe(550_00)
    expect(summary.pjCents).toBe(4_450_00)
    expect(summary.pendingCount).toBe(4)
    expect(summary.invoicedCount).toBe(1)
  })

  it('calcula distância do teto de R$ 110 mil', () => {
    const progress = ceilingProgress(58_430_00, 5_000_00)
    expect(progress.yearTotalCents).toBe(63_430_00)
    expect(progress.remainingCents).toBe(CEILING_2027_CENTS - 63_430_00)
    expect(progress.percent).toBeCloseTo(57.7, 1)
    expect(progress.level).toBe('tranquilo')
  })

  it('alerta perto do teto', () => {
    expect(ceilingProgress(100_000_00, 5_000_00).level).toBe('perto-do-teto')
    expect(ceilingProgress(120_000_00, 0).remainingCents).toBe(0)
    expect(ceilingProgress(120_000_00, 0).percent).toBe(100)
  })
})

describe('emissão simulada', () => {
  it('emite nota fictícia e marca a venda', () => {
    const state = seedState(today)
    const next = issueSimulatedInvoice(state, 'v4', today)
    const sale = next.sales.find((s) => s.id === 'v4')
    expect(sale?.status).toBe('nota-emitida')
    expect(next.invoices[0]?.number).toBe('000042')
    expect(next.invoices[0]?.accessKey).toHaveLength(44)
    expect(next.nextInvoiceNumber).toBe(43)
    // estado original intacto (imutável)
    expect(state.sales.find((s) => s.id === 'v4')?.status).toBe('pendente')
  })

  it('não emite duas vezes a mesma venda', () => {
    const state = seedState(today)
    const once = issueSimulatedInvoice(state, 'v4', today)
    const twice = issueSimulatedInvoice(once, 'v4', today)
    expect(twice.invoices).toHaveLength(once.invoices.length)
  })

  it('PF vai para o consolidado do mês', () => {
    const state = seedState(today)
    const next = markConsolidated(state, 'v3')
    expect(next.sales.find((s) => s.id === 'v3')?.status).toBe('consolidado')
  })
})

describe('lembretes', () => {
  it('DAS vence dia 20 e fechamento no último dia do mês', () => {
    const reminders = buildReminders(today)
    expect(reminders.find((r) => r.kind === 'das')?.dueLabel).toBe('Vence 20/12')
    expect(reminders.find((r) => r.kind === 'fechamento')?.dueLabel).toBe('Até 31/12')
    expect(reminders.find((r) => r.kind === 'dasn')?.dueLabel).toBe('Até 31/05/2027')
  })

  it('depois do dia 20, DAS cai para o mês seguinte', () => {
    const reminders = buildReminders(new Date(2026, 11, 21))
    expect(reminders.find((r) => r.kind === 'das')?.dueLabel).toBe('Vence 20/01')
  })
})

describe('formatação', () => {
  it('formata reais', () => {
    expect(formatBRL(1_250_00)).toContain('1.250,00')
  })
})
