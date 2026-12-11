# Case-file format `wts-cases` v1 (calculation API, release 5.5)

The Wells page card **Batch run from a case file** runs the cases of a `.json` file through a fixed list of the app's own pure calculation
engines, without changing any page. This document is the reference for that file and for the results file the card writes. The engine is
`window.WTS_calcApi` (`prism-build/49-calc-api.js`); the plan is docs/V5X-PLAN.md §5.5-3 C55-4. The in-app **Format** view is generated from
the same engine table (`WTS_calcApi.formatDoc()`), so it always matches the build.

The API is a file format and a runner: it adds no engineering method. Each engine keeps its own method status and labels; a provisional
method stays provisional when it is run from a file.

## 1. Case file

```json
{
  "format": "wts-cases",
  "v": 1,
  "units": "field",
  "cases": [
    { "id": "grad-1", "engine": "gradient",
      "input": { "dir": "s2b", "p": 0, "tvd": 10000, "gasLen": 0, "mixLen": 0, "hl": 100, "rho": 8.6, "sg": 0.65, "t": 150, "z": 0.9 },
      "expect": { "pBot": 4472 }, "tol": 1e-9 }
  ]
}
```

| Key | Meaning |
|---|---|
| `format` | always `"wts-cases"` |
| `v` | format version, `1`. A version-1 reader refuses a higher version with `BAD_VERSION`. `v` is raised only for a breaking change. |
| `units` | `"field"` (the only system; another value is read as field with a warning). Per-value metric units go in a unit object (§3). |
| `cases[]` | at most 500 cases; the whole file at most 2 MB |
| `cases[].id` | `^[A-Za-z0-9_.-]{1,40}$`, unique in the file |
| `cases[].engine` | a key of the engine table (§4). Nothing else can be called: there is no reflection and no network. |
| `cases[].input` | the engine's inputs (§2, §4) |
| `cases[].expect` | optional, `{"<output path>": value}`: dot paths into the output (array items by index, e.g. `sections.2.key`) |
| `cases[].tol` | optional absolute tolerance for every numeric `expect` of the case, default `1e-9`, finite and ≥ 0 |

## 2. Field types

| Type | Value in the file |
|---|---|
| `number` | a finite number in field units, or a unit object (§3) |
| `text` | a string |
| `bool` | `true` / `false` |
| `enum` | one of the listed strings (the wellkill tubing / casing keys come from the tubular table at run time) |
| `object` with `fields` | an object whose keys are checked like top-level inputs (flareghg `y`, testcost `opts`); sub-fields follow §3 |
| `object` with `schema` | passed to the engine unchanged and checked by the engine itself (testcost `prog`, wellkill `rheo`); never converted |

`null` is accepted for an optional input (the engine reads it as blank). Every input name must be in the engine's schema; a required input
must be present; a value of the wrong type is refused. Nothing is silently dropped.

## 3. Units

A number is in field units, or a unit object `{"value": <number>, "unit": "<unit id>"}` with exactly those two keys:

- the field's imperial unit id → used unchanged;
- the field's metric unit id → converted with the units layer (`WTS_units.convertCategory(v, category, 'metric', 'imperial')`, a pure
  factor / offset conversion);
- any other unit → `BAD_UNIT`;
- a field without a category takes plain numbers only (or its own fixed unit, e.g. `"%"` for the flareghg components).

**Gas basis.** A standard gas quantity (rates, volumes, GOR / CGR, sand loading, heating value — every category the units layer lists with a
gas-basis sign, read at run time from `WTS_units.gasBasis.CATEGORIES` and any category marked `gasStd`) accepts its imperial unit only
(`GAS_BASIS_UNIT`): the meaning of a metric standard volume depends on the app's gas-basis setting, so a file could otherwise mean two things.

The unit ids are those of the units layer, for example `psig` / `kPa` (gauge pressure), `psi` / `kPa`, `ft` / `m`, `lb/gal` / `kg/L`
(liquid density), `F` / `C`, `MMSCFD` (gas rate, imperial only), `bbl/d` / `m3/d`, `hr`, `%`, `ppm`, `gal/lb` / `L/kg`. The Format view
lists the ids of every input.

