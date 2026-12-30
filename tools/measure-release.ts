// From the repository root, with npm ci complete:
// node --import tsx tools/measure-release.ts [--original path-to-git-clone] [--files] [--audio]
import { strict as assert } from 'node:assert'
import { parseArgs } from 'node:util'
import * as T from 'three'
import { assets, difference, original, readCandidate, readOriginal, source } from './measure-release-source'
import { Game } from '../src/game'
import { Cosmos } from '../src/cosmos'
import { chaptersFor, preview, previewFlights } from '../src/chapters'
import { edition, itinerary, type Manifest } from '../src/voyage/route'
import { region } from '../src/voyage/crossing'
import { COUNT, STRIDE } from '../src/voyage/shoal/fleet'
import { createMission } from '../src/voyage/shoal/sim'
import { Winder } from '../src/voyage/second/sim'
import { Assist } from '../src/voyage/eater/assist'
import { NX, NZ, STEP, Tide } from '../src/voyage/ocean/tide'
import { COUNT as addresses, INDEX, fragment, nextCell } from '../src/voyage/archive/fold'
import { Penrose, properInterval } from '../src/voyage/penumbra/orbit'
import { clock, lightCircuit } from '../src/voyage/penumbra/circuit'
import { Penumbra } from '../src/voyage/penumbra/sim'
import { Form } from '../src/harbour-form'
import { airframe } from '../src/aster-hull'
import { family } from '../src/aster-crew'
import { decodeNautilus } from '../src/voyage/nacre-codec'
import { City } from '../src/voyage/ocean/architecture'
import { Movement } from '../src/voyage/archive/clockwork'
import { Nave } from '../src/voyage/archive/nave'
import { mantle, threads, tongue, valve, vascular } from '../src/voyage/eater/body'
import { organ, gossamer, vitals } from '../src/voyage/eater/organ'
import { follicles, young } from '../src/voyage/eater/ecology'
import { pier } from '../src/voyage/morning/pier'
import { Morning } from '../src/voyage/morning/sim'
import { blades, castings, distantReceiver, distantVessel, glazing, glove, plume, shutter }
  from '../src/voyage/penumbra/alcyone-form'

const { values } = parseArgs({ options: {
  original: { type: 'string' }, files: { type: 'boolean', default: false }, audio: { type: 'boolean' }
} })
const root = process.cwd()
const files = readCandidate(root)
const current = source(files, values.files)
const shipping = assets(files, values.audio ? root : undefined)

function baseline(repo: string) {
  const old = readOriginal(repo)
  const previous = source(old, values.files)
  const same = (path: string) => files.get(path)?.equals(old.get(path)!) ?? false
  const before = assets(old)
  return {
    commit: original, source: previous, assets: before,
    netNew: difference(current, previous),
    unchangedOriginalAssets: before.rows.filter(a => same(a.name)).length,
    identicalVesperLayout: same('src/cosmos.ts'),
    identicalSkiffSolver: same('src/voyage/shoal/fleet.ts'),
    identicalSkiffCourse: same('src/voyage/shoal/course.ts')
  }
}

function winder() {
  const wheel = new Winder()
  for (let i = 0; i < 178; i++) wheel.drive(.01, .01, 0)
  assert.ok(wheel.wound)
  const before = wheel.angularSpeed
  wheel.armed = true
  wheel.release(0)
  assert.ok(wheel.fired)
  return { woundSeconds: wheel.phase, before, after: wheel.angularSpeed, launchSpeed: wheel.launchSpeed }
}

function assist() {
  const path = new Assist()
  function cast(speed: number, moonStrength: number) {
    path.cast(speed, moonStrength)
    return { speed, moonStrength, result: path.strike, duration: path.duration, work: path.work }
  }
  const samples = [cast(150, 1), cast(150, 0), cast(180, 1)]
  assert.deepEqual(samples.map(s => s.result), ['star', 'lost', 'moon'])
  return samples
}

