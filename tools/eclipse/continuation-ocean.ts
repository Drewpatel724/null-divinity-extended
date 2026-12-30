import type {FlightPlan} from '../../src/voyage/types'
import type {Ocean} from '../../src/voyage/ocean/sim'
import {SOUND,PUMP,BUDS,DISC,procession} from '../../src/voyage/ocean/course'
import {V} from '../../src/math'
import {Helm,passage} from './continuation-flight'

// Skim in from the sunlit side. The adult is crossing port to starboard.
// Clear its moving sail, then sink to the booms on the other side.
const sound=passage([
  [0,-20,110,590, 15,-701,-2140],
  [3,31,34,470, -114,-692,-2300],
  [5.1,101,-31,262, -411,-432,-2212],
  [8.6,165,-37,-116, -82,-204,-2027],
  [12,156,-34,-494, 36,-113,-1810],
  [15.8,140,28,-901, -48,48,-1569],
  [17.5,119,100,-1080, -103,139,-1492],
  [19.34,107,176,-1256, -42,177,-1421],
  [20.7,126,194,-1302, 62,204,-1367],
  [21.7,124,212,-1315, 123,204,-1370],
  [22.7,105,237,-1319, 172,204,-1401],
  [23.8,74,244,-1314, 186,198,-1467],
  [24.95,36,238,-1304, 156,197,-1512],
  [26.4,-30,204,-1267, 14,147,-1490],
  [27.6,-110,147,-1275, -119,71,-1494],
  [29.35,-172,54,-1345,-131,25,-1485],
  [30.71,-183,38,-1398, -131,25,-1485]
])

// Carry the note through the bell's own axis. Arc over the top of its
// first neighbour, down to the bells at street level and up again.
const avenue=passage([
  [0,-183,38,-1398, -131,25,-1485],
  [1.43,-165,15,-1466, -110,-1,-1599],
  [2.46,-154,-12,-1542, 18,-89,-1770],
  [4.17,-37,-92,-1634, 138,-243,-1797],
  [6.14,66,-212,-1729, 161,-292,-1857],
  [7.91,178,-268,-1838, 245,-318,-1971],
  [9.64,241,-308,-1978, 172,-374,-2154],
  [11.64,176,-361,-2097, 46,-403,-2129],
  [13.79,69,-393,-2220, -83,-433,-2122],
  [15.52,-73,-366,-2149, -198,-389,-2065],
  [17.12,-96,-295,-2054, -222,-249,-2171],
  [18.87,-124,-226,-1951, -141,-124,-2260],
  [21.13,-55,-167,-1904, 47,77,-2306]
])
const breaker=passage([
  [0,-83.9,-183,-1912, 4,46,-2282],
  [2.18,-34,-143,-1874, 72,135,-2285],
  [4.73,47,-125,-1841, 131,127,-2281],
  [6.74,131,-139,-1895, 66,18,-2251],
  [8.62,193,-202,-1979, -23,-114,-2208],
  [10.08,167,-255,-2045, -18,-182,-2215]
],[47,29,18])
// A separate approach along the darker side of the breaker. Hold the
// horizontal sight line while time runs backwards, then turn back to
// meet the breaker as it comes down for the second time.
const underswell=passage([
  [0,-83.9,-183,-1912, 4,46,-2282],
  [3.28,-139,-124,-1921, 102,97,-2228],
  [6.31,-219,-169,-1973, 118,25,-2303],
  [8.78,-199,-224,-2068, 107,-115,-2233],
  [10.83,-117,-284,-2118, 91,-236,-2217],
  [11.68,-78,-296,-2134, 81,-256,-2201],
  [12.51,-44,-303,-2148, 98,-264,-2211],
  [13.26,-30,-306,-2149, 120,-260,-2223],
  [13.9,-11,-301,-2144, 136,-248,-2244],
  [15.51,59,-253,-2101, 129,-111,-2283],
  [17.94,141,-217,-2014, -48,-135,-2246],
  [19.84,167,-255,-2045, -18,-182,-2215]
],[45,29,18])
// In the eye of the breaker, fly parallel to the band of spray before
// climbing through the stationary droplets to the pump's inner race.
const still=passage([
  [0,167,-255,-2045, -18,-182,-2215],
  [1.38,112,-271,-2094, -76,-219,-2173],
  [2.88,2,-259,-2125, -148,-219,-2210],
  [3.98,-62,-224,-2156, -51,-139,-2282],
  [5.32,-59,-145,-2192, 0,-103,-2270],
  [6.47,-28,-106,-2204, 0,-103,-2270],
  [8.67,-15,-86,-2196, 0,-103,-2270]
])
const west=passage([
  [0,-16,-87,-2196, 0,-103,-2270],
  [1.41,-45,-78,-2164, -67,-117,-2311],
  [3.07,-98,-64,-2191, -157,-144,-2337],
  [4.88,-141,-77,-2231, -157,-144,-2337]
])
const draw=passage([
  [0,-139,-76,-2231, -157,-144,-2337],
  [1.72,-169,-96,-2239, -346,-121,-2510],
  [3.84,-205,-126,-2267, -496,-155,-2508],
  [6,-251,-162,-2311, -496,-155,-2508]
])
const crossing=passage([
  [0,-201,-124,-2260, -496,-155,-2508],
  [2.24,-153,-94,-2251, -617,-109,-2688],
  [4.51,-62,-61,-2228, -249,-106,-2926],
  [6.17,13,-67,-2224, 6,-56,-2960],
  [8.39,109,-99,-2226, 177,-104,-2615],
  [10.46,204,-122,-2285, 178,-122,-2384],
  [11.6,213,-140,-2310, 178,-122,-2384]
])
const cast=passage([
  [0,192.3,-115.1,-2270.7, 178,-122,-2384],
  [1.54,218,-135,-2304, 292,-23,-2679],
  [3.5,253,-162,-2335, 481,-89,-2670],
  [5.74,298,-186,-2385, 481,-89,-2670]
],[34,-13,-30])
const cradle=passage([
  [0,260.9,-167,-2342.9, 481,-89,-2670],
  [2.03,263,-221,-2437, 327,-105,-2788],
  [3.82,187,-274,-2542, 118,-269,-2668],
  [5.45,124,-269,-2595, 145,-255,-2642],
  [7.37,116,-245,-2611, 154,-254,-2640],
  [8.9,127,-234,-2609, 168,-255,-2640]
],[22,-12.6,-23])
const escort=passage([
  [0,118,-239,-2611, 160,-254,-2640],
  [1.21,99,-225,-2658, 121,-243,-2726],
  [2.76,32,-170,-2773, 89,-165,-2946],
  [4.56,-57,-154,-2832, 158,-214,-3024],
  [6.12,-120,-160,-2807, 182,-223,-2793]
])
// Take advantage of the last freeze to cross back through the two
// columns. From the light side we can see the wave peel into the vault.
const returnTide=passage([
  [0,-120,-160,-2807, 182,-223,-2793],
  [1.52,-96,-173,-2712, 37,-177,-2586],
  [3.04,-48,-205,-2561, -22,-168,-2358],
  [5.2,108,-213,-2380, 113,-130,-2230],
  [6.92,172,-204,-2212, 32,-107,-2197],
  [8.98,135,-182,-2073, -150,-62,-2342],
  [11.53,42,-166,-2042, -154,47,-2319],
  [14.73,-96,-155,-2091, -196,163,-2301],
  [16.58,-158,-158,-2184, -186,204,-2381],
  [18.23,-151,-172,-2315, -51,67,-2602],
  [20.3,-47,-183,-2501, 38,-143,-2944],
  [23.36,-56,-175,-2822, 71,-220,-3349],
  [25.91,-146,-215,-3048, 145,-233,-3311],
  [28.3,-110,-266,-3163, 111,-254,-3364]
])
const wake=passage([
  [0,-131,-253,-3143],
  [2.35,-84,-275,-3179],
  [5.45,-70,-217,-3208],
  [7.91,-193,-167,-3179],
  [10.4,-326,-156,-3134]
])