## 4. Engines (5.5)

| Key | Function (file) | Inputs (field units) | Table outputs |
|---|---|---|---|
| `gradient` | `WTS_gradient_compute` (48-calc-wellkill.js) | `dir` s2b \| b2s, `p` psig, `tvd` ft, `gasLen` ft, `mixLen` ft, `hl` %, `rho` lb/gal, `sg`, `t` °F, `z` | pSurf, pBot, avgGrad, liqGrad, gasGradBot |
| `wellkill` | `WTS_wellkill_compute` (48-calc-wellkill.js) | `pres` psi, `tvd` ft, `ob` psi, `kwo` lb/gal or null, `fg` / `wf` / `ann` / `sfg` lb/gal, `stvd` ft, `tub` / `cas` tubular keys, `pmd` / `ptvd` / `tmd` / `bmd` / `pbtd` / `tpmd` ft, `to` top \| bot \| pbtd, `od` %, `pump` bbl/stroke, `spm`, `mu` cp, `rough` in, `rheo` (optional rheology object, checked by the engine; absent = Newtonian; other models provisional) | kill.kwf, kill.used, bullhead.vol / pumped / strokes, limits.maspStart / maspEnd |
| `flareghg` | `WTS_flareghg_compute` (43-calc-flareghg.js) | `qg` MMSCFD (imperial only), `qo` bbl/d, `hrs` hr, `ce` %, `ox1` bool, `gwp` ar5 \| ar6 \| ar4, `tb` °F, `pbase` psia, `api`, `wc` %, `c7n`, `y` = {c1, c2, c3, ic4, nc4, ic5, nc5, c6, c7, co2, n2, h2s} mol % (the engine's component list) | co2e_t, co2_t, ch4_t, n2o_kg, so2_t, E_MMBtu |
| `h2sroe` | `WTS_h2sroe_compute` (44-calc-h2sroe.js) | `q`, `fq`, `sq` MMSCFD (imperial only), `ppm`, `fppm`, `sin`, `sout` ppm, `fce` %, `ratio` gal/lb | roe.x100_ft / x500_ft, so2.so2_lbhr / h2s_lbhr, scav.gal_d / lb_d |
| `testcost` | `WTS_testcost_compute` (49-calc-testcost.js, release 5.5 time & cost) | `prog` (the programme object of the Programme & cost card, checked by the engine), `opts` {`keepSamples` bool, `asOf_h` hr} | ml.time_h, ml.cost, mean.cost, p.P10 / P50 / P90 .cost |

The input lists are read from each engine's own header and validation and pinned by a source test (calcapi-engine CA1: every key the
engine reads is in the schema and every schema key is read). `h2sroe` uses the app's standard-conditions setting (Std) exactly as its page
does. An engine that is not loaded in a build answers `MISSING_ENGINE`. More engines are added only with a schema and an identity test each.
Well Performance solves have their own batch run (Well Performance → Run all wells); PRiSM fits and Well Dynamics runs are not file engines.

## 5. Rules

- **A1** The engine key is looked up in the table and the function is resolved at run time: unknown key `UNKNOWN_ENGINE`, function absent
  `MISSING_ENGINE`.
- **A2** Field checks give `BAD_FIELD` (unknown input, missing required input, wrong type, also inside `fields` objects; a `schema` object is
  checked by the engine, whose own codes come back as the case errors).