function route(manifest: Manifest) {
  const chapters = chaptersFor(manifest)
  const voyages = Object.keys(manifest)
  // The Interval replaces the home sector inside the same base scene.
  // The Second Hand overlays that harbour and keeps its sky.
  const replacements = voyages.filter(id => id !== 'second')
  return {
    chapters: chapters.map(c => c.id), campaign: chapters.length, registeredVoyages: voyages.length,
    dedicatedSkiesIncludingHome: 1 + replacements.length,
    settings: ['home', 'interval', ...replacements],
    previewDestinations: previewFlights(manifest).map(c => c.id)
  }
}

function step(game: Game, frames: number) {
  for (let i = 0; i < frames; i++) {
    game.advance(1 / 60)
    game.cues.length = 0
  }
}

function fleet() {
  const game = new Game(), mission = createMission()
  game.recall(4)
  game.journey.enter(game, mission, true)
  const data = mission.fleet.ships
  step(game, 60)
  const initial = data.slice()
  step(game, 80)
  const final = data.slice()
  const positions = new Set<string>(), velocities = new Set<string>()
  let moved = 0
  for (let i = 0; i < COUNT; i++) {
    const k = i * STRIDE
    assert.ok(data[k + 6] > 0)
    const p = data.subarray(k, k + 3), v = data.subarray(k + 3, k + 6)
    assert.ok(p.every(Number.isFinite) && v.every(Number.isFinite))
    positions.add(p.join(','))
    velocities.add(v.join(','))
    if (p.some((x, j) => initial[k + j] !== x)) moved++
  }
  assert.equal(moved, COUNT)
  assert.equal(positions.size, COUNT)
  assert.equal(velocities.size, COUNT)
  game.press('KeyF')
  step(game, 30)
  assert.deepEqual(data, final)
  game.press('KeyF')
  game.input.rewind = true
  step(game, 50)
  assert.deepEqual(data, initial)
  return { moved, positions: positions.size, velocities: velocities.size, frozenAndRestored: true }
}

function ocean() {
  const water = new Tide()
  const before = water.q.slice(), mass = water.mass
  const steps = 120
  water.advance(STEP * steps)
  assert.ok(water.q.every(Number.isFinite))
  let changedDepths = 0
  for (let i = 0; i < water.q.length; i += 3) if (before[i] !== water.q[i]) changedDepths++
  const relativeMassDrift = Math.abs(water.mass - mass) / mass
  assert.equal(changedDepths, NX * NZ)
  assert.ok(relativeMassDrift < 1e-6)
  water.advance(-STEP * steps)
  assert.deepEqual(water.q, before)
  return { dimensions: [NX, NZ], steps, changedDepths, mass, relativeMassDrift, exactRestore: true }
}

function archive() {
  const visited = new Set<number>(), variants = new Set<string>()
  let id = INDEX, story = 0
  for (let i = 0; i < addresses; i++) {
    const { address, ...parameters } = fragment(id)
    assert.equal(address, id)
    if (parameters.story < 4) story++
    visited.add(id)
    variants.add(JSON.stringify(parameters))
    id = nextCell(id)
  }
  assert.equal(id, INDEX)
  assert.equal(visited.size, addresses)
  assert.equal(variants.size, addresses)
  return { addresses: visited.size, distinctParameters: variants.size, storyAddresses: story, firstBlue: nextCell(INDEX) }
}

function penumbra() {
  const game = new Game(edition)
  assert.ok(preview(game, 'penumbra'))
  const mission = game.mission
  assert.ok(mission instanceof Penumbra)
  game.press('KeyE')
  let frames = 0
  while (frames < 600 && !mission.sounding.matched) { step(game, 1); frames++ }
  assert.ok(mission.sounding.matched)
  const flight = new Penrose(), afterClosest = .5
  assert.ok(flight.predict(flight.closest + afterClosest, true))
  assert.ok(Number.isFinite(flight.beat))
  const [prograde, retrograde] = lightCircuit().times
  const receiverGap = (flight.beat + flight.replyRay.duration - flight.signal.duration) * clock
  return {
    opening: { lookback: mission.sounding.target, matchAt60Hz: frames / 60 },
    split: { afterClosest, gain: flight.gain, carrierFlight: flight.escape.duration,
      firstBeaconFlight: flight.signal.duration, emittedGap: properInterval, receiverGap },
    mirrors: { prograde, retrograde, coordinateGap: retrograde - prograde, receiverGap: (retrograde - prograde) * clock }
  }
}

