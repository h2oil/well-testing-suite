# Design tools of release 6.8: methods, status, assumptions, points for the owner

Asked for on 30 December 2026: "do we have all this functionality?" (a list of eighteen tools), then "Build them as 6.8". Rule D17 holds: a method is *verified* only when a test in the repository reproduces a published figure; all others are *provisional* or an *assumption*, say so on the page, and are never a default over a verified one.

## 1. What was missing and where it stands now

| Tool | Place | Files |
|---|---|---|
| Leak rate of an inflow test | Leak Rate (`leakrate`, ids `lr_*`) | 48-calc-leak.js, 49-calc-leakrate.js |
| Measured and true depths, both ways | Well Depths (`welldepth`, ids `wdp_*`) | 48-calc-leak.js, 49-calc-welldepth.js |
| Reach of unburned gas (LFL) | Flammable Gas Cloud (`gascloud`, ids `gc_*`) | 40-calc-cloud.js, 49-calc-gascloud.js |
| Radiation of an oil burner | Flare Simulation, What burns (`fl_fuel`, `fb_*`, own saved list `wts_flareoil`) | 40-calc-burner.js, 48-calc-pk-burner.js |
| Noise of chokes, valves, vents; pipe vibration | Noise and Pipe Vibration (`noise`, ids `ns_*`) | 48-calc-noise-engine.js, 49-calc-noise.js |
| Fittings | Flowline, button Fittings | 49-calc-flowline.js |
| Gas composition, mass and volume | Gas PVT, tabs Composition, Mass and volume (key `wts_gascomp`) | 40-calc-gascomp.js, 47-calc-gascomp-ui.js |
| Hydrates from the composition | Gas PVT, Hydrate Management, Chemical Injection | 40-calc-hydcomp.js |

## 2. Methods and status

**Leak Rate.** Verified: gas balance of a closed volume at one temperature. Provisional: weight of the gas column, temperature of the trapped gas or liquid, liquid and gas cap (water after IAPWS-IF97). Assumptions: the parts of the ± (among them the gas factor from the gravity, fitted to five gases against the composition route), bubbles, the two cases at full pressure, the planner.
**Well Depths.** Verified: minimum curvature. Provisional: average angle of a pair of depths with its range, smooth angle.
**Gas cloud.** Verified: free jet (entrainment 0.32, centre line constant 5). Provisional: LFL table with Le Chatelier (inert part as air), concentration in a cross wind, far plume. Assumptions: when the page does not judge (Richardson limit, calm air), a leak against an obstacle (no momentum, no lift).
**Oil burner.** Verified: net heating value from the gravity. Provisional: flame length (1.0 to 1.4 times seven published flames), heat of a line of points. Assumption: share radiated 0.50.
**Noise.** Verified: gas in a valve, vent to air, dose and stay, factor of line shaking, start of cavitation. Provisional: sound power in the pipe and its limit (Carucci and Mueller, Eisinger). Assumptions: noise through the open pipe, margin 5 dB, Cv of a bean, + 6 dB with choked flow (moves a result to a warning only), class of the supports.
**Fittings.** Verified: 3-K method for one liquid or gas. Assumption: gas with liquid as one fluid, factor 1 to 3 by the user.
**Composition.** Verified: Z after Kay, Wichert-Aziz and Dranchuk-Abou-Kassem against public AGA 8 DETAIL values (within 2 % up to gravity 0.81 and 30 % H2S, 6 % at 0.9), sum of the heating values. Provisional: real heat ratio, C7+, LFL.
**Hydrates from the composition.** Van der Waals-Platteeuw with the parameters of Munck et al. and SRK; 38 measured points pinned, 1,019 evaluated: mean error −0.5 °F, average absolute error 1.13 °F, 18 points warmer than the allowance covers. Assumption: the allowance, 5 °F added, 7 °F from 1 mol % H2S. The curve from the gravity stays the default everywhere.

## 3. Rules that hold for these pages

1. No pass while something is open: a missing input, the volume of an example, a source without a distance, a gas outside the method, a typed Cv that does not fit the rate.
2. What a page cannot judge it says in red, without a number.
3. A value for a pass is rounded to the safe side (stay down, span down, distance up).
4. A flow that a relief valve can pass is the flow of its orifice, not the load it was sized for.
5. `WTS_gascomp.get()` is the one composition of a well. Pages take values from it when the user asks for it; a later change marks them "Inputs changed".
6. `WTS_gascompUi.gravityNote` stands beside every curve that knows the gravity only.

## 4. For the owner to compare with own copies of the standards

| Number | Used | Where |
|---|---|---|
| Limit of a downhole safety valve, US rule | 15 scf/min gas, 400 cm³/min liquid (30 CFR 250.880(c), read) | Leak Rate |
| The same in API RP 14B and NORSOK D-010 | second hand, the page says so | Leak Rate |
| LFL of ethane 2.4, i-butane 1.3, n-pentane 1.1, heptane 0.85 vol % | lower values of the literature, IEC 60079-20-1 not open | gas cloud, Gas PVT |
| Examples of IEC 60534-8-3 and -8-4 | taken from an open library that quotes them | Noise |
| Noise of a discharge to air, API 521 | reading of the chart as two lines | Noise |
| Steps of line shaking 0.3, 0.5 and 1 | open paper; 0.5 from memory of the guideline | Noise |
| Share of heat radiated by an oil flame | 0.50, published 0.26 to 0.67 | oil burner |

Choices by judgement: volume known within 2 %; planner share 25 %; a leak at full pressure judged up to 3 times the tested difference; margin 5 dB; averaging time of the cloud 18.75 s; allowance 5 / 7 °F; composition source of Chemical Injection above 3 mol % H2S, up to 32 %, always with a warning.

## 5. Record

Specifications with reference engines, each recomputed by a second engineer; four builders; four checkers with own engines; three joint checks (hand-overs, first use, agreement of the calculations). Tests: leak-*, welldepth-*, gascloud-*, burner-*, noise-*, flowline-fittings, gascomp, gascomp-page, hydcomp, int-v68, int-v68calc, first-use68.

Open, for later: noise of an oil burner; relief load straight from the simulator or the Test Data Sheet; the composition on Gas Deliverability and Gas Lift; a general "Inputs changed" when a page that gave a value changes; Leak Rate in the template Well Integrity Check; droplets and heavy gas on the ground; the exit speed of Flare Simulation with another Std.