export function ocean(m:Ocean,reverse=false):FlightPlan{
  const h=new Helm(),gaze=V()
  let freeze=-1,wave=-1
  return {tick(g,dt){
    const i=h.begin(g),t=h.time,a=h.age
    if(m.fault){i.rewind=true;return}
    if(m.phase<2){
      h.fly(g,dt,sound,t,t>.35&&t<28.91,1.02)
      if(m.phase===1&&t>30.19&&m.sight>.61&&g.pos.distanceTo(SOUND)<162)i.fire=true
    }else if(m.phase===2)h.fly(g,dt,avenue,a,true,.89)
    else if(reverse&&freeze<0){
      if(wave<0)wave=t
      const b=t-wave
      h.fly(g,dt,underswell,b,true,.68)
      if(b>10.83&&b<13.3&&!g.stopped)g.press('KeyF')
      i.rewind=b>=13.3&&b<15.83
      if(b>15.83&&m.fall>=10.08){freeze=t;g.press('KeyF')}
    }else if(m.phase===3){
      h.fly(g,dt,breaker,m.fall,true,.65)
      if(!g.stopped&&m.fall>=10.08){freeze=t;g.press('KeyF')}
    }else if(m.phase<=5){
      const f=t-freeze
      h.fly(g,dt,still,f,f<5.95,.843)
      if(f>6.26&&g.pos.distanceTo(PUMP)<89&&m.phase===4)g.press('KeyE')
    }else if(m.phase===6){
      h.fly(g,dt,west,a,true,.706)
      if(g.stopped&&a>.83)g.press('KeyF')
      i.grab=a>4.1&&g.pos.distanceTo(BUDS[0])<161
    }else if(m.phase===7||m.phase===9){
      const path=m.phase===7?draw:cast
      h.fly(g,dt,path,a,false,.832)
      i.grab=!m.lock
    }else if(m.phase===8){
      h.fly(g,dt,crossing,a,true,.704)
      if(a>5.27&&g.age!==0)g.press('Digit1')
      i.grab=a>10.03&&g.pos.distanceTo(BUDS[1])<153
    }else if(m.phase===10){
      h.fly(g,dt,cradle,a,a<4.55,.87)
      if(a>6.55&&!g.stopped)g.press('KeyF')
      if(a>7.66&&g.mode===1)g.press('KeyE')
    }else if(m.phase===11){
      h.fly(g,dt,escort,a,true,.9)
      if(m.nurserySaved&&g.stopped)g.press('KeyF')
    }else if(m.phase===12){
      h.fly(g,dt,returnTide,a,true,.82)
      if(g.age!==1&&a>.83)g.press('Digit2')
      if((a<.1&&!g.stopped)||(a>7.53&&g.stopped))g.press('KeyF')
      if(a>28.45)h.reach(g,DISC,24)
    }else{
      h.look(g,dt,procession(m.approach+.154,gaze),.72)
      h.run(g,wake,a,true)
    }
  }}
}
