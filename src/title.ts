import {icon,titleMark} from './icons'
import {previewFlights,previewID} from './chapters'
import type {Manifest} from './voyage/route'
import type {Continuation} from './voyage/types'

const encounters:Record<Continuation|'penumbra',string>={
  second:'Stop the harbour clock. Wave back to a child.',
  ocean:'Freeze a wave above the city.',
  archive:'Repair a lost ship across three eras.',
  eater:'Sling a shard around a moon.',
  morning:'Carry the last light home.',
  penumbra:'Power a lifeboat with a black hole’s spin.'
}

// Keep the selector, shortcuts and landing links on one list. Penumbra
// has no chapter number and remains independent of campaign history.
export function titleFlights(route:Manifest,query:string){
  const link=previewID(query)
  const flights=previewFlights(route).map(({id,title},i)=>({
    id,title,number:id==='penumbra'?'':String(16+i),
    description:encounters[id as keyof typeof encounters]
  }))
  return {flights,linked:flights.find(f=>f.id===link)?.id}
}

export function titleScreen(){
  return `
    <div id="entry">
      <h1 class="identity">${titleMark()}</h1>
      <div class="launches">
        <button id="enter">
          <span>Begin campaign<small id="campaignLength"></small></span>
          <kbd aria-hidden="true" id="campaignKey">Enter</kbd>
        </button>
        <button id="preview" hidden aria-keyshortcuts="Y" aria-describedby="saveNotice">
          <span><span id="previewAction">Play extended</span>
            <small><span id="previewNumber"></span><span id="previewTitle"></span></small>
          </span>
          <kbd aria-hidden="true" id="previewKey">Y</kbd>
        </button>
      </div>
      <div id="shortcuts" hidden>
        <button id="browse" aria-haspopup="dialog" aria-keyshortcuts="O">
          ${icon('orbit')} Showcases <kbd aria-hidden="true" id="browseKey">O</kbd>
        </button>
        <button id="penumbra" hidden aria-keyshortcuts="U" aria-describedby="saveNotice">
          ${icon('penumbra')} Fly Penumbra <kbd aria-hidden="true" id="penumbraKey">U</kbd>
        </button>
        <button id="from16" hidden aria-describedby="saveNotice">${icon('stasis')} Play extended</button>
      </div>
      <p id="saveNotice" hidden>Only campaign flights save progress.</p>
    </div>
    <button id="continue" hidden></button>`
}

export function showcaseRows(flights:ReturnType<typeof titleFlights>['flights']){
  return flights.map(({id,title,number,description})=>`
    <button type="button" data-flight="${id}">
      <span class="flightIndex">${number||icon('penumbra')}</span>
      <span>${title}<small>${description}</small></span>
      ${icon('depart')}
    </button>`).join('')
}
