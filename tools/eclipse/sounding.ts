import type {FlightPlan} from '../../src/voyage/types'
export function openGate():FlightPlan{
  let step=0
  return {tick(g){if(step===3)g.press('KeyE');step++}}
}
export function control():FlightPlan{return {tick(){}}}

export function wristGate():FlightPlan{
  const wave=openGate()
  return {tick(g,dt){wave.tick(g,dt);g.input.inspect=true}}
}
