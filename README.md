# MEI em Dia + Achável — demonstração Fox Tail

MVP demonstrável do pacote MEI 2027 (desenho em
`~/workspace/goals/fox-tail-plano-2027-constru-o-de-m-quina/files/pacote-mei-fiscal-2027.md`).

**É demonstração:** front-only, dados fictícios em memória/sessionStorage,
sem login, sem backend, sem emissão real de nota, nenhum dado real,
nenhum certificado, nenhuma senha. Toda nota exibida leva selo
"Demonstração" e chave de exemplo.

## Rodar

```bash
npm install
npm run dev        # desenvolvimento (Vite)
npm test           # testes (Vitest): domínio + fluxo completo
npm run typecheck  # TypeScript strict
npm run build      # build de produção em dist/
npm run preview    # servir o build
```

Verificação visual automatizada (mobile + desktop, fluxo inteiro,
erros de console) — requer o preview rodando e um Chromium do Playwright:

```bash
npm run build && npx vite preview --port 4173 &
node scripts/verificacao-visual.mjs
```

## O que a demo mostra

- **Painel:** faturamento do mês, divisão pessoa física × empresa,
  barra do teto do MEI em 2027 (R$ 110 mil) com distância restante e
  nível (tranquilo/atenção/perto do teto), vendas sem documento com
  ação direta.
- **Registrar:** venda rápida (descrição, cliente, PF/PJ, valor,
  pagamento) com validação em pt-BR e explicação da diferença PF × PJ.
- **Emissão simulada:** venda para empresa → conferir dados → confirmar
  → "nota emitida" fictícia com número e chave de exemplo. Venda para
  pessoa física → fechamento/consolidado do mês, sem nota uma a uma.
- **Notas:** notas emitidas (demonstração) + histórico de vendas do mês.
- **Lembretes:** DAS (dia 20), fechamento do mês, DASN-Simei (31/05) e
  renovação do certificado A1 — datas calculadas a partir de hoje.
- Botão "Reiniciar demonstração" volta aos dados de exemplo.

Stack: React 19 + TypeScript strict + Vite. Sem biblioteca de rotas ou
de estado — abas por estado, lógica pura em `src/domain.ts` (testável),
persistência só em `sessionStorage`.

## Para virar produto real (fora desta demo)

1. Backend multi-tenant (contas, login, banco, backup) e hospedagem.
2. Emissão real via API oficial da NFS-e nacional (Produção Restrita
   primeiro), com DPS assinada pelo certificado A1 do MEI.
3. Cofre de certificado no servidor (secret manager, criptografia,
   log de uso, revogação) — senha gov.br nunca guardada.
4. NF-e/NFC-e de comércio via SEFAZ, se o piloto pedir.
5. Guarda e exportação de XML/PDF (5 anos) e saída limpa do cliente.
6. Implantação acompanhada: ficha Google, Instagram, avaliações e
   Muse do cliente configurada (serviço, não código desta demo).

## Deploy

Ainda **não publicado**. Passo pendente de aprovação do Wilquer:
criar repositório (sugestão: conta FoxTailCons, repo `mei-em-dia-demo`)
e serviço estático no Render apontando para ele (build `npm run build`,
publish `dist/`), no mesmo padrão das outras demos front-only.
Nenhum serviço pago é necessário para a demo.
