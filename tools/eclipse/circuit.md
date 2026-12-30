# The last orbit • Two returns to one clock

Two signals leave the same event at a stationary receiver on the equator.
Both travel inward, reach a minimum radius and return to the receiver
after winding once around a rotating black hole. The prograde
signal arrives first. Its lead is **9.93347 world seconds**. A clock
attached to the receiver measures **9.02847 seconds** between arrivals.

This [optical circuit](../../src/voyage/penumbra/circuit.ts) is a separate
experiment from the [carrier's two beacon emissions](../../docs/KERR.md#one-split-on-three-clocks).
The circuit compares equal emission times and different paths. The
beacons leave a moving carrier at different times and places.

## Which clock measures the gap?

Use Boyer–Lindquist coordinates and $G=c=M_\bullet=1$. The spin is
$a=0.998$. The receiver holds $r=R=11.5$, $\theta=\pi/2$ and
$\phi=-0.36$ by station keeping. It stays at a fixed longitude while the
photons change longitude by $+2\pi$ and $-2\pi$. Their turning radii and
launch directions differ. Frame dragging breaks the symmetry of the two
paths even though each covers a full turn.

For this receiver, $dr=d\theta=d\phi=0$. Its proper time satisfies
$d\tau=\sqrt{-g_{tt}}\,dt=\sqrt{1-2/R}\,dt$. The factor is
$0.908893259146385754$. The world clock uses coordinate time $t$,
normalized to an observer at rest at infinity. Both columns of seconds
use the [playback scale](../../docs/KERR.md#scale-coordinates-and-clocks)
of $300/395$ seconds per $GM_\bullet/c^3$.

| Path | Coordinate time in M | Receiver time in M | World seconds | Receiver seconds |
| --- | ---: | ---: | ---: | ---: |
| Prograde | 42.979274409835810541 | 39.063572794102524973 | 32.642486893546185221 | 29.668536299318373398 |
| Retrograde | 56.058344845684728926 | 50.951051749146388418 | 42.575958110646629564 | 38.697001328465611457 |
| Difference | 13.079070435848918385 | 11.887478955043863445 | 9.933471217100444343 | 9.028465029147238059 |

The table starts at the shared emission event. The recorder exposes
for three seconds, then takes 0.6 seconds to return. By the second
arrival the first recording leads by 1.828465 seconds modulo that
3.6-second period. Equivalently, it trails by 1.771535 seconds on the
shorter arc. A completed recording and its return stroke affect playback
phase. Neither contributes to the light travel times above.

Every reading comes from outside the hole. There is no observer inside
it or riding with a signal. The equatorial static limit lies at $r=2$,
inside both turns. Photons have zero proper time along a null trajectory
and no rest frame. The gap belongs to one physical receiver clock
between two events on its own worldline.

## Independent optical calculation

Normalize the photon's Killing energy to $E=1$ and write $b=L/E$.
On the equator define the metric coefficients

```math
f=g_{tt}=2/r-1,\quad g=g_{t\phi}=-2a/r,\quad
h=g_{\phi\phi}=r^2+a^2(1+2/r),\quad D=g^2-fh.
```

Invert the $t,\phi$ block using $k_t=-1$ and $k_\phi=b$.
A dot denotes differentiation with respect to an affine parameter.
The remaining condition $k^\mu k_\mu=0$ gives the radial rate.

```math
\dot t=(h+gb)/D,\qquad
\dot\phi=-(g+fb)/D,\qquad
\dot r^2=\frac{h+2gb+fb^2}{r^2}
=\frac{r^3+(a^2-b^2)r+2(b-a)^2}{r^3}.
```

Let $p$ denote the largest real root of the numerator. At this turn
$b=h/(s\sqrt D-g)$ evaluated at $r=p$, with $s=+1$ for prograde and
$s=-1$ for retrograde. Factor the cubic as
$(r-p)(r^2+rp+p^2+a^2-b^2)$ and use $r=p+x^2$. The zero of $dr/dx$
cancels the zero of the radial velocity. Both radial legs give equal
integrals, so

```math
(T,\Phi)=4\int_0^{\sqrt{R-p}}
\sqrt{\frac{r^3}{r^2+rp+p^2+a^2-b^2}}\,
(\dot t,\dot\phi)\,dx .
```

Solving $\Phi=s\,2\pi$ gives the following reference values.

| Path | Turning radius $p$ | Impact parameter $b$ |
| --- | ---: | ---: |
| Prograde | 2.049568371469376715 | 3.051481196367147990 |
| Retrograde | 4.174290848604685860 | −7.010922921120801088 |

## Reproduce the reference

Run the following Python code with `mpmath`. It integrates in radius
using Gauss–Legendre quadrature. The 45-digit and 80-digit evaluations
agreed at every displayed decimal. The extra digits make the calculation
reproducible. They exceed the precision of the real-time solver.

```python
from mpmath import mp as m

def solve(s):
    def metric(r):
        return 2/r-1, -2*a/r, r*r+a*a*(1+2/r)
    def ray(p, time=False):
        f,g,h = metric(p)
        b = h/(s*m.sqrt(g*g-f*h)-g)
        def integrand(x):
            r = p+x*x
            f,g,h = metric(r)
            w = 2*m.sqrt(r**3/(r*r+r*p+p*p+a*a-b*b))
            return w*(h+g*b if time else -g-f*b)/(g*g-f*h)
        return b,2*m.quadgl(integrand,[0,m.sqrt(R-p)])
    p = m.findroot(lambda p: ray(p)[1]-s*2*m.pi,
                   (2,m.mpf("2.1")) if s>0 else (m.mpf("4.14"),m.mpf("4.25")))
    b,t = ray(p,True)
    return p,b,t,t*clock,t*scale,t*scale*clock

for precision in (45,80):
    m.dps = precision
    a,R = m.mpf("0.998"),m.mpf("11.5")
    scale,clock = m.mpf(300)/395,m.sqrt(1-2/R)
    pro,retro = solve(1),solve(-1)
    print("Receiver rate",m.nstr(clock,precision-3))
    print("p, b, t, proper time, world seconds, receiver seconds")
    for row in (pro,retro,tuple(y-x for x,y in zip(pro,retro))):
        print(*(m.nstr(x,precision-3) for x in row),sep="\n")
```

## Check the game

From the project root run

```sh
node_modules/.bin/tsx --test tests/orbit-numerics.test.ts
```

The [real-time solver](../../src/voyage/penumbra/orbit.ts) advances in
coordinate time with fourth-order Runge–Kutta. It refines the launch
direction using an integration step of $0.0125 M$ and interpolates the
last crossing. The [tests](../../tests/orbit-numerics.test.ts) take the
impact parameter as input, recover the outer turning point from the
cubic and apply composite Simpson quadrature over 4096 subintervals.
They sample the path at 65 positions, including the turn. A second
check uses the displayed map position and velocity at 1025 times.
It converts them back to $dr/dt$ and $d\phi/dt$ and checks the metric
and conserved ratio $L/E$.

| Sampled difference | Prograde | Retrograde |
| --- | ---: | ---: |
| Elapsed world seconds compared with the reference | 1.46 × 10⁻⁹ | 1.55 × 10⁻⁹ |
| Maximum radial difference in M | 1.55 × 10⁻⁹ | 1.42 × 10⁻⁹ |
| Maximum absolute null residual with $dt=1$ | 1.17 × 10⁻¹⁰ | 2.54 × 10⁻¹² |
| Miss after reintegrating the actual launch in map metres | 1.44 × 10⁻⁵ | 5.15 × 10⁻⁶ |

These measurements round up and describe one local run. Reintegrating
the launch separately checks for bias that can remain even when the
shooting solver hits its own target. A map miss is the angular error
times $300R$. It measures placement in the scene. These sampled
residuals give no global bound on other orbits.

## Optical assumptions

The propagation medium is an ideal vacuum on a fixed Kerr background.
The visible plasma causes no extinction, dispersion or refraction in this
experiment. The receiver is a point. There are no intermediate mirrors,
waveguides or reflection delays. Each return follows one chosen
equatorial null geodesic. The model omits other windings, the direct
local signal, intensity, diffraction and finite apertures. The display
uses these flight times to play back the captured images. It does not
solve a geodesic for every pixel of the recording.
