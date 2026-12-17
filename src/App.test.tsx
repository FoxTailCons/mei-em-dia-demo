import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from './App'

beforeEach(() => {
  sessionStorage.clear()
})

describe('fluxo da demonstração', () => {
  it('painel mostra mês, PF × PJ e teto 2027', () => {
    render(<App />)
    expect(screen.getByText(/Você faturou em/)).toBeInTheDocument()
    expect(screen.getByText('Teto do MEI em 2027')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(screen.getByText(/4 venda\(s\) sem documento/)).toBeInTheDocument()
  })

  it('registrar venda PJ, emitir nota simulada e painel atualiza', async () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Registrar uma venda' }))
    fireEvent.change(screen.getByLabelText(/O que você vendeu/), {
      target: { value: 'Troca de disjuntor' },
    })
    fireEvent.change(screen.getByLabelText(/Nome do cliente/), {
      target: { value: 'Clínica Vida (empresa)' },
    })
    fireEvent.click(screen.getByRole('radio', { name: /Empresa/ }))
    fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: '600,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar venda' }))

    // voltou ao painel com a venda pendente
    expect(await screen.findByText('Troca de disjuntor')).toBeInTheDocument()
    expect(screen.getByText(/5 venda\(s\) sem documento/)).toBeInTheDocument()

    // emite a nota da venda nova
    const row = screen.getByText('Troca de disjuntor').closest('li')
    if (row === null) throw new Error('linha da venda não encontrada')
    fireEvent.click(within(row).getByRole('button', { name: 'Emitir nota' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/nenhuma nota de verdade/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar e emitir' }))

    expect(
      await screen.findByText('Nota emitida!', undefined, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByText(/NFS-e nº 000042/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao painel' }))

    // pendências caem de 5 para 4
    expect(await screen.findByText(/4 venda\(s\) sem documento/)).toBeInTheDocument()
  })

  it('venda PF fecha no consolidado sem nota', async () => {
    render(<App />)
    const row = screen.getByText('Instalação de ventilador de teto').closest('li')
    if (row === null) throw new Error('linha da venda não encontrada')
    fireEvent.click(within(row).getByRole('button', { name: 'Fechar no mês' }))
    expect(await screen.findByText(/3 venda\(s\) sem documento/)).toBeInTheDocument()
  })

  it('valida formulário vazio em pt-BR', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Registrar uma venda' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar venda' }))
    expect(screen.getByText('Descreva o serviço ou produto.')).toBeInTheDocument()
    expect(screen.getByText(/Informe um valor válido/)).toBeInTheDocument()
  })
})
