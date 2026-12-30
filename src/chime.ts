// Free decay of an impact on the skiff, window or switch. These are
// damped, inharmonic modes of shell and glass, with a slightly split pair
// on the wide bell. Time is measured from the moment of physical contact.
const modes=[
  // Hz, amplitude, time to -60 dB
  [[1613,.42,.137],[2357,.19,.18],[3442,.14,.073],[5937,.22,.068],[7238,.08,.04]],
  [[1373,.51,1.16],[1381,.28,.952],[3086,.206,.78],[5127,.139,.41],[7280,.091,.263],[8635,.118,.16]],
  [[734,.552,1.93],[736.1,.324,1.66],[1627,.262,.92],[2896,.139,.88],[4029,.096,.45],[6717,.089,.25]],
  // The soft contact switch in the glove and the brighter lamp relay
  // are answered on either side of the rescue tug's double glazing.
  [[471,.42,.069],[1376,.31,.085],[2282,.21,.024],[5112,.28,.041]],
  [[997,.46,.197],[1806,.182,.147],[3591,.24,.099],[6158,.136,.061]],
  // Knuckle on a sealed viewport. Most energy lives in the low modes.
  [[214,.55,.13],[351,.38,.091],[894,.334,.05],[1713,.173,.04],[2950,.113,.034]],
  // The bolt stop and steel shutter.
  [[156,.39,.22],[384,.481,.34],[1139,.122,.121],[1927,.16,.186],[4547,.163,.13]]
]
export const caseStrike=(part:number,rate:number)=>{
  const body=modes[part]
  const out=new Float32Array(Math.ceil(Math.max(...body.map(([, ,decay])=>decay))*rate))
  for(const [frequency,gain,decay] of body){
    if(frequency>.48*rate)continue
    const theta=2*Math.PI*frequency/rate
    const release=Math.exp(-Math.log(1000)/(decay*rate))
    const a=2*Math.cos(theta)*release,b=release*release
    let y=0,z=-gain*Math.sin(theta)/release
    for(let i=0;i<out.length;i++){
      const value=a*y-b*z
      z=y;y=value
      out[i]+=value
    }
  }
  const n=out.length
  for(let i=0;i<n;i++)out[i]*=.55*Math.min(1,i/(rate*.00148),(n-1-i)/(rate*.012))
  return out
}