- **A3** Units as in §3 (`BAD_UNIT`, `GAS_BASIS_UNIT`).
- **A4** Each case runs inside `WTS_units.runCanonical`. A run stores nothing, starts no timer and writes no page content.
- **A5** `output` is the engine result with functions removed, `-0` → 0 and non-finite numbers → null. Hashes: `hashes.inputs` is the SHA-256
  of the canonical form of the converted inputs, `hashes.outputs` of the outputs, both over all cases in id order. The canonical form rounds
  every number to **6 significant figures** (keys ending in `_ms` to the second). Only numbers, booleans, null and short identifier-like
  strings (`^[A-Za-z0-9_.:-]{0,40}$`, e.g. `turbulent`, `ar5`) enter `hashes.outputs`; every other string (messages, labels, unit text — they
  follow the display units) and the keys `errors`, `warnings`, `msg`, `text` are left out. So the same file gives the same hashes in Imperial
  or Metric display and with a decimal point or comma. The hashes are a **change detector at that precision, not exact equality**.
- **A6** `expect` keys are dot paths into `output`. Numbers pass when `|got − want| ≤ tol` (the case-level `tol`); other values compare
  strictly. Because `tol` is a case key, an output that is itself named `tol` can be checked.
- **A7** A case the engine refuses is `ok: false` with the engine's errors (code `ENGINE` for a message, or the engine's own code); the run
  continues. An engine that throws gives `ENGINE_ERROR`.

**Parse codes** (whole file or one case): `BAD_JSON`, `BAD_FORMAT`, `BAD_VERSION`, `TOO_BIG` (over 2 MB), `TOO_MANY` (over 500 cases),
`BAD_ID`, `DUP_ID`, `BAD_TOL`. **Run codes**: `UNKNOWN_ENGINE`, `MISSING_ENGINE`, `BAD_FIELD`, `BAD_UNIT`, `GAS_BASIS_UNIT`, `ENGINE_ERROR`,
plus the engine's own codes.

## 6. Results file `wts-results` v1

```json
{ "format": "wts-results", "v": 1, "app": { "ver": "5.5" }, "at": "2026-12-10T09:00:00.000Z",
  "source": { "name": "cases.json", "sha256": "…" },
  "cases": [ { "id": "grad-1", "engine": "gradient", "ok": true, "errors": [], "warnings": [],
               "output": { "pBot": 4472, "…": "…" }, "expect": { "pass": true, "fails": [] }, "ms": 0.2 } ],
  "summary": { "n": 1, "ok": 1, "failed": 0, "expectPass": 1, "expectFail": 0 },
  "hashes": { "inputs": "…", "outputs": "…" } }
```

A missed expected value is listed as `{"path", "want", "got", "tol"}`. A cancelled run adds `"cancelled": true` and `"planned"` (the number of
cases in the file). The card also downloads the results as `.csv` (one row per case: id, engine, ok, expect, errors, ms and the table
outputs of the engines present, numbers with a decimal point) and as an `.xlsx workbook` (Summary and Cases sheets) when the app's workbook
writer is loaded. Each finished run adds one entry of kind `batch` to the project journal.

## 7. Examples

Gauge pressure in kPa (converted to 145.0377 psig; bottomhole 4,617.0377 psig):

```json
{ "format": "wts-cases", "v": 1, "units": "field", "cases": [
  { "id": "grad-kpa", "engine": "gradient",
    "input": { "p": { "value": 1000, "unit": "kPa" }, "tvd": 10000, "hl": 100, "rho": 8.6, "sg": 0.65, "t": 150, "z": 0.9 },
    "expect": { "pBot": 4617.037680789469 }, "tol": 1e-6 } ] }
```

Flare emissions with a nested composition:

```json
{ "format": "wts-cases", "v": 1, "units": "field", "cases": [
  { "id": "flare-1", "engine": "flareghg",
    "input": { "qg": 5, "hrs": 24, "ce": 98, "ox1": false, "gwp": "ar5", "tb": 60, "pbase": 14.696, "c7n": 7, "qo": 0, "api": 40, "wc": 85,
               "y": { "c1": 85, "c2": 6, "c3": 3, "ic4": 0.6, "nc4": 0.8, "ic5": 0.3, "nc5": 0.3, "c6": 0.2, "c7": 0.2, "co2": 2, "n2": 1.5, "h2s": 0.1 } } } ] }
```

The card's **Example case file** button downloads one case per loaded engine with the page default inputs.
