// Drawn as monoline instrument engravings, including the custom wordmark.
const paths={
  visor:'<path d="M6 5.7h12c2.25 0 3.7 1.6 3.8 3.9l.3 4.8c.2 3.5-3.7 5.3-6.2 3.4L13.8 16c-1.3-1.2-2.3-1.3-3.6 0l-2.1 1.8c-2.5 1.9-6.4.1-6.2-3.4l.3-4.8C2.3 7.3 3.7 5.7 6 5.7Z"/><circle cx="7.5" cy="11.5" r="1.7"/><circle cx="16.5" cy="11.5" r="1.7"/>',
  audio:'<path d="M3 10v4m4-8v12M12 3v18m5-14v10m4-7v4"/>',
  muted:'<path d="M3 11v2m4-5v8m5-10v12m4-9 6 6m0-6-6 6"/>',
  keys:'<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.3M8.4 9h.3m3.2 0h.3m3.2 0h.3M19 9h.3M5 12h.3m3.1 0h.3m3.2 0h.3m3.2 0h.3m3.3 0h.3M8 15.3h8" stroke-width="1.7"/>',
  fullscreen:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  minimize:'<path d="M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  settings:'<path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  penumbra:'<g transform="rotate(-17 12 12)"><circle cx="12" cy="12" r="6.5"/><path d="M1 12q4 0 6-2a7 7 0 0 1 10 0q2 2 6 2M1 12q11 2 22 0" stroke-width="1.25"/></g>',
  depart:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  mouse:'<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>',
  focus:'<circle cx="12" cy="12" r="6"/><path d="M12 1v7m0 8v7M1 12h7m8 0h7"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  fracture:'<path d="m13.3 1-9 13 6-1-1 10 10-14-7 2z"/>',
  grip:'<path d="M9.4 2 4 5 2 11l3 7 5 3M15 3l5 4 2 6-3 6-5 3M6 10l6-4 6 4-1 6-6 2-4-4zM12 10v4m-2-2h4"/>',
  stasis:'<circle cx="12" cy="12" r="8.7"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4m-13-3v6m4-6v6"/>',
  beam:'<path d="M2 16 20 3l-8 16 1-8zM4 20l5-5m-2 6 3-3M2 18l5-3"/>',
  accelerate:'<path d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/>',
  reverse:'<path d="M21 5l-9 7 9 7zM12 5l-9 7 9 7z"/>',
  boost:'<path d="m4 13 8-8 8 8M4 20l8-8 8 8"/>',
  energy:'<path d="m12 2 8 10-8 10-8-10z"/><circle cx="12" cy="12" r="3"/>',
  up:'<path d="m4 15 8-8 8 8"/>',
  down:'<path d="m4 9 8 8 8-8"/>',
  sight:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/>',
  orbit:'<circle cx="12" cy="12" r="7"/><ellipse transform="rotate(-35 12 12)" cx="12" cy="12" rx="12" ry="3"/><path d="m12 2-1.5 10 1.5 10 1.5-10z"/>'
}
export type Icon=keyof typeof paths
export const icon=(name:Icon)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>'

const glyphs:Record<string,[string,number]>={
  N:['M0 21V1h.7L25 21h.7V1',26],
  U:['M0 1v14.5Q0 21 5.5 21h14Q25 21 25 15.5V1',25],
  L:['M0 1v20h22',22],
  D:['M0 1h15Q26 1 26 11Q26 21 15 21H0V9',26],
  E:['M22 1H0V21h22M0 11h17',22],
  X:['M0 1l24 20M24 1 0 21',24],
  I:['M0 1v20',0],
  V:['M0 1l13.5 20h.5L27.5 1',28],
  T:['M0 1h26M13 7v14',26],
  Y:['M0 1l12.7 11.7L25.5 1M12.7 12.7V21',26],
  '/':['M0 25 13-3',9]
}
export function titleMark(){
  let x=3,str=''
  for(const v of 'NULL//DIVINITY'){
    if(v==='D')x+=9.1
    const [d,width]=glyphs[v]
    str+='<path transform="translate('+x+' 6)" d="'+d+'" '+(v==='/'?'stroke="var(--cyan)" stroke-width="3.7"':'')+'/>'
    x+=width+(v==='/'?2.45:10.7)
  }
  // The boot screen shares the mark, so both lines must work before fonts load.
  const width=x-7
  let subtitle='',offset=0
  for(const letter of 'EXTENDED'){
    const [d,advance]=glyphs[letter]
    subtitle+='<path transform="translate('+offset+')" d="'+d+'"/>'
    offset+=advance+15
  }
  const start=(width-(offset-15)*.53)/2
  return '<svg class="titleMark" role="img" aria-label="NULL//DIVINITY — EXTENDED" viewBox="0 0 '+width+' 58" fill="none" stroke="currentColor" stroke-width="2.76" stroke-linecap="square">'+str+
    '<g stroke="#ffda9f"><path stroke-width=".7" opacity=".67" d="M25 48H95m194 0h70"/>'+
    '<path fill="#ffda9f" stroke="none" d="m95 46 2 2-2 2-2-2zM289 46l2 2-2 2-2-2z"/>'+
    '<g transform="translate('+start+' 42) scale(.53)">'+subtitle+'</g></g></svg>'
}
