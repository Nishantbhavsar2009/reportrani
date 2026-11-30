import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
await p.goto('http://localhost:4173/'); await p.click('#tabSample');
for (const id of process.argv.slice(2)) { await p.click(`.sample[data-id="${id}"]`); await p.waitForSelector('#results .card'); await p.waitForTimeout(500);
 console.log('=====',id); console.log(await p.inputValue('#ocrText')); await p.evaluate(()=>{document.getElementById('results').innerHTML='';}); }
await b.close();
