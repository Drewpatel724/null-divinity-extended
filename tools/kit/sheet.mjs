/** Compose a contact sheet at reading size. The stills and game are read-only. */
import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const here = fileURLToPath(new URL('./', import.meta.url))
const dir = resolve(process.argv[2] || '.')
const input = await readFile(join(dir, 'START-HERE.html'), 'utf8')
const shots = JSON.parse(await readFile(join(here, 'stills.json'), 'utf8'))
const css = (await readFile(join(here, 'sheet.css'), 'utf8'))
const browser = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/chromium'})
try {
  const page = await browser.newPage({viewport:{width:1792, height:1000}, offline:true})
  const origin = 'https://index.invalid/'
  await page.route('**/*', async r => {
    const url = r.request().url()
    if (url === origin) {
      return r.fulfill({body:input.split('</style>')[0] + '</style></head><body></body></html>', contentType:'text/html'})
    }
    const photo = shots.find(s => url === origin + s.file)
    if (photo) return r.fulfill({path:join(dir, 'Stills', photo.file), contentType:'image/png'})
    await r.abort()
  })
  await page.goto(origin)
  await page.addStyleTag({content:css})
  const mark = input.match(/<svg class="titleMark"[\s\S]*?<\/svg>/)?.[0]
  assert(mark && shots.length===10)
  const layout = await page.evaluate(async ({shots,mark}) => {
    const names = ['The Second Hand','The Ocean Above','The Archive of Dead Gods','The Eater of Light','The First Morning']
    const two = n=>String(n).padStart(2,'0')
    const clock = n=>[Math.floor(n/3600), Math.floor(n/60)%60, n%60].map(two).join(':')
    document.body.innerHTML =
      '<header><div>'+mark+'<h1>The Second Hand</h1></div><div class="meta">'+
      '<div class="eyebrow">Gameplay stills</div><p>Chapters 16–20</p></div></header>'+
      '<main>'+shots.map(({file,chapter,caption,frame,description},i)=>
        '<figure><img src="'+file+'" width="832" height="468" alt="'+description+'">'+
        '<figcaption><small>'+two(i+1)+'</small><h2>'+caption+'</h2><span>'+
        names[chapter-16]+'</span><time>'+clock(frame)+'</time></figcaption></figure>').join('')+
      '</main><footer><small>In-game photography</small><span>1920 × 1080 &nbsp; / &nbsp; 60 FPS &nbsp; / &nbsp; MM:SS:FF</span></footer>'
    await Promise.all([...document.images].map(img=>img.decode()))
    await document.fonts.ready
    return [...document.querySelectorAll('figure')].map(n=>{
      const img = n.querySelector('img')
      return [img.naturalWidth,img.naturalHeight,img.offsetWidth,img.offsetHeight,n.querySelector('h2').offsetHeight,n.scrollWidth]
    })
  }, {shots,mark})
  for(const [w,h,dw,dh,lines,total] of layout){
    assert(w===1920 && h===1080 && dw===832 && dh===468 && lines<=38 && total===832)
  }
  const file = join(dir,'Still-Index.jpg')
  await page.screenshot({path:file,type:'jpeg',quality:95,fullPage:true,animations:'disabled'})
  console.log('Composed '+layout.length+' stills in '+file)
} finally {
  await browser.close()
}
