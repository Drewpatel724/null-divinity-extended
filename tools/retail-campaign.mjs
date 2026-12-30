// A player who follows the suit's text and skips the optional keepsakes.
// No imports from the simulation. G steers and the suit's own hints tell
// us when to change age, use the hands, deflect fire or let go.
export const original=[
  'The Molt','Vesper','The Tidal Refuge','The Armada','The Hollow Saint',
  'The Iris','The Exodus','The Wardens','A World in a Drop','The Orrery',
  'The Palimpsest','The Recursion','The Photon Sea','The Last Surface','The Interval'
]
export function originalInputs(chapter,state,held){
  const {task,time}=state
  const h=state.hint.replaceAll('RMB','X').replaceAll('LMB','Z')
  let focus=true,grip=false,fire=false,use=false,back=false,boost=false,fast=false,press=''
  const frozen=time==='Stasis'||time.startsWith('Stored ')
  const shift=h.match(/^([123]) /)
  if(shift)press=shift[1]
  switch(chapter){
    case 1:case 2:case 10:
      use=h.includes('Absorb')
      break
    case 3:
      fire=h.includes('Cut the cable')
      grip=/to tether|clear the rim/.test(h)||/Tow the mirror|Spin the habitat/.test(task)
      if(h.includes('Freeze the dock'))press='f'
      if(frozen&&task.startsWith('Spin'))press='f'
      if(h.includes('Refract'))press='e'
      boost=h.includes('for speed')
      break
    case 4:
      fire=!shift
      break
    case 5:
      boost=h.includes('Fly faster')
      if(/Send a sound|Call again/.test(h))press='e'
      grip=/Catch the reflected|Draw the nerve|Ease the tension/.test(task)||h.includes('take the nerve')
      break
    case 6:
      if(/Freeze the iris|Resume time/.test(h))press='f'
      break
    case 7:
      grip=/Split the fleet/.test(task)||h.includes('Take the bow')||h.includes('Keep X')
      back=/Reverse the breach|Reverse through it|Fly through$/.test(h)
      use=/Borrow the signal|Recall the fleet/.test(h)
      fire=h.includes('scar')||h.includes('sweep')
      boost=h.includes('Shift')||task==='Cross the pressure wave'
      if(/Release the fleet|Freeze before impact|Resume time/.test(h))press='f'
      break
    case 8:
      if(frozen)press='f'
      fire=true
      break
    case 9:
      fire=/Ignite the gold|Kick the sail/.test(h)
      use=/Let Ione go|Touch the surface/.test(h)
      if(/^F /.test(h))press='f'
      grip=h.includes('Raise the orbit')
      back=/Undo the pull|Rewind Ione/.test(h)
      boost=h.includes('Shift')
      fast=h.includes('Bring Ione closer')
      break
    case 11:
      if(/Lift the weight|Catch the weight/.test(h))press='x'
      if(h.startsWith('Q '))press='q'
      if(/Resume|Freeze them now/.test(h))press='f'
      if(/Absorb both|Reach out/.test(h))press='e'
      back=/rewind your echo/.test(h)||h.includes('Catch the weight')&&held.has('r')
      break
    case 12:
      if(!shift){
        if(/Pierce the mirror/.test(task)&&!frozen&&h.includes('Freeze'))press='f'
        if(/Release volley/.test(h))press='f'
        fire=!/Reflect a bolt/.test(h)
        grip=!fire
      }
      break
    case 13:
      boost=h.includes('Shift')
      if(/^F /.test(h))press='f'
      if(h.includes('Take the far clock'))press='e'
      if(h.includes('Pulse the second'))press='z'
      grip=h.includes('Hold X')
      break
    case 14:
      boost=true
      break
    case 15:
      // Leave all hand controls up. Follow the relic, then wait at the berth.
      if(!task)focus=false
      break
  }
  return {focus,grip,fire,use,back,boost,fast,press}
}
