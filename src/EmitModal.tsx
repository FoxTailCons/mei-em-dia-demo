import { useEffect, useRef, useState } from 'react'
import { formatAccessKey, formatBRL } from './domain'
import type { Invoice, Sale } from './domain'

interface EmitModalProps {
  sale: Sale
  onClose: () => void
  onIssue: () => Invoice | undefined
}

type EmitStep = 'confirm' | 'processing' | 'done'

export function EmitModal({ sale, onClose, onIssue }: EmitModalProps): React.JSX.Element {
  const [step, setStep] = useState<EmitStep>('confirm')
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    confirmRef.current?.focus()
  }, [])

  function handleConfirm(): void {
    setStep('processing')
    setTimeout(() => {
      const issued = onIssue()
      setInvoice(issued ?? null)
      setStep('done')
    }, 800)
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Emitir nota fiscal (demonstração)"
        onClick={(e) => e.stopPropagation()}
      >
        {step === 'confirm' && (
          <ConfirmStep sale={sale} confirmRef={confirmRef} onClose={onClose} onConfirm={handleConfirm} />
        )}

        {step === 'processing' && (
          <div className="processing" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p>Emitindo nota (demonstração)…</p>
          </div>
        )}

        {step === 'done' && invoice !== null && <DoneStep invoice={invoice} onClose={onClose} />}
      </div>
    </div>
  )
}

interface ConfirmStepProps {
  sale: Sale
  confirmRef: React.RefObject<HTMLButtonElement | null>
  onClose: () => void
  onConfirm: () => void
}

function ConfirmStep({ sale, confirmRef, onClose, onConfirm }: ConfirmStepProps): React.JSX.Element {
  return (
    <>
      <h2>Emitir nota para esta venda?</h2>
      <dl className="confirm-list">
        <div>
          <dt>Cliente</dt>
          <dd>{sale.clientName}</dd>
        </div>
        <div>
          <dt>Serviço</dt>
          <dd>{sale.description}</dd>
        </div>
        <div>
          <dt>Valor</dt>
          <dd>{formatBRL(sale.amountCents)}</dd>
        </div>
      </dl>
      <p className="card-note">
        Confira os dados: na versão real, é você quem confirma antes de emitir, com o
        certificado do seu CNPJ. Aqui é só demonstração — nenhuma nota de verdade é gerada.
      </p>
      <div className="modal-actions">
        <button type="button" className="button button-ghost" onClick={onClose}>
          Agora não
        </button>
        <button
          type="button"
          ref={confirmRef}
          className="button button-primary"
          onClick={onConfirm}
        >
          Confirmar e emitir
        </button>
      </div>
    </>
  )
}

function DoneStep({ invoice, onClose }: { invoice: Invoice; onClose: () => void }): React.JSX.Element {
  return (
    <>
      <div className="done-head">
        <span className="done-check" aria-hidden="true">
          ✓
        </span>
        <h2>Nota emitida!</h2>
        <span className="demo-badge">Demonstração</span>
      </div>
      <dl className="confirm-list">
        <div>
          <dt>Número</dt>
          <dd>NFS-e nº {invoice.number}</dd>
        </div>
        <div>
          <dt>Cliente</dt>
          <dd>{invoice.clientName}</dd>
        </div>
        <div>
          <dt>Valor</dt>
          <dd>{formatBRL(invoice.amountCents)}</dd>
        </div>
        <div>
          <dt>Chave de exemplo</dt>
          <dd className="access-key">{formatAccessKey(invoice.accessKey)}</dd>
        </div>
      </dl>
      <p className="card-note">
        Na versão real, o PDF e o XML ficam guardados para você baixar quando precisar — e
        a venda já sai da lista de pendências.
      </p>
      <div className="modal-actions">
        <button type="button" className="button button-primary button-block" onClick={onClose}>
          Voltar ao painel
        </button>
      </div>
    </>
  )
}
