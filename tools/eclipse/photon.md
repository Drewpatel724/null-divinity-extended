# Penumbra • Forward light in three dimensions

The [photon solver](../../src/voyage/penumbra/photon.ts) traces one
future-directed light ray in the rotating black hole's exterior. A single
launch computes the whole path. To draw a moving point, look up the
elapsed world time on that path. The same lookup works when the clock
stops or runs backwards.

## Coordinates and interface

Supply a starting position in map metres. The direction is a local
spatial vector in the zero-angular-momentum observer's frame (ZAMO).
The solver normalizes it, then resolves it along the radial, north and
east directions. These follow the axes of the [Kerr sky](../../src/voyage/penumbra/kerr.frag).
Spin is about +Y and increasing longitude runs from +Z toward +X.
The direction describes the light's emission relative to that local
observer. Frame dragging contributes to its velocity on the map.

```ts
import {PhotonPath,photonPoint,tracePhoton} from './photon'

const path=new PhotonPath()
const head=photonPoint()
tracePhoton(start,direction,path)
path.read(elapsed,head)
```

- Omit the third argument to get an independent path. Reusing one
  overwrites its points and reclaims previously allocated slots.
- `path.points` is ordered by increasing time. Treat its elements as
  read-only. Each has position `p`, elapsed world seconds `t`, radius
  `r` in gravitational units, signed azimuthal `turns` and frequency
  ratio `shift`. The ratio is the frequency a ZAMO there would measure,
  divided by the frequency a ZAMO measured at launch.
- `path.at(t,outVector)` and `path.read(t,outPoint)` write into caller
  storage, clamp at the endpoints and return that same storage. The
  second also evaluates radius, winding and frequency. Supply a separate
  destination so that playback cannot overwrite a path point.
- `duration` is the elapsed world time of the final point. `periapsis`
  is the smallest radius actually reached, including the initial point
  and any interior turn. `turns` counts net winding. A photon with
  negative angular momentum can turn prograde near the horizon.
- `outcome` is `captured` upon reaching $r_++0.001$, `escaped` upon
  exiting at $r=25.6$, or `limit` at 96 world seconds or 2,048 points.
  The stretched horizon avoids the infinite Boyer–Lindquist time of a
  horizon crossing. The time limit bounds work on nearly trapped light.
  A limited ray's ultimate fate remains undecided.

