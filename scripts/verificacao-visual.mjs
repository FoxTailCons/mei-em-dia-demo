// Verificação visual da demo: fluxo completo em mobile + desktop, erros de console.
import { chromium } from 'playwright-core'

const exe =
  process.env.CHROME_PATH ??
  '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'

const browser = await chromium.launch({ executablePath: exe })
const errors = []

async function walk(name, viewport) {
  const page = await browser.newPage({ viewport })
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${name}: ${msg.text()}`)
  })
  page.on('pageerror', (err) => errors.push(`${name}: pageerror ${err.message}`))
  await page.goto('http://localhost:4173', { waitUntil: 'networkidle' })
  await page.screenshot({ path: `/tmp/mei-${name}-1-painel.png`, fullPage: true })

  // registrar venda PJ
  await page.getByRole('button', { name: 'Registrar uma venda' }).click()
  await page.getByLabel(/O que você vendeu/).fill('Troca de disjuntor')
  await page.getByLabel(/Nome do cliente/).fill('Clínica Vida (empresa)')
  await page.getByRole('radio', { name: /Empresa/ }).click()
  await page.getByLabel(/Valor/).fill('600,00')
  await page.screenshot({ path: `/tmp/mei-${name}-2-registrar.png`, fullPage: true })
  await page.getByRole('button', { name: 'Salvar venda' }).click()
  await page.getByText('Troca de disjuntor').waitFor()

  // emitir nota simulada
  const row = page.locator('li', { hasText: 'Troca de disjuntor' }).first()
  await row.getByRole('button', { name: 'Emitir nota' }).click()
  await page.getByRole('dialog').waitFor()
  await page.screenshot({ path: `/tmp/mei-${name}-3-confirmar.png` })
  await page.getByRole('button', { name: 'Confirmar e emitir' }).click()
  await page.getByText('Nota emitida!').waitFor({ timeout: 5000 })
  await page.screenshot({ path: `/tmp/mei-${name}-4-emitida.png` })
  await page.getByRole('button', { name: 'Voltar ao painel' }).click()

  const pending = await page.getByText(/venda\(s\) sem documento/).textContent()
  await page.screenshot({ path: `/tmp/mei-${name}-5-painel-depois.png`, fullPage: true })

  // notas + lembretes
  await page.getByRole('button', { name: /Notas/ }).click()
  await page.getByText(/NFS-e nº 000042/).waitFor()
  await page.screenshot({ path: `/tmp/mei-${name}-6-notas.png`, fullPage: true })
  await page.getByRole('button', { name: /Lembretes/ }).click()
  await page.getByText('Pagar o DAS do mês').waitFor()
  await page.screenshot({ path: `/tmp/mei-${name}-7-lembretes.png`, fullPage: true })

  console.log(`${name}: pendências após emitir = "${pending?.trim()}"`)
  await page.close()
}

await walk('mobile', { width: 390, height: 844 })
await walk('desktop', { width: 1280, height: 800 })
await browser.close()
console.log(errors.length === 0 ? 'CONSOLE: sem erros' : `CONSOLE ERROS:\n${errors.join('\n')}`)
