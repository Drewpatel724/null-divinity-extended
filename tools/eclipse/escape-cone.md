# Penumbra • The escape cone

The [sextant](../../src/voyage/penumbra/sextant.ts) draws the boundary
between future light rays that escape and those that fall in. All directions
belong to the local nonrotating observer at the launch aperture. In that
frame the past sky's shadow and the future capture cone reflect one another
in the east component. The sky can also include aberration from suit motion.

A point on the rim aims at an unstable spherical photon orbit of radius $p$.
The launch is inward for $r>p$, outward for $r<p$ and tangential at $r=p$.
In the [photon solver's notation](photon.md), put $b=L/E$ and
$k=Q/E^2+(b-a)^2$. At a double root the radial potential factors as

$$
R(r)/E^2=(r-p)^2\left[(r+p)^2-k/p\right].
$$

The signed radial factor $p-r$ keeps the launch direction smooth across
the orbit. Requiring $k\ge(b/\sin\theta-a\sin\theta)^2$ selects the
orbits accessible at this latitude. The two signs of north meet at
equality. The radius brackets cover the playable belt $|\cos\theta|\le0.68$
with a small margin for the aperture. They assume the game's spin $a=0.998$.

Each pair straddles the calculated rim by equal local angles
$\epsilon=\mathrm{clamp}(0.00918/r,0.00065,0.0045)$ in radians. Blue
tilts toward the outward radial direction, amber toward the hole. The
display uses straight segments between samples, with closer sampling near
the prograde end for an aperture deep in the throat. A shot evaluates the
continuous curve at its chosen bearing and traces both rays independently.

## Independent checks

Run `node_modules/.bin/tsx --test tests/escape-cone.test.ts`.
The [test](../../tests/escape-cone.test.ts) recovers the covariant momentum
from each local direction using the metric. It locates the exterior
minimum of the radial quartic by bisecting its derivative. A negative
minimum separates two allowed regions by a forbidden shell. The outer
region escapes, the inner one plunges. With no shell, the initial radial
sign decides the fate of a positive-energy photon away from the rim.

Across 864 directions at nine apertures, the test requires the residual
at the double root divided by the sum of absolute quartic terms to be
below $3\times10^{-12}$. It checks opposite outcomes even for independent
perturbations of $10^{-8}$ radians. For eleven apertures the angular error
at the quarter points of each drawn segment must stay below $0.6\epsilon$.
Another check traces 144 pairs to their endpoints. Each pair can travel
for 192 world seconds, twice as long as ordinary shots. The 2,048 point
cap also applies. Neither cap certifies an outcome for arbitrary launches
close to the unstable orbit.

## Equatorial reference at 1.15 M

These values use independent quadrature with 55 decimal digits of working
precision. For the prograde and retrograde circular radii solve
$p^{3/2}-3\sqrt p\pm2a=0$ outside the horizon. Use $b_0=a\pm p^{3/2}$
to construct the critical local direction. With the metric at emission,
$v_e=b_0\alpha/[\sqrt{g_{\phi\phi}}(1-\omega b_0)]$ and
$v_r=\mathrm{sign}(p-r)\sqrt{1-v_e^2}$. Rotate by $\pm0.0045$ radians
toward or away from the outward radius, then recompute $b=L/E$.

For each monotone leg integrate the real and imaginary parts of

$$
dt+i\,d\phi =
\frac{g_{\phi\phi}+b g_{t\phi}-i(g_{t\phi}+b g_{tt})}{\Delta}
\sqrt{\frac{r^3}{r^3+(a^2-b^2)r+2(b-a)^2}}\,|dr|.
$$

At a radial turn $r_*$ substitute $r=r_*\pm x^2$ on both legs.
Stop at $25.6M$ outward or $r_++0.001M$ inward.

| Rim | Blade | $b$ | Time in $M$ | Signed turns |
| --- | --- | ---: | ---: | ---: |
| Prograde | Blue | 2.11170222917 | 211.663029711 | 13.374756448 |
| Prograde | Amber | 2.11006325200 | 169.892392918 | 12.748168270 |
| Retrograde | Blue | −5.25697548161 | 54.803995143 | 0.661581552 |
| Retrograde | Amber | −9.76991902329 | 113.740231034 | 6.666931737 |

The prograde blue ray turns back out at $1.079008729M$. The retrograde
amber ray starts outward and falls back at $2.652715198M$. Its negative
angular momentum coexists with positive net winding due to frame dragging.