The intended launch region lies between the cutoffs. A source already
inside the inner cutoff returns a single point. At or beyond the outer
cutoff an outward launch does the same. Inputs at or inside the true
horizon and zero directions have no such local frame or ray and raise a
range error. See [scale and clocks](../../docs/KERR.md#scale-coordinates-and-clocks)
for the conversion of one $M$ to 300 map metres or $300/395$ world seconds.

## Conserved quantities

Use geometrized units, $a=0.998$ and an initial ZAMO frequency of one.
Let $y=\cos\theta$, $s=\sin\theta$ and $v_r,v_n,v_e$ be the three local
direction cosines.

```math
\Sigma=r^2+a^2 y^2,\qquad \Delta=r^2-2r+a^2,\qquad
H=(r^2+a^2)^2-a^2\Delta s^2 .
```

The lapse and frame angular velocity are
$\alpha=\sqrt{\Sigma\Delta/H}$ and $\omega=2ar/H$.
With $l=\sqrt{H/\Sigma}\,v_e$, the path stores

```math
L=s\,l,\qquad E=\alpha+\omega L,\qquad
Q=\Sigma v_n^2+y^2(l^2-a^2 E^2).
```

The forward ray has $E=-k_t$ and $L=k_\phi$. When comparing to the
[past-directed sky](ray-validation.md), reversing all four tangent
components reverses the angular momentum as well. The solver never
divides by $E$. Even when $E$ is zero or negative inside the ergosphere,
the local frequency $(E-\omega L)/\alpha$ remains positive. The frequency
reported along the ray excludes a moving suit's Doppler shift and the
additional path a scattered photon would take to the camera.

## Smooth radial and polar turns

Write $u=1/r$. Factor out an axial rotation $\psi$ from the radial unit
vector. The remaining three-vector $n$ has $n_y=y$. With primes denoting
derivatives in Mino time, define $K=Q+L^2$, $A=a^2 E^2-K$,
$B=Q+(L-aE)^2$ and $C=2a^2Q$. Differentiating the radial first integral
and evolving the angular direction on a sphere gives

```math
u''=Au+3Bu^2-Cu^3,\qquad
n''=a^2E^2y\,\hat Y-(K+2a^2E^2y^2)n .
```

The initial derivatives are $u'=-u^2\sqrt{\Sigma\Delta}\,v_r$
and $n'=\sqrt\Sigma\,v_n\hat n_{\rm north}+l\hat n_{\rm east}$.
The other two integrals are

```math
W=\frac{2Eu-aLu^2}{1-2u+a^2u^2},\qquad
\psi'=a W,\qquad t'=E(r^2+a^2y^2)+2r(E+W).
```

No polar denominator appears. The physical position on the map is
$300r\,R_Y(\psi)n$. At an exact pole longitude is arbitrary. A ray
departing the axis uses its outgoing meridian, and a zero-$L$ crossing
adds a conventional half-turn. The 3D position is continuous even
where longitude changes branch.

A Taylor expansion constructs each step by polynomial convolution.
Position and direction use degree eleven, coordinate time and axial
rotation degree ten. The Mino step shrinks with angular rate,
radial speed and acceleration, distance to the radial poles of the time
integrand and coordinate time per step. A root search within the step
inserts radial turns and lands on the first cutoff. Playback uses cubic
Hermite interpolation with the actual map velocity at each endpoint.
A separate interpolated radius controls the lapse near the horizon.
Linear segments between the points are a drawing approximation.

## Independent checks

From the project root run

```sh
node_modules/.bin/tsx --test tests/photon.test.ts
```

The [tests](../../tests/photon.test.ts) independently integrate the
metric Hamiltonian using covariant radial and polar momenta in
Boyer–Lindquist coordinate time. They compare the two solvers at 65
times on each of ten inclined rays, including negative and zero Killing
energies. The largest differences observed locally were below 0.00027
map metres in position, $4.2\times10^{-8}$ turns in longitude and
$4.4\times10^{-8}$ in relative frequency. The reference step was at
most $0.004 M$. The case closest to the polar singularity of the
reference coordinates also checks convergence under step halving.

Other checks cover both radial directions of principal null geodesics
against their logarithmic integrals, spherical orbits of constant
radius, polar passages from either side, path reuse and event bounds.
These sample checks do not give a uniform error bound. Launches very
near an unstable photon orbit can diverge exponentially even under
rounding-size changes in direction.

For two independent equatorial checks, the following Python code uses
`mpmath` at 50 decimal digits. Start inward at $11.5 M$. Take impact
parameter $b=L/E$ just outside the critical magnitude. Recover the
largest root $p$ of the radial cubic and substitute $r=p+x^2$ on
each leg as in the [optical circuit](circuit.md). The two endpoints
have different radii here. Integrate time and azimuth as the real and
imaginary components of one integral.

```python
from mpmath import mp as m
m.dps=50
a=m.mpf('.998')
def fly(sign,rel):
    rc=2*(1+m.cos(2*m.acos(-sign*a)/3))
    b=(a+sign*rc**m.mpf('1.5'))*(1+m.mpf(rel))
    k=m.sqrt((b*b-a*a)/3)
    p=2*k*m.cos(m.acos(-(b-a)**2/k**3)/3)
    def f(x):
        r=p+x*x
        g=2/r-1
        h=-2*a/r
        v=r*r+a*a*(1+2/r)
        w=2*m.sqrt(r**3/(r*r+r*p+p*p+a*a-b*b))
        return w*m.mpc(v+h*b,-h-g*b)/(h*h-g*v)
    F=sum(m.quad(f,[0,m.sqrt(m.mpf(R)-p)]) for R in ['11.5','25.6'])
    print('b p T Phi/tau')
    print(b,p,F.real,F.imag/(2*m.pi),sep='\n')
fly(1,'.023')
fly(-1,'1e-6')
```

| Path | Closest radius in M | Flight time in M | Net turns |
| --- | ---: | ---: | ---: |
| Prograde | 1.144652027944896 | 117.0460204653242 | 4.984125474872692 |
| Retrograde | 4.001964634799595 | 114.3295265377485 | −1.990395509160930 |

The retrograde impact magnitude differs from the critical one by
one part per million. The tests allow $2\times10^{-8} M$ of flight
time error, $10^{-10} M$ in closest radius and $10^{-9}$ turns.

This is a vacuum trajectory on a fixed background. The solver does
not model absorption by the disk, plasma dispersion, collisions,
radiation reaction or light travel from the beam to the pilot.
