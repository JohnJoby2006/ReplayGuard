import {flowSelectors} from './trace.js'
import {valid,fields,isField,idOf,cases,makeCode} from './core.js'
export const frameworks={playwright:['Playwright','spec.ts'],cypress:['Cypress','cy.js'],selenium:['Selenium','py'],puppeteer:['Puppeteer','mjs']}
export function traceCode(s){
 if(!valid(s)||!s.trace)throw Error('Invalid trace')
 if(s.audit){
   const sample=s.audit.source==='sample'
   return `import { test, expect } from '@playwright/test';

// Point this at a public page you may test. No address is saved in the report.
test('${idOf(s)} · rendered page checks', async ({ page }) => {
  const url = process.env.REPLAY_TEST_URL${sample?" || 'http://127.0.0.1:4173/sample.html'":""};
  test.skip(!url, 'Set REPLAY_TEST_URL to your authorized page.');
  const errors: string[] = [];
  page.on('pageerror', () => errors.push('JavaScript error'));
  page.on('crash', () => errors.push('Page crash'));
  const response = await page.goto(url!, { waitUntil: 'domcontentloaded' });
  expect(response?.ok(), 'Page should return a successful response').toBeTruthy();
  await expect.soft(page).toHaveTitle(/\\S/);
  await expect.soft(page.locator('html')).toHaveAttribute('lang', /\\S/);
  await expect.soft(page.locator('meta[name="viewport" i]').first()).toHaveAttribute('content', /\\S/);
  await expect.soft(page.locator('h1').first()).toBeAttached();
  await expect.soft(page.locator('img:not([alt])')).toHaveCount(0);
  expect(errors).toEqual([]);
});
`
 }
 const controls=s.events.map(({key,pos},i)=>{
   if(!['input','click','submit'].includes(key))return ''
   if(key==='submit')return '  // Verify the expected result of the preceding form action.'
   const locator=pos===undefined?`page.getByTestId('step-${i}')`:`page.locator('${flowSelectors[key]}').nth(${pos})`
   return key==='click'?`  await ${locator}.click();`:`  await ${locator}.fill(process.env.RG_FIELD_${i} || 'synthetic');`
 }).filter(Boolean).join('\n')
 return `import { test, expect } from '@playwright/test';

// Review every control index and any step-* placeholders before enabling.
// Use only an isolated, non-charging test instance. Inputs are synthetic.
test('${idOf(s)} · ${cases[s.scenario].title}', async ({page}) => {
  const url = process.env.REPLAY_TEST_URL;
  test.skip(!url || process.env.REPLAY_ACTIONS_REVIEWED !== '1', 'Review actions and set REPLAY_TEST_URL and REPLAY_ACTIONS_REVIEWED=1.');
  const failures: string[] = [];
  page.on('pageerror', () => failures.push('script'));
  page.on('crash', () => failures.push('crash'));
  page.on('response', r => { if (r.status() >= 400) failures.push('http'); });
  await page.goto(url!);
${controls}
  // Add a page-specific assertion for the intended end state.
  await expect(page.locator('body')).toBeVisible();
  expect(failures).toEqual([]);
});
`
}
export function compile(s,mode='reproduce',framework='playwright',useFallback=false){
 if(!valid(s))throw Error('Invalid session')
 if(s.trace)return traceCode(s)
 const fake=s.events.filter(e=>isField(e.key)).map(e=>[e.key,fields[e.key].fake])
 const goal=cases[mode==='regression'?'success':s.scenario]
 const url='http://127.0.0.1:4173/checkout.html?scenario='+s.scenario
 const sel=k=>'[data-testid="'+k+'"]'
 if(framework==='playwright'){
  const code=makeCode(s,mode)
  return useFallback?code.replace("page.getByTestId('pay')","page.getByRole('button', { name: /^Pay / })"):code
 }
 if(framework==='cypress')return `it('${idOf(s)} · ${mode}', () => {
  cy.visit('${url}')
${fake.map(([k,v])=>`  cy.get('${sel(k)}').type('${v}')`).join('\n')}
  cy.get('${sel('pay')}').click()
  cy.get('${sel('result')}').should('have.attr', 'data-status', '${goal.status}')
  cy.get('${sel('result')}').should('have.text', '${goal.message}')
})
`
 if(framework==='puppeteer')return `import puppeteer from 'puppeteer'
import assert from 'node:assert/strict'
const browser = await puppeteer.launch()
try {
  const page = await browser.newPage()
  await page.goto('${url}')
${fake.map(([k,v])=>`  await page.type('${sel(k)}','${v}')`).join('\n')}
  await page.click('${sel('pay')}')
  await page.waitForSelector('${sel('result')}[data-status]')
  const result = await page.$eval('${sel('result')}', el => [el.dataset.status, el.textContent])
  assert.deepEqual(result, ['${goal.status}', '${goal.message}'])
} finally {
  await browser.close()
}
`
 if(framework==='selenium')return `from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait

with webdriver.Chrome() as browser:
    browser.implicitly_wait(3)
    browser.get('${url}')
${fake.map(([k,v])=>`    browser.find_element(By.CSS_SELECTOR, '${sel(k)}').send_keys('${v}')`).join('\n')}
    browser.find_element(By.CSS_SELECTOR, '${sel('pay')}').click()
    result = browser.find_element(By.CSS_SELECTOR, '${sel('result')}')
    WebDriverWait(browser, 5).until(lambda _: result.get_attribute('data-status') == '${goal.status}')
    assert result.text == '${goal.message}'
`
 throw Error('Unknown target')
}
export async function minimize(steps,run,goal){
 let current=steps.slice(),checks=1
 if(await run(current)!==goal)throw Error('The starting path did not reproduce the failure.')
 for(let i=0;i<current.length;){
   const trial=current.filter((_,n)=>n!==i)
   checks++
   if(await run(trial)===goal)current=trial
   else i++
 }
 return {steps:current,checks}
}
