import type { Group, ShaderMaterial, Vector3, PerspectiveCamera, WebGLRenderer } from 'three'
import type {LaunchPose} from '../launch-route'
import type { Game } from '../game'
import type { Age } from '../math'
import type { Shared } from '../sky'
import type { Effects } from '../fx'

export const continuation=['second','ocean','archive','eater','morning'] as const
export type Continuation=typeof continuation[number]
export type Realm = Continuation | 'pelagos' | 'shoal' | 'parallax' | 'pellicle' | 'vespers' | 'umbra' | 'penumbra'
export type Hotkey = 'E'|'Fire'|'Grip'|'G'|'Boost'|'F'|'R'|'T'|'Q'|'1'|'2'|'3'|'Move'|'Look'|'Ascend'|'Descend'
export interface Mission {
  readonly id: Realm
  readonly title: string
  // Number, zero-based. The pilot can use a more detailed internal field.
  phase: number
  // Set when stem reaches its payoff. Supervisor returns player after 3s.
  complete: boolean
  readonly lastOrbit?:boolean
  readonly lensDrive?: number
  readonly watchTime?: number | null
  readonly harbourTime?: number
  readonly asterTime?: number
  readonly asterPose?:LaunchPose
  readonly greeting?:number
  readonly dialEpoch?:number
  readonly distinct?:boolean
  readonly response?:number
  readonly rest?:number
  readonly keepTime?: boolean
  readonly silence?: boolean
  readonly rescued?: number
  readonly paperBird?: boolean
  readonly transmission?: number | null
  // World-space point for bearing, range and G-follow. Keep valid throughout.
  readonly objective: Vector3
  // Distance the G-autopilot should stop short of the point.
  readonly targetRadius: number
  // Shown unobtrusively by the existing HUD. Set hint according to distance etc.
  readonly task: string // up to ~36 characters, describes goal
  readonly hint: string // concise contextual instruction, e.g. "Hold [Grip] to tether"
  readonly requiredAge?: Age | null // for HUD, does not gate actions for you
  readonly progress?: number | null // optional 0–1 slim bar
  readonly hideBearing?: boolean // The pilot is engaged in close work at another point of interest.
  readonly hostile?: boolean // render hostile marker
  // Called with g.pos/vel/yaw/pitch already reset, yaw=0 looks down -Z.
  start(g: Game): void
  // Only true input edges. Mouse0/KeyZ normalized to Mouse0, Mouse2/KeyX to Mouse2.
  // F and shifts applied by supervisor first, then forwarded. No actions outside mission.
  press(g: Game, key: string): void
  // dt is player time, max .01. w is signed chapter time step, 0 in stasis,
  // positive normally / in fast-forward, negative in reverse up to ~5s history.
  // Own any local reversal effects. No other collisions or forces here except flight.
  step(g: Game, dt: number, w: number): void
}
export interface Scenery {
  // This group and shared FX are the only contents of the scene in this level.
  // A far-plane sky can use renderOrder 9000 and depthTest without
  // depthWrite. Ione's solar occultation mask requires an earlier sky pass.
  root: Group
  // Called just before drawing. No side effects in simulation. g.age can be
  // temporarily set to the old age during fracture. g.world is local signed time.
  update(g: Game, fx: Effects, coarse: boolean, camera: PerspectiveCamera): void
  remember?(frame:import('three').WebGLRenderTarget,coarse:boolean):void
  reflect?(scene:import('three').Scene,camera:PerspectiveCamera,width:number,height:number):void
  // Optional. Never dispose the shared atlas/material or shared u textures.
  dispose?(): void
}
export interface FrameContext {
  u: Shared
  steel: ShaderMaterial
  renderer: WebGLRenderer
}
export interface FlightPlan {
  // Input changes only. Called at 60 Hz, BEFORE g.advance. May use g.look(dx,dy),
  // g.input and g.press(key), no direct gameplay or position edits.
  tick(g: Game, dt: number): void
}
// Each directory exposes sim.ts with createMission():Mission, and view.ts
// with createScenery(ctx:FrameContext, mission:Mission):Scenery.
// tools/<id>-pilot.ts exports createPilot(mission:Mission):FlightPlan.