// Analyze actual constructor outputs without a renderer. Count each shared
// position buffer's slots once per row. Count its selected triangle range
// once for each mesh instance, before visibility, animation or culling.
function geometry(...objects: (T.Object3D | T.BufferGeometry)[]) {
  const buffers = new Set<T.BufferGeometry>()
  let positions = 0, triangles = 0, instances = 0
  function visit(g: T.BufferGeometry, copies = 1) {
    if (g instanceof T.InstancedBufferGeometry) copies *= g.instanceCount
    const position = g.getAttribute('position')
    const cap = g.index?.count ?? position.count
    const { start, count } = g.drawRange
    const length = Math.min(cap - start, count)
    assert.ok(length >= 0 && length % 3 === 0 && Number.isInteger(copies))
    if (!buffers.has(g)) {
      buffers.add(g)
      positions += position.count
      assert.ok(position.array.every(Number.isFinite))
      if (g.index) assert.ok(g.index.array.every(i => i < position.count))
    }
    instances += copies
    triangles += copies * length / 3
  }
  for (const object of objects) {
    if (object instanceof T.BufferGeometry) visit(object)
    else object.traverse(child => {
      if (child instanceof T.Mesh) visit(child.geometry, child instanceof T.InstancedMesh ? child.count : 1)
    })
  }
  return { buffers: buffers.size, positions, instances, triangles }
}

function models() {
  const material = new T.ShaderMaterial()
  const nautilus = decodeNautilus(files.get('assets/nautilus.mesh')!)
  const hull = new Form(), glass = new Form(), crew = new Form(), visors = new Form()
  airframe(hull, glass)
  crew.level('near')
  family(crew, visors)
  assert.equal(hull.vertexCount, files.get('assets/aster.mesh')!.length)
  assert.equal(crew.vertexCount, files.get('assets/aster-crew.mesh')!.length)
  const aster = [hull.geometry(), glass.geometry()], familyMesh = [crew.geometry(), visors.geometry()]
  const parts = castings()
  assert.equal(geometry(...parts).positions, files.get('assets/alcyone.mesh')!.length)
  const shutterRing = new T.InstancedMesh(shutter(), material, blades)
  const chamber = new Nave(material, material, material, material, material)
  chamber.place(fragment(INDEX), 0, false, false, 0, false)
  const well = organ('well')
  return {
    vesperSharedSpires: geometry(new Cosmos(material).city[0]),
    nautilusNear: geometry(nautilus.near), nautilusFar: geometry(nautilus.far),
    asterAirframeAndPanes: geometry(...aster), asterCrewAndVisors: geometry(...familyMesh),
    asterCombined: geometry(...aster, ...familyMesh),
    oceanCity: geometry(new City(material).root),
    archiveNave: geometry(chamber.root),
    archiveMovement: geometry(new Movement(material, material).root),
    eaterBody: geometry(tongue(), ...mantle(), valve(), ...vascular(), threads(), vitals(), gossamer(),
      well, well, organ('brood'), organ('heart'), organ('valve'), organ('root')),
    eaterFollicles: geometry(follicles(false), follicles(true)),
    eaterYoung: geometry(young()),
    morningPier: geometry(...Object.values(pier(material, new Morning().pedestal))),
    alcyoneClose: geometry(...parts, shutterRing, glazing(), glove(), plume()),
    alcyoneDistant: geometry(distantReceiver(), distantVessel())
  }
}

console.log(JSON.stringify({
  source: current, assets: shipping, comparison: values.original ? baseline(values.original) : undefined,
  routes: { originalInCurrentEngine: route(itinerary), extended: route(edition), regions: region },
  probes: { fleet: fleet(), winder: winder(), tide: ocean(), archive: archive(), assist: assist(), penumbra: penumbra() },
  models: models()
}, null, 2))
