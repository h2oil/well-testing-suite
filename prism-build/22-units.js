// ════════════════════════════════════════════════════════════════════
// WTS — Layer 22 — App-wide Imperial / Metric Unit Toggle
//
// PURPOSE
//   A single global Imperial <-> Metric switch for the H2Oil Well
//   Testing Suite. Conversion is purely a UI-boundary concern:
//
//     USER types
//       -> DOM input.value (display system)
//          -> WTS_units reads
//             -> converts to canonical (imperial)
//                -> calculator runs as today (unchanged)
//                   -> canonical output
//                      -> WTS_units writes
//                         -> DOM output (display system)
//
//   The 35 calculator implementations stay 100% imperial. They are
//   never edited by this layer. Every tagged input gets an own 'value'
//   accessor: while a calculator runs (a "canonical context" — any
//   window.calc* / *Export call, or any input/change/click/key event
//   inside #pgBody) it returns the canonical imperial value; at all
//   other times it returns the text on screen. So live recalcs,
//   setTimeout(calc) after render and odd button labels are covered,
//   with no DOM swapping. Tagged outputs are converted when the
//   context closes.
//
// PUBLIC API (all on window.*)
//
//   WTS_units                                 — namespace object
//     .system                                 — 'imperial' | 'metric'
//     .setSystem(newSystem)                   — flips UI + persists
//     .getSystem()                            — returns current system
//     .convert(value, fromUnit, toUnit)       — pure unit-to-unit
//     .convertCategory(value, cat, from, to)  — category-aware convert
//     .format(canonicalValue, category)       — { value, unit, label }
//     .label(category)                        — string for current sys
//     .readInput(elementId)                   — returns canonical num
//     .readInputs(idList)                     — bulk read
//     .writeOutput(id, canonical, category)   — write display value
//     .writeOutputs(map)                      — bulk write
//     .tagInput(elementId, category)          — tag + label-rewrite
//     .tagOutput(elementId, category)         — tag for output walker
//     .applyManifest(routeName)               — tag fields for a route
//     .applyAllManifests()                    — tag every known field
//     .renderToggle(container)                — paint the toggle
//     .entryUnits(category)                   — [{unit, own}] units a value may be typed in
//     .parseEntry(category, text, opts)       — '150 bar' → {value, unit, basisNote} | {error}
//     .openEntry(element, text)               — the entry box on a number field
//     .unitButtons(root)                      — the unit buttons at the number fields of root (6.3), after a page drew fields without a tag
//     .entryNow / entryBack / entryNote / typeInto — the same box for the page kit (6.3): read, take back, note, write
//     .CATEGORIES                             — read-only reference
//     .MANIFEST                               — read-only reference
//
//   Custom event:
//     'wts:unit-system-changed'  fired on document, detail.system
//
//   localStorage:
//     'wts_unit_system' = 'imperial' | 'metric'
//
// CONVENTIONS
//   - Single outer IIFE, 'use strict'.
//   - Pure vanilla JS, no external deps.
//   - Defensive against missing DOM elements (every getElementById
//     call handles null).
//   - Idempotent — setSystem('metric') twice is a no-op the 2nd time.
//   - Hidden by default = no-op: if no toggle is rendered, every
//     calculator behaves exactly as it does today.
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var G       = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});
    var STORAGE_KEY = 'wts_unit_system';

    // ───────────────────────────────────────────────────────────────
    // Tiny env shims
    // ───────────────────────────────────────────────────────────────
    function _log() {
        if (typeof console !== 'undefined' && console.log) {
            try { console.log.apply(console, arguments); } catch (e) {}
        }
    }
    function _warn() {
        if (typeof console !== 'undefined' && console.warn) {
            try { console.warn.apply(console, arguments); } catch (e) {}
        }
    }
    function _err() {
        if (typeof console !== 'undefined' && console.error) {
            try { console.error.apply(console, arguments); } catch (e) {}
        }
    }

    // ───────────────────────────────────────────────────────────────
    // CATEGORY TABLE — defines imperial + metric units, conversion
    // factors, and pretty labels for every kind of dimensional value
    // used across the Well Testing Suite.
    //
    // Conversion model (per-side):
    //   For each side we store (factor, offset) such that
    //
    //       internal_metric_value = (display_value - offset) * factor
    //
    //   Inverse:
    //
    //       display_value = internal_metric_value / factor + offset
    //
    //   Examples:
    //     pressure imperial (psi):  metric_kPa = (psi - 0) * 6.89476
    //     pressure metric  (kPa):   metric_kPa = (kPa - 0) * 1
    //     temperature imperial:     C = (F - 32) * 5/9
    //     temperature metric:       C = (C - 0) * 1
    //
    //   For categories where the units are numerically identical
    //   (md/mD, cp/mPa·s, ppm, %, voltage, etc.) both factors = 1
    //   and tagging is harmless.
    //
    //   The metric side's factor is normally 1 (it IS the canonical
    //   metric reference), but for categories with no offset it's
    //   safe to use any consistent pair.
    // ───────────────────────────────────────────────────────────────
    var CATEGORIES = {
        // Pressure (gauge or absolute — both convert with the same
        // factor; no offset because we treat 0 as 0 in both systems).
        pressure: {
            imperial: { unit: 'psi',  label: 'psi',  factor: 6.89476, offset: 0 },
            metric:   { unit: 'kPa',  label: 'kPa',  factor: 1,       offset: 0 }
        },
        // 4.7 (units-04): ABSOLUTE pressure. Same factor as 'pressure' (canonical psia,
        // stored values unchanged); the labels keep the basis: psia / kPa(a), next to
        // pressureG psig / kPa(g). 'pressure' (psi / kPa) is left for differences
        // (drawdown, ΔP, margins) and stresses.
        pressureA: {
            imperial: { unit: 'psia', label: 'psia',   factor: 6.89476, offset: 0 },
            metric:   { unit: 'kPa',  label: 'kPa(a)', factor: 1,       offset: 0 }
        },
        pressureG: {
            imperial: { unit: 'psig', label: 'psig', factor: 6.89476, offset: 0 },
            metric:   { unit: 'kPa',  label: 'kPa(g)', factor: 1,     offset: 0 }
        },
        pressureSmall: {
            imperial: { unit: 'inH2O', label: 'inH2O', factor: 2.49089, offset: 0 },
            metric:   { unit: 'mbar',  label: 'mbar',  factor: 1,       offset: 0 }
        },
        // Orifice-meter differential: inH2O at 60 °F (AGA-3 N3 = 27.707
        // inH2O/psi -> 68.94757/27.707 = 2.48845 mbar), not the 39.2 °F
        // column of pressureSmall (G2 verifier: -0.05 %).
        pressureSmall60: {
            imperial: { unit: 'inH2O', label: 'inH2O', factor: 2.48845, offset: 0 },
            metric:   { unit: 'mbar',  label: 'mbar',  factor: 1,       offset: 0 }
        },
        // Absolute base (standard / contract) pressure of gas volumes. Same
        // factor as `pressure`, but shown to 3 decimals in kPa so the standard
        // atmosphere reads 101.325 kPa (the generic ≥ 100 rule gave 101.3,
        // which re-typed is 14.692 psia) and the label keeps "psia".
        pressureBase: {
            imperial: { unit: 'psia', label: 'psia', factor: 6.89476, offset: 0, dp: 4 },
            metric:   { unit: 'kPa',  label: 'kPa(a)', factor: 1,     offset: 0, dp: 3 }
        },
        // Temperature with offset.
        temperature: {
            imperial: { unit: 'F',  label: '°F', factor: 5/9, offset: 32 },
            // 4.6.2 (units-10): 2 dp in °C (60 °F shows 15.56, not 15.5556); the
            // canonical value stays exact through the memo (see _convertInputEl).
            metric:   { unit: 'C',  label: '°C', factor: 1,   offset: 0, dp: 2 }
        },
        // Absolute temperature (no offset).
        tempAbsolute: {
            imperial: { unit: 'R',  label: '°R', factor: 5/9, offset: 0 },
            metric:   { unit: 'K',  label: 'K',  factor: 1,   offset: 0 }
        },
        // Length.
        length: {
            imperial: { unit: 'ft', label: 'ft', factor: 0.3048, offset: 0 },
            metric:   { unit: 'm',  label: 'm',  factor: 1,      offset: 0, dp: 3 }   // 4.6.2 (units-10)
        },
        lengthSmall: {
            imperial: { unit: 'in', label: 'in', factor: 25.4, offset: 0 },
            metric:   { unit: 'mm', label: 'mm', factor: 1,    offset: 0 }
        },
        // Tank dimensions — metric is ALWAYS centimetres (never a mix
        // of m and mm). Canonical reference is mm, same as lengthSmall.
        // Optional 'dp' = decimals kept when a value is converted on a
        // unit flip (2 dp in cm keeps x.xx in -> cm exact: 1 in = 2.54 cm).
        lengthCm: {
            imperial: { unit: 'in', label: 'in', factor: 25.4,  offset: 0, dp: 4 },
            metric:   { unit: 'cm', label: 'cm', factor: 10,    offset: 0, dp: 2 }
        },
        lengthFtCm: {
            imperial: { unit: 'ft', label: 'ft', factor: 304.8, offset: 0, dp: 4 },
            metric:   { unit: 'cm', label: 'cm', factor: 10,    offset: 0, dp: 2 }
        },
        // Area.
        area: {
            imperial: { unit: 'ft2', label: 'ft²', factor: 0.092903, offset: 0 },
            metric:   { unit: 'm2',  label: 'm²',  factor: 1,        offset: 0 }
        },
        // Volume.
        volume: {
            imperial: { unit: 'bbl', label: 'bbl', factor: 0.158987, offset: 0 },
            metric:   { unit: 'm3',  label: 'm³',  factor: 1,        offset: 0 }
        },
        // 4.6.2 (metering-01): meter / totalizer readings and tank gauges that a
        // calculation DIFFERENCES (final − initial). Same units and factor as
        // 'volume', but a flip keeps 4 decimals on both sides (0.1 L in m³,
        // 0.0001 bbl) instead of the generic 1 dp at >= 100, so re-typing a shown
        // reading of 123,456.78 bbl (19,628.03 m³) moves a 10 bbl difference by
        // < 0.01 % (MPMS 12.2 discrimination 0.01 bbl / 0.001 m³).
        volumeReading: {
            imperial: { unit: 'bbl', label: 'bbl', factor: 0.158987, offset: 0, dp: 4 },
            metric:   { unit: 'm3',  label: 'm³',  factor: 1,        offset: 0, dp: 4 }
        },
        volumeSmall: {
            imperial: { unit: 'gal', label: 'gal', factor: 3.78541, offset: 0 },
            metric:   { unit: 'L',   label: 'L',   factor: 1,       offset: 0 }
        },
        // Gas volume / rate (canonical = m³, so MMSCF -> 28316.8 m³;
        // the metric unit is 1000 m³, so factor on metric = 1000). Label
        // "10³ Sm³" — "Mm³" reads as million m³ (audit G2). 4.7 (units-07):
        // every STANDARD gas volume is labelled Sm³ (it was m³/d here and
        // Sm³/d on other pages); by default an Sm³ is at the same base as the
        // scf (a pure volume factor), the optional metric gas basis (Sm³ at
        // 15 °C / 101.325 kPa, GAS_STD below) scales these factors.
        gasVolume: {
            imperial: { unit: 'MMSCF', label: 'MMSCF',  factor: 28316.8, offset: 0 },
            metric:   { unit: 'Mm3',   label: '10³ Sm³', factor: 1000,   offset: 0 }
        },
        gasRate: {
            imperial: { unit: 'MMSCFD', label: 'MMSCFD',   factor: 28316.8, offset: 0 },
            metric:   { unit: 'Mm3/d',  label: '10³ Sm³/d', factor: 1000,   offset: 0 }
        },
        gasRateSmall: {
            imperial: { unit: 'MSCFD', label: 'MSCFD', factor: 28.3168, offset: 0 },
            metric:   { unit: 'm3/d',  label: 'Sm³/d', factor: 1,       offset: 0 }
        },
        // Liquid rate.
        liquidRate: {
            imperial: { unit: 'bbl/d', label: 'BPD',  factor: 0.158987, offset: 0 },
            metric:   { unit: 'm3/d',  label: 'm³/d', factor: 1,        offset: 0 }
        },
        // Pipe capacity (volume per length): bbl/ft <-> m³/m.
        capacity: {
            imperial: { unit: 'bbl/ft', label: 'bbl/ft', factor: 0.158987294928 / 0.3048, offset: 0 },
            metric:   { unit: 'm3/m',   label: 'm³/m',   factor: 1,                        offset: 0 }
        },
        liquidRateSmall: {
            imperial: { unit: 'gal/min', label: 'gpm',   factor: 3.78541, offset: 0 },
            metric:   { unit: 'L/min',   label: 'L/min', factor: 1,       offset: 0 }
        },
        // Mass.
        mass: {
            imperial: { unit: 'lb', label: 'lb', factor: 0.453592, offset: 0 },
            metric:   { unit: 'kg', label: 'kg', factor: 1,        offset: 0 }
        },
        // Short ton (2000 lb) <-> metric tonne.
        massTon: {
            imperial: { unit: 'ton', label: 'tons',   factor: 907.18474, offset: 0 },
            metric:   { unit: 't',   label: 'tonnes', factor: 1000,      offset: 0 }
        },
        massRate: {
            imperial: { unit: 'lb/hr', label: 'lb/hr', factor: 0.453592, offset: 0 },
            metric:   { unit: 'kg/hr', label: 'kg/hr', factor: 1,        offset: 0 }
        },
        // Density.
        density: {
            imperial: { unit: 'lb/ft3', label: 'lb/ft³', factor: 16.0185, offset: 0 },
            metric:   { unit: 'kg/m3',  label: 'kg/m³',  factor: 1,       offset: 0 }
        },
        densityLiquid: {
            imperial: { unit: 'lb/gal', label: 'ppg',  factor: 0.119826, offset: 0 },
            metric:   { unit: 'kg/L',   label: 'kg/L', factor: 1,        offset: 0 }
        },
        // Viscosity (numerically identical in both systems).
        viscosity: {
            imperial: { unit: 'cp',   label: 'cp',    factor: 1, offset: 0 },
            metric:   { unit: 'mPas', label: 'mPa·s', factor: 1, offset: 0 }
        },
        // Velocity.
        velocity: {
            imperial: { unit: 'ft/s', label: 'ft/s', factor: 0.3048, offset: 0 },
            metric:   { unit: 'm/s',  label: 'm/s',  factor: 1,      offset: 0 }
        },
        // Permeability — md and mD are numerically identical.
        permeability: {
            imperial: { unit: 'md', label: 'md', factor: 1, offset: 0 },
            metric:   { unit: 'mD', label: 'mD', factor: 1, offset: 0 }
        },
        permThickness: {
            imperial: { unit: 'mdft', label: 'md·ft', factor: 0.3048, offset: 0 },
            metric:   { unit: 'mDm',  label: 'mD·m',  factor: 1,      offset: 0 }
        },
        // Compressibility — 1/pressure inverts (1/psi to 1/kPa
        // divides by 6.89476).
        compressibility: {
            imperial: { unit: '1/psi', label: '1/psi', factor: 1 / 6.89476, offset: 0 },
            metric:   { unit: '1/kPa', label: '1/kPa', factor: 1,           offset: 0 }
        },
        // Stiffness of rock (plane-strain or Young's modulus): a DFIT enters it in million psi, core and log reports give GPa.
        modulus: {
            imperial: { unit: 'Mpsi', label: 'Mpsi', factor: 6.89476, offset: 0 },
            metric:   { unit: 'GPa',  label: 'GPa',  factor: 1,       offset: 0 }
        },
        // Power.
        power: {
            imperial: { unit: 'hp', label: 'hp', factor: 0.7457, offset: 0 },
            metric:   { unit: 'kW', label: 'kW', factor: 1,      offset: 0 }
        },
        powerLarge: {
            imperial: { unit: 'MMBTU/hr', label: 'MMBtu/hr', factor: 293.071, offset: 0 },
            metric:   { unit: 'kW',       label: 'kW',       factor: 1,       offset: 0 }
        },
        // Energy.
        energy: {
            imperial: { unit: 'Btu', label: 'Btu', factor: 1.05506, offset: 0 },
            metric:   { unit: 'kJ',  label: 'kJ',  factor: 1,       offset: 0 }
        },
        // Heating value (energy per gas volume).
        heatingValue: {
            imperial: { unit: 'BTU/SCF', label: 'BTU/SCF', factor: 0.0372589, offset: 0 },
            metric:   { unit: 'MJ/m3',   label: 'MJ/Sm³',  factor: 1,         offset: 0 }
        },
        // Force.
        force: {
            imperial: { unit: 'lbf', label: 'lbf', factor: 4.44822, offset: 0 },
            metric:   { unit: 'N',   label: 'N',   factor: 1,       offset: 0 }
        },
        // Torque.
        torque: {
            imperial: { unit: 'lbfft', label: 'lbf·ft', factor: 1.35582, offset: 0 },
            metric:   { unit: 'Nm',    label: 'N·m',    factor: 1,       offset: 0 }
        },
        // Radiation flux.
        radiation: {
            imperial: { unit: 'Btu/hr/ft2', label: 'Btu/hr/ft²', factor: 0.003154, offset: 0 },
            metric:   { unit: 'kW/m2',      label: 'kW/m²',      factor: 1,        offset: 0 }
        },
        heatTransfer: {
            imperial: { unit: 'Btu/hr/F', label: 'Btu/hr/°F', factor: 0.5275, offset: 0 },
            metric:   { unit: 'W/K',      label: 'W/K',       factor: 1,      offset: 0 }
        },
        // v3.1: liquid product volume per mass (e.g. H2S scavenger consumption):
        // 1 US gal/lb = 3.785411784 L / 0.45359237 kg = 8.34540 L/kg.
        volPerMass: {
            imperial: { unit: 'gal/lb', label: 'US gal/lb', factor: 8.34540445, offset: 0 },
            metric:   { unit: 'L/kg',   label: 'L/kg',      factor: 1,          offset: 0 }
        },
        // Voltage / current / frequency / count — no conversion needed.
        voltage:    { imperial: { unit: 'V',   label: 'V',   factor: 1, offset: 0 }, metric: { unit: 'V',   label: 'V',   factor: 1, offset: 0 } },
        current:    { imperial: { unit: 'A',   label: 'A',   factor: 1, offset: 0 }, metric: { unit: 'A',   label: 'A',   factor: 1, offset: 0 } },
        currentSm:  { imperial: { unit: 'mA',  label: 'mA',  factor: 1, offset: 0 }, metric: { unit: 'mA',  label: 'mA',  factor: 1, offset: 0 } },
        frequency:  { imperial: { unit: 'Hz',  label: 'Hz',  factor: 1, offset: 0 }, metric: { unit: 'Hz',  label: 'Hz',  factor: 1, offset: 0 } },
        powerFactor:{ imperial: { unit: 'pf',  label: '',    factor: 1, offset: 0 }, metric: { unit: 'pf',  label: '',    factor: 1, offset: 0 } },
        powerKw:    { imperial: { unit: 'kW',  label: 'kW',  factor: 1, offset: 0 }, metric: { unit: 'kW',  label: 'kW',  factor: 1, offset: 0 } },
        // Concentration / dimensionless / sg / api.
        concentration: { imperial: { unit: 'ppm', label: 'ppm', factor: 1, offset: 0 }, metric: { unit: 'ppm', label: 'ppm', factor: 1, offset: 0 } },
        percent:       { imperial: { unit: '%',   label: '%',   factor: 1, offset: 0 }, metric: { unit: '%',   label: '%',   factor: 1, offset: 0 } },
        sg:            { imperial: { unit: 'sg',  label: '',    factor: 1, offset: 0 }, metric: { unit: 'sg',  label: '',    factor: 1, offset: 0 } },
        api:           { imperial: { unit: 'API', label: '°API', factor: 1, offset: 0 }, metric: { unit: 'API', label: '°API', factor: 1, offset: 0 } },
        dimensionless: { imperial: { unit: '',    label: '',    factor: 1, offset: 0 }, metric: { unit: '',    label: '',    factor: 1, offset: 0 } },
        count:         { imperial: { unit: '',    label: '',    factor: 1, offset: 0 }, metric: { unit: '',    label: '',    factor: 1, offset: 0 } },
        // Acoustic / engineering ratios.
        noise:    { imperial: { unit: 'dBA',  label: 'dBA',  factor: 1, offset: 0 }, metric: { unit: 'dBA',  label: 'dBA',  factor: 1, offset: 0 } },
        ratio:    { imperial: { unit: '',     label: '',     factor: 1, offset: 0 }, metric: { unit: '',     label: '',     factor: 1, offset: 0 } },
        // Gas-oil ratio: 1 scf/STB = 0.0283168 m³ / 0.158987 m³ = 0.178108 sm³/sm³.
        gor:      { imperial: { unit: 'scf/stb', label: 'SCF/STB', factor: 0.0283168466 / 0.158987294928, offset: 0 }, metric: { unit: 'sm3/sm3', label: 'Sm³/Sm³', factor: 1, offset: 0 } },
        // Condensate-gas ratio: 1 bbl/MMscf = 0.158987 m³ / 28316.8 m³ = 5.61458 m³/10⁶ m³.
        cgr:      { imperial: { unit: 'bbl/MMscf', label: 'bbl/MMscf', factor: 0.158987294928 / 28316.8466 * 1e6, offset: 0 }, metric: { unit: 'm3/1e6m3', label: 'm³/10⁶ Sm³', factor: 1, offset: 0 } },
        // Productivity index: 1 STB/d/psi = 0.158987 m³/d / 6.89476 kPa = 0.0230592 m³/d/kPa.
        productivityIndex: { imperial: { unit: 'stb/d/psi', label: 'STB/d/psi', factor: 0.158987 / 6.89476, offset: 0 }, metric: { unit: 'm3/d/kPa', label: 'm³/d/kPa', factor: 1, offset: 0 } },
        time:     { imperial: { unit: 'hr',   label: 'hr',   factor: 1, offset: 0 }, metric: { unit: 'hr',   label: 'hr',   factor: 1, offset: 0 } },
        timeMin:  { imperial: { unit: 'min',  label: 'min',  factor: 1, offset: 0 }, metric: { unit: 'min',  label: 'min',  factor: 1, offset: 0 } },
        // Mass-flow specific to compressors (SCFM): no conversion (pure rate).
        airFlow:  { imperial: { unit: 'SCFM', label: 'SCFM', factor: 1, offset: 0 }, metric: { unit: 'SCFM', label: 'SCFM', factor: 1, offset: 0 } },
        // ── Round-5 pages (ESD, hydrate, liquid line, pipe life) ──
        // Section / vessel volume in cubic feet.
        volumeFt3: {
            imperial: { unit: 'ft3', label: 'ft³', factor: 0.028316846592, offset: 0 },
            metric:   { unit: 'm3',  label: 'm³',  factor: 1,              offset: 0 }
        },
        // Standard gas volume: scf <-> Sm³ at the SAME base conditions
        // (pure volume factor; see WTS_baseConditions for the basis).
        gasVolumeStd: {
            imperial: { unit: 'scf', label: 'scf', factor: 0.028316846592, offset: 0 },
            metric:   { unit: 'Sm3', label: 'Sm³', factor: 1,              offset: 0 }
        },
        // Temperature DIFFERENCE (safety margins, depressions): no offset.
        tempDelta: {
            imperial: { unit: 'dF', label: '°F', factor: 5 / 9, offset: 0 },
            metric:   { unit: 'dC', label: '°C', factor: 1,     offset: 0, dp: 2 }
        },
        // Wind speed.
        windSpeed: {
            imperial: { unit: 'mph', label: 'mph', factor: 0.44704, offset: 0 },
            metric:   { unit: 'm/s', label: 'm/s', factor: 1,       offset: 0 }
        },
        // Wall-loss rate: mils per year <-> mm per year.
        erosionRate: {
            imperial: { unit: 'mpy',  label: 'mpy',  factor: 0.0254, offset: 0 },
            metric:   { unit: 'mm/y', label: 'mm/y', factor: 1,      offset: 0 }
        },
        // Sand loading per standard gas volume: lb/MMscf <-> kg/10⁶ Sm³
        // (0.45359237 kg / 0.0283168466 10⁶ m³ = 16.0185).
        sandLoading: {
            imperial: { unit: 'lb/MMscf',  label: 'lb/MMscf',   factor: 0.45359237 / 0.028316846592, offset: 0 },
            metric:   { unit: 'kg/1e6Sm3', label: 'kg/10⁶ Sm³', factor: 1,                            offset: 0 }
        },
        // Sand in a produced liquid (6.6): lb per 1000 bbl <-> g/m³ (453.59237 g / 158.987294928 m³ = 2.85301).
        sandLiquid: {
            imperial: { unit: 'lb/1000 bbl', label: 'lb/1000 bbl', factor: 453.59237 / 158.987294928, offset: 0 },
            metric:   { unit: 'g/m3',        label: 'g/m³',        factor: 1,                         offset: 0 }
        },
        // 5.3 Wave 0 (docs/V5X-PLAN.md §5.3.4 / §5.3.5): drilling-fluid rheology and trip speed (appended; unitTable() is first-wins, so no
        // existing spelling changes category). Shear stress (yield point τy, wall stress τw) in lbf/100 ft² ↔ Pa, consistency index K in
        // lbf·sⁿ/100 ft² ↔ Pa·sⁿ: 1 lbf/100 ft² = 4.4482216152605 N / 9.290304 m² = 0.47880259 Pa (exact definitions). Dial readings and a YP
        // in dial units are NOT this category (R-DIAL: the page shows YP as 1.0678 × 0.4788026 Pa per dial unit). Trip speed ft/min ↔ m/min.
        shearStress: {
            imperial: { unit: 'lbf/100ft2', label: 'lbf/100 ft²', factor: 4.4482216152605 / 9.290304, offset: 0 },
            metric:   { unit: 'Pa',         label: 'Pa',          factor: 1,                          offset: 0 }
        },
        consistency: {
            imperial: { unit: 'lbf.s^n/100ft2', label: 'lbf·sⁿ/100 ft²', factor: 4.4482216152605 / 9.290304, offset: 0 },
            metric:   { unit: 'Pa.s^n',         label: 'Pa·sⁿ',          factor: 1,                          offset: 0 }
        },
        tripSpeed: {
            imperial: { unit: 'ft/min', label: 'ft/min', factor: 0.3048, offset: 0 },
            metric:   { unit: 'm/min',  label: 'm/min',  factor: 1,      offset: 0 }
        }
    };

    // ───────────────────────────────────────────────────────────────
    // CONVERSION CORE
    //
    // _convertValue(v, fromCfg, toCfg)
    //   Generic offset+factor conversion via a canonical metric
    //   reference. Both sides specify (factor, offset) such that
    //
    //     metric_canonical = (display - offset) * factor
    //     display          = metric_canonical / factor + offset
    //
    //   So to convert FROM the from-side TO the to-side:
    //     1. intermediate = (value - fromCfg.offset) * fromCfg.factor
    //                       (now a metric-canonical number)
    //     2. result       = intermediate / toCfg.factor + toCfg.offset
    // ───────────────────────────────────────────────────────────────
    function _convertValue(value, fromCfg, toCfg) {
        if (typeof value !== 'number' || !isFinite(value)) return NaN;
        if (!fromCfg || !toCfg) return value;
        // From -> metric canonical.
        var intermediate = (value - (fromCfg.offset || 0)) * (fromCfg.factor || 1);
        // Metric canonical -> To.
        var result = intermediate / (toCfg.factor || 1) + (toCfg.offset || 0);
        return result;
    }

    // 6.6: a field whose page has always STORED another unit than the Field unit of its quantity (Heater: °C). tagInput(id, 'temperature', {stored: 'degC'}) gives it a
    // quantity of its own, 'temperature@degC', made when it is first asked for and out of every list of quantities: 'imperial' is the STORED unit there, as it is the
    // stored unit for all the others, 'metric' the Metric one, 'field' the one that is shown in Field units. So every reader that takes 'imperial' for "as stored" is
    // right, and only the places that ask for the unit on the screen go through _shown(): in Field units the field reads 68 °F, holds, saves, calculates and reports 20 °C.
    function _storedCat(category, stored) {
        var base = CATEGORIES[category], key = category + '@' + stored, d = base && _entryDef(category, stored); if (!base || !d) return category;
        if (!CATEGORIES[key]) Object.defineProperty(CATEGORIES, key, { enumerable: false, configurable: true, value: { of: category, imperial: { unit: stored, label: d.u, factor: d.f, offset: d.o || 0 }, metric: base.metric, field: base.imperial } });
        return key;
    }
    function _shown(category, system) { var c = CATEGORIES[category]; system = system || _state.system; return system === 'imperial' && c && c.field ? 'field' : system; }

    function convertCategory(value, category, fromSystem, toSystem) {
        if (fromSystem === toSystem) return value;
        var cat = CATEGORIES[category];
        if (!cat) {
            _warn('[WTS_units] Unknown category:', category);
            return value;
        }
        var fromCfg = cat[fromSystem];
        var toCfg   = cat[toSystem];
        if (!fromCfg || !toCfg) {
            _warn('[WTS_units] Missing system config for', category, fromSystem, toSystem);
            return value;
        }
        return _convertValue(value, fromCfg, toCfg);
    }

    // Unit-name based convert. Look the unit up across all categories
    // (first match wins). Useful for one-off conversions where caller
    // has a free-form unit name.
    function convertByUnit(value, fromUnit, toUnit) {
        if (fromUnit === toUnit) return value;
        var fromCfg = null, toCfg = null;
        var keys = Object.keys(CATEGORIES);
        for (var i = 0; i < keys.length; i++) {
            var cat = CATEGORIES[keys[i]];
            if (!fromCfg) {
                if (cat.imperial && cat.imperial.unit === fromUnit) fromCfg = cat.imperial;
                else if (cat.metric && cat.metric.unit === fromUnit) fromCfg = cat.metric;
            }
            if (!toCfg) {
                if (cat.imperial && cat.imperial.unit === toUnit) toCfg = cat.imperial;
                else if (cat.metric && cat.metric.unit === toUnit) toCfg = cat.metric;
            }
            if (fromCfg && toCfg) break;
        }
        if (!fromCfg || !toCfg) return value;
        return _convertValue(value, fromCfg, toCfg);
    }

    // ───────────────────────────────────────────────────────────────
    // MANIFEST — every input/output ID we know about, mapped to its
    // unit category. Built by walking the host HTML's render*
    // functions. Outputs are mostly dynamic so we focus on inputs;
    // the calculate-button wrapper does live conversion of inputs
    // and we let calculators write outputs in canonical (imperial)
    // units, then post-convert any tagged outputs.
    //
    // PRIORITY tier 1 (full coverage): wts, flare, aga3, choke,
    //   chokeflow, dca, pta, gascalc, fluid, tank, vessel, sep,
    //   seprate, sephand, heater, pipesz.
    //
    // TIER 2: oilgas, mcfshr, casing, chokecnv, analogsig, pumpsz,
    //   bottomsup, solgor, elec, chem, prv, turbmeter, aircomp,
    //   gensz, cablesz, vdrop, flamearr, arc.
    //
    // (UnitsConverter, ReleaseNotes, GAEvents, ClientInfo, Home,
    // PRiSM are intentionally left out — either they have no inputs
    // needing conversion, or they're already-bilingual or
    // count-based.)
    // ───────────────────────────────────────────────────────────────
    var MANIFEST = {
        wts: {
            inputs: {
                wts_Pwh:     'pressureG',
                wts_Twh:     'temperature',
                wts_Qg:      'gasRate',
                wts_Qo:      'liquidRate',
                wts_Qw:      'liquidRate',
                wts_SGg:     'sg',
                wts_API:     'api',
                wts_bean:    'count',
                wts_Cd:      'dimensionless',
                wts_Thtr:    'temperature',
                wts_htrEff:  'percent',
                wts_Psep:    'pressureG',
                wts_Cfac:    'dimensionless',  // C-factor (API RP 14E)
                wts_eps:     'lengthSmall',    // pipe roughness in inches
                wts_len1: 'length', wts_len2: 'length', wts_len3: 'length',
                wts_len4: 'length', wts_len5: 'length', wts_len6: 'length',
                // 4.6.2 (units-05): the Dynamic Simulation inputs follow the unit system like their neighbours (calcWTS reads
                // them in field units and clamps there). Left in field units on purpose: Surge Tank Pressure (psig, 0-30; D28),
                // the desander rating class (a select), the liquid sand rate (lb/1000 bbl) and the sand size (µm)
                wts_sepID: 'lengthSmall', wts_sepL: 'length', wts_surgeCap: 'volume', wts_gtCap: 'volume',
                wts_surge2Cap: 'volume', wts_dsAcc: 'volumeSmall', wts_sandGas: 'sandLoading', wts_SITHP: 'pressureG',
                wts_sepByP: 'pressureG', wts_lpLen: 'length'
            },
            outputs: {}
        },
        aga3: {
            inputs: {
                a_pD:   'lengthSmall',
                a_oD:   'lengthSmall',
                a_dP:   'pressureSmall60',  // inH2O @ 60 °F (N3 = 27.707, as the calc)
                a_Ps:   'pressureG',
                a_Tf:   'temperature',
                a_SG:   'sg',
                a_CO2:  'percent',
                a_H2S:  'percent',
                a_N2:   'percent',
                a_Tb:   'temperature',
                a_Pb:   'pressureBase',
                a_Patm: 'pressureA',    // 4.8: local atmospheric pressure (metering-08)
                a_mu:   'viscosity'     // 4.8: gas viscosity (metering-09)
            },
            outputs: {}
        },
        choke: {
            inputs: {
                c_P1:   'pressureG',   // dual choke inputs are gauge (G1 audit)
                c_P3:   'pressureG',
                c_T:    'temperature',
                c_s1:   'count',
                c_cd1:  'dimensionless',
                c_s2:   'count',
                c_cd2:  'dimensionless',
                c_SG:   'sg',
                c_API:  'api',
                c_GOR:  'gor',
                c_WC:   'percent',
                c_patm: 'pressureA'     // 4.8: local atmospheric pressure (metering-08)
            },
            outputs: {}
        },
        // Flare is authored natively in mixed units (MMSCFD + BTU/SCF,
        // everything else SI: m, m/s, °C, kW/m²) and reads its inputs
        // from closures (getFlameParams) driven by requestAnimationFrame,
        // canvas drag/wheel and resize — paths no canonical context can
        // cover. Tagging the SI fields as imperial-canonical made BOTH
        // modes lie (Imperial: "Ambient Temp (°F)" holding °C numbers;
        // Metric: 25 °C shown as -3.9 °C). Left untagged: the page shows
        // its native units in both systems and every path stays correct.
        flare: {
            inputs: {},
            outputs: {}
        },
        dca: {
            inputs: {
                d_qi:  'dimensionless',  // rate units selected via d_unit dropdown
                d_di:  'dimensionless',
                d_b:   'dimensionless',
                d_a:   'dimensionless',
                d_m:   'dimensionless',
                d_tau: 'timeMin',
                d_n:   'dimensionless',
                d_fm:  'timeMin'
            },
            outputs: {}
        },
        pta: {
            inputs: {
                p_tp:  'time',
                p_q:   'liquidRate',
                p_Bo:  'dimensionless',
                p_mu:  'viscosity',
                p_h:   'length',
                p_ct:  'compressibility',
                p_phi: 'dimensionless',
                p_rw:  'length',
                p_pwf: 'pressure'
            },
            outputs: {}
        },
        prv: {
            inputs: {
                pg_ps:  'pressureG',
                pg_pb:  'pressureG',
                pg_t:   'temperature',
                pg_mw:  'dimensionless',
                pg_k:   'dimensionless',
                pg_z:   'dimensionless',
                pg_w:   'massRate',
                ps_ps:  'pressureG',
                ps_pb:  'pressureG',
                ps_t:   'temperature',
                ps_w:   'massRate',
                pl_ps:  'pressureG',
                pl_pb:  'pressureG',
                pl_q:   'liquidRateSmall', // gpm
                pl_sg:  'sg',
                pl_mu:  'viscosity',
                // Inlet Line Check tab (v3.0: was untagged, so Metric typed kPa as psi)
                pi_ps:  'pressureG',
                pi_id:  'lengthSmall',
                pi_len: 'length',
                pi_w:   'massRate',
                pi_rho: 'density'
                // pi_f (Darcy f), pi_el / pi_gv (counts) are unit-free.
            },
            outputs: {}
        },
        chokeflow: {
            inputs: {
                cf_cs:  'count',
                cf_whp: 'pressureG',
                cf_wht: 'temperature',
                cf_sg:  'sg',
                cf_op:  'pressureG',
                cf_ocs: 'count',
                cf_gor: 'gor'
            },
            outputs: {}
        },
        gascalc: {
            inputs: {
                gv_z:   'dimensionless',
                gv_t:   'temperature',
                gv_p:   'pressureA',
                gv_q:   'gasRateSmall',  // MSCF/D
                gv_d:   'lengthSmall',
                gq_p:   'pressureA',
                gq_d:   'count',         // 64ths
                gg_pwh: 'pressureA',
                gg_sg:  'sg',
                gg_d:   'length',
                gg_t:   'tempAbsolute',
                gg_z:   'dimensionless',
                gs_p:   'pressureA',
                gs_sg:  'sg',
                gs_t:   'tempAbsolute',
                gs_z:   'dimensionless'
            },
            outputs: {}
        },
        fluid: {
            inputs: {
                fp_api:  'api',
                fp_t:    'temperature',
                fp_sg:   'sg',
                fp_api2: 'api',
                // Bubble Point and Shrinkage tabs (audit G2: were untagged).
                bp_api:  'api',
                bp_gor:  'gor',
                bp_gg:   'sg',
                bp_st:   'temperature',
                bp_sp:   'pressureG',
                bp_rt:   'temperature',
                sf_sp:   'pressureG',
                sf_st:   'temperature',
                sf_gg:   'sg',
                sf_api:  'api'
            },
            outputs: {}
        },
        tank: {
            inputs: {
                // Every tank dimension is cm in metric (in / ft imperial).
                tr_h:    'lengthCm',
                tr_l:    'lengthCm',
                tr_w:    'lengthCm',
                tr_fl:   'lengthCm',
                tv_d:    'lengthCm',
                tv_h:    'lengthCm',
                tv_fl:   'lengthCm',
                tc_d:    'lengthCm',
                tc_l:    'lengthFtCm',    // feet in imperial
                tc_fl:   'lengthCm',
                tk_v1:   'volumeReading',
                tk_v2:   'volumeReading',
                tk_t1:   'time',
                tk_t2:   'time',
                tw_ppg:  'densityLiquid',
                tw_gal:  'volumeSmall',
                tw_tare: 'massTon',       // short tons <-> tonnes
                tw_area: 'area'
            },
            outputs: {}
        },
        vessel: {
            inputs: {
                vs_tm: 'lengthSmall',
                vh_tm: 'lengthSmall',
                vs_p:  'pressureG',   // 4.7 (units-04): ASME design pressure is gauge
                vs_r:  'lengthSmall',
                vs_s:  'pressure',
                vs_e:  'dimensionless',
                vs_ca: 'lengthSmall',
                vh_p:  'pressureG',
                vh_d:  'lengthSmall',
                vh_s:  'pressure',
                vh_e:  'dimensionless',
                vh_ca: 'lengthSmall'
            },
            outputs: {}
        },
        elec: {
            inputs: {
                el_v:   'voltage',
                el_kw:  'powerKw',
                el_pf:  'powerFactor',
                el_kw2: 'powerKw',
                // el_hp is the HP side of the kW <-> HP converter — must
                // stay HP in both systems (was relabelled "(kW)" in metric).
                mp_d:   'lengthSmall',
                mp_sl:  'lengthSmall',
                mp_eff: 'percent',
                // strokes/min — unit-free count ('frequency' appended "(Hz)").
                mp_spm: 'count',
                mp_n:   'count'
            },
            outputs: {}
        },
        chem: {
            inputs: {
                ch_q:   'liquidRate',
                ch_ppm: 'concentration'
                // cl_a / cl_b / cl_d are titration volumes in ml and cl_n
                // is a normality — unit-free in both systems. (They were
                // tagged gal<->L / ppm, which relabelled "(ml)" as "(gal)"
                // and converted 29.3 ml to "110.9 L" in metric.)
            },
            outputs: {}
        },
        sep: {
            inputs: {
                sp_cap: 'volume',
                sp_lvl: 'percent',
                sp_q:   'liquidRate'
            },
            outputs: {}
        },
        bottomsup: {
            inputs: {
                bu_q:   'liquidRate',
                bu_vol: 'volume'
            },
            outputs: {}
        },
        solgor: {
            inputs: {
                sg_p:   'pressureG',
                sg_t:   'temperature',
                sg_gg:  'sg',
                sg_api: 'api',
                sg_psep: 'pressureG',     // optional V&B gas-gravity separator P (blank = sg_p)
                sg_tsep: 'temperature'    // optional V&B gas-gravity separator T (blank = sg_t)
            },
            outputs: {}
        },
        oilgas: {
            inputs: {
                og_int:   'timeMin',
                og_api:   'api',
                og_ht:    'temperature',
                og_m0:    'volumeReading',
                og_m1:    'volumeReading',
                og_olt:   'temperature',
                og_bsw:   'percent',
                og_mf:    'dimensionless',
                og_sf:    'dimensionless',
                og_run:   'lengthSmall',
                og_plate: 'lengthSmall',
                og_sp:    'pressureG',
                og_dp:    'pressureSmall60',  // inH2O @ 60 °F (N3 = 27.707)
                og_gg:    'sg',
                og_gt:    'temperature'
            },
            outputs: {}
        },
        mcfshr: {
            inputs: {
                // meter / tank readings (differenced): volumeReading (4.6.2, metering-01)
                ms_ti: 'volumeReading',
                ms_tf: 'volumeReading',
                ms_si: 'volumeReading',
                ms_sf: 'volumeReading',
                ms_ss: 'volumeReading',
                ms_api: 'api',              // 4.8: optional Table 6A CTL (metering-11)
                ms_tm: 'temperature',
                ms_tt: 'temperature'
            },
            outputs: {}
        },
        casing: {
            inputs: {
                ct_cl: 'length',
                ct_tl: 'length'
            },
            outputs: {}
        },
        chokecnv: {
            inputs: {
                // Choke conversions are unit-conversion themselves —
                // do not retag (they live across systems already).
            },
            outputs: {}
        },
        analogsig: {
            inputs: {
                as_val: 'dimensionless',
                as_lo:  'dimensionless',
                as_hi:  'dimensionless'
            },
            outputs: {}
        },
        pumpsz: {
            inputs: {
                ps_q:   'liquidRate',
                ps_api: 'api',
                ps_mu:  'viscosity',
                // ps_t (°C) and ps_hs/ps_hd/ps_ls/ps_ld (m) are SI in the
                // calc — left untagged so both systems show their native
                // units. (NB ps_t / ps_ps ids also exist on PRV, where ps_t
                // is °F — tagging is route-scoped so they don't collide.)
                ps_ps:  'pressureG',
                ps_pd:  'pressureG',
                ps_eff: 'percent',
                ps_vp:  'pressureA'
            },
            outputs: {}
        },
        seprate: {
            inputs: {
                sr_id:  'lengthSmall',
                sr_len: 'length',
                sr_nll: 'percent',
                sr_p:   'pressureG',
                sr_t:   'temperature',
                sr_qo:  'liquidRate',
                sr_qg:  'gasRate',
                sr_api: 'api',
                sr_gsg: 'sg',
                sr_bsw: 'percent'
            },
            outputs: {}
        },
        sephand: {
            inputs: {
                sh_id:     'lengthSmall',
                sh_len:    'length',
                sh_nll:    'percent',
                sh_hhll:   'percent',
                sh_oilfrac:'percent',
                sh_p:      'pressureG',
                sh_pd:     'pressureG',
                // sh_t is °C in the calc (T_C) — left untagged (native
                // °C in both systems; tagging it imperial-canonical made
                // 40 °C display as 4.4 °C in metric and "(°F)" in imperial).
                sh_zman:   'dimensionless',
                sh_qo:     'liquidRate',
                sh_qg:     'gasRate',
                sh_gsg:    'sg',
                sh_api:    'api',
                sh_bsw:    'percent',
                sh_gpcv:   'lengthSmall',
                sh_gline:  'lengthSmall',
                sh_gdan:   'lengthSmall',
                sh_olcv:   'lengthSmall',
                sh_oline:  'lengthSmall',
                sh_oturb:  'lengthSmall',
                sh_wlcv:   'lengthSmall',
                sh_wline:  'lengthSmall',
                sh_wturb:  'lengthSmall',
                sh_dplcv:  'pressure',
                sh_travel: 'percent'
            },
            outputs: {}
        },
        heater: {
            inputs: {
                ih_q:   'liquidRate',
                ih_api: 'api',
                ih_qg:  'gasRate',      // 4.8: gas through the coil
                ih_p:   'pressureG',
                ih_pdn: 'pressureG',
                // ih_ti / ih_to are °C in the calc — left untagged.
                ih_wc:  'percent',
                ih_eff: 'percent'
            },
            outputs: {}
        },
        pipesz: {
            inputs: {
                pp_p:  'pressureG',
                pp_l:  'length',
                pp_ql: 'liquidRate',
                pp_qg: 'gasRate',
                pp_sg: 'sg'
            },
            outputs: {}
        },
        flamearr: {
            inputs: {
                fa_mw: 'dimensionless',
                fa_q:  'gasRateSmall',  // MSCFD
                // fa_t is °C in the calc — left untagged.
                fa_p:  'pressureG',
                fa_dp: 'pressure'
            },
            outputs: {}
        },
        arc: {
            inputs: {
                av_qn:   'liquidRate',
                av_qmin: 'liquidRate',
                av_api:  'api',
                av_pso:  'pressureG',
                av_pdn:  'pressureG',
                av_ret:  'pressureG'
            },
            outputs: {}
        },
        turbmeter: {
            inputs: {
                tm_api:  'api',
                tm_tf:   'temperature',  // 4.6.2: was tm_t in °C, untagged (render migrates an old record)
                tm_mu:   'viscosity',
                tm_qmin: 'liquidRate',
                tm_qmax: 'liquidRate',
                tm_p:    'pressureG',
                tm_pv:   'pressureA',    // optional true vapour pressure, absolute
                tm_patm: 'pressureA',    // 4.8: local atmospheric pressure (metering-08)
                tm_dp:   'pressure'      // optional meter pressure drop at Qmax (4.6.2)
            },
            outputs: {}
        },
        aircomp: {
            inputs: {
                ac_q: 'airFlow',
                ac_p: 'pressureG'
            },
            outputs: {}
        },
        gensz: {
            inputs: {
                gs_nm: 'powerKw',
                gs_pf: 'powerFactor',
                gs_v:  'voltage'
            },
            outputs: {}
        },
        cablesz: {
            inputs: {
                cs_v:   'voltage',
                cs_i:   'current',
                cs_pf:  'powerFactor'
                // cs_l (m) and cs_amb (°C) are SI in the calc — untagged.
            },
            outputs: {}
        },
        vdrop: {
            inputs: {
                vd_v:  'voltage',
                vd_i:  'current',
                vd_pf: 'powerFactor'
                // vd_l (m) is SI in the calc — untagged.
            },
            outputs: {}
        },
        // ── Round-5 pages (prism-build/23-27). Their calcs run from click /
        // input / change events inside #pgBody (canonical context) or through
        // WTS_units.runCanonical, and format results with WTS_units.format.
        esdhi: {
            inputs: {
                wts_esdhi_volume: 'volumeFt3',
                wts_esdhi_temp:   'temperature',
                wts_esdhi_q:      'gasRate',
                wts_esdhi_sg:     'sg',
                wts_esdhi_hp:     'pressureG',
                wts_esdhi_rd:     'pressureG',
                wts_esdhi_mawp:   'pressureG'
                // wts_esdhi_tresp is seconds in both systems — untagged.
            },
            outputs: {}
        },
        esdlo: {
            inputs: {
                wts_esdlo_volume: 'volumeFt3',
                wts_esdlo_pflow:  'pressureG',
                wts_esdlo_qleak:  'gasRate',
                wts_esdlo_whsip:  'pressureG',
                wts_esdlo_margin: 'pressure',    // a pressure difference (psi)
                wts_esdlo_temp:   'temperature',
                wts_esdlo_psl:    'pressureG'
                // wts_esdlo_tresp is seconds — untagged.
            },
            outputs: {}
        },
        hydrate: {
            inputs: {
                wts_hydrate_q:      'gasRate',
                wts_hydrate_qw:     'liquidRate',
                wts_hydrate_sg:     'sg',
                wts_hydrate_safety: 'tempDelta'
                // hy_*_<i> segment fields are added below; the local injection
                // rates wts_hydrate_inj_<i> are cc/min (already metric) — untagged.
            },
            outputs: {}
        },
        liquidline: {
            inputs: {
                wts_ll_sep_p:    'pressureG',
                wts_ll_qoil:     'liquidRate',
                wts_ll_t_oil:    'temperature',
                wts_ll_sg_oil:   'sg',
                wts_ll_sg_gas:   'sg',
                wts_ll_q_gas:    'gasRate',
                wts_ll_gor:      'gor',          // read-only, derived
                wts_ll_tank_p:   'pressureG',
                wts_ll_vent_len: 'length',
                wts_ll_wind:     'windSpeed'
                // RO size (64ths) and the NPS / LCV selects are nominal — untagged.
            },
            outputs: {}
        },
        pipelife: {
            inputs: {
                wts_pl_sand: 'sandLoading',
                wts_pl_qg:   'gasRate',
                wts_pl_qo:   'liquidRate',
                wts_pl_qw:   'liquidRate',
                wts_pl_sg:   'sg',
                wts_pl_osg:  'sg'
                // wts_pl_c (legacy-fit "c"), wts_pl_dp (µm), wts_pl_rd (R/D) — unit-free / SI in both systems.
                // wts_pl_seg<i>_* segment fields are added below.
            },
            outputs: {}
        }
    };
    (function () {
        var i;
        for (i = 0; i < 4; i++) {           // 25-hydrate.js DEFAULT_NODES
            MANIFEST.hydrate.inputs['hy_up_P_' + i] = 'pressureG';
            MANIFEST.hydrate.inputs['hy_up_T_' + i] = 'temperature';
            MANIFEST.hydrate.inputs['hy_dn_P_' + i] = 'pressureG';
            MANIFEST.hydrate.inputs['hy_dn_T_' + i] = 'temperature';
            MANIFEST.hydrate.inputs['hy_tgt_' + i]  = 'temperature';
        }
        var segCats = { len: 'length', pseg: 'pressureG', tseg: 'temperature', meas: 'lengthSmall',
                        minspec: 'lengthSmall', fail: 'lengthSmall', dp: 'pressureG', dt: 'temperature' };
        for (i = 0; i < 6; i++) {           // 27-pipelife.js DEFAULT_SEGMENTS
            for (var f in segCats) MANIFEST.pipelife.inputs['wts_pl_seg' + i + '_' + f] = segCats[f];
        }
    })();

    // ───────────────────────────────────────────────────────────────
    // STATE
    // ───────────────────────────────────────────────────────────────
    var _state = {
        system: 'imperial'
    };

    function _readPersisted() {
        try {
            if (typeof localStorage !== 'undefined' && localStorage.getItem) {
                var v = localStorage.getItem(STORAGE_KEY);
                if (v === 'imperial' || v === 'metric') return v;
            }
        } catch (e) {}
        return 'imperial';
    }

    function _writePersisted(system) {
        try {
            if (typeof localStorage !== 'undefined' && localStorage.setItem) {
                (typeof WTS_lsSet === 'function' ? WTS_lsSet(STORAGE_KEY, system, { raw: true }) : localStorage.setItem(STORAGE_KEY, system));   /* ls-raw: fallback */
            }
        } catch (e) {}
    }

    _state.system = _readPersisted();

    function getSystem() { return _state.system; }

    // ───────────────────────────────────────────────────────────────
    // FORMATTING
    // ───────────────────────────────────────────────────────────────
    function _format(canonicalValue, category) {
        var cat = CATEGORIES[category];
        if (!cat) return { value: canonicalValue, unit: '', label: '' };
        var sys = _shown(category);
        var displayValue = (sys === 'imperial')
            ? canonicalValue
            : convertCategory(canonicalValue, category, 'imperial', sys);
        return {
            value: displayValue,
            unit:  cat[sys].unit,
            label: cat[sys].label
        };
    }

    function _label(category) {
        var cat = CATEGORIES[category];
        if (!cat) return '';
        return cat[_shown(category)].label;
    }

    // Rounding applied when an input is flipped between systems. A
    // category side may pin its decimals via 'dp'; otherwise the
    // legacy rule (1 dp at >= 100, else 4 dp) applies.
    function _roundForDisplay(value, category, system) {
        var cat = CATEGORIES[category];
        var cfg = cat && cat[system];
        if (cfg && typeof cfg.dp === 'number') return Number(value.toFixed(cfg.dp));
        var r = (Math.abs(value) >= 100) ? Number(value.toFixed(1)) : Number(value.toFixed(4));
        // a small value (a roughness of 0.0015 mm = 0.0000590551 in) must not read 0.0001 while 0.0000590551 is calculated
        return system !== 'metric' && Math.abs(r - value) > 1e-3 * Math.abs(value) ? Number(value.toPrecision(6)) : r;
    }

    // data-wts-dp on a field: the decimals of its metric text (a limit of 5 psi reads 34.5 kPa; the exact value is kept beside it)
    function _roundEl(el, value, category, system) {
        var d = system === 'metric' && el && el.getAttribute ? el.getAttribute('data-wts-dp') : null;
        return d ? Number(value.toFixed(+d)) : _roundForDisplay(value, category, system);
    }

    // Convert one input element's displayed value fromSys -> toSys.
    // Exact round-trip: the pre-conversion text is remembered on the
    // node, and if the field is still showing exactly what we wrote
    // when it is flipped back, the original text is restored instead
    // of re-converting a rounded number (so imperial -> metric ->
    // imperial always returns the user's original numbers).
    // Machine-precision text (a stored canonical such as 1450.37680789,
    // produced by a metric -> imperial conversion) is shown to 7
    // significant digits. Human-typed numbers never reach 8 decimals or ten
    // digits (21755.6521184), so they — and small legitimate values like
    // 0.00015 — are untouched.
    function _tidyText(s) {
        s = String(s);
        var m = /^-?(\d+)\.(\d+)$/.exec(s);
        return m && (m[2].length >= 8 || (m[1] + m[2]).replace(/^0+/, '').length >= 10) ? String(Number(parseFloat(s).toPrecision(7))) : s;
    }

    // NB: __wts_memo = { cat, sys, orig, shown, canon, k } is also read by the
    // host's universal page autosave (__ctrlValue) — keep its meaning:
    //   orig   the text before the last conversion, in system `sys`
    //   shown  the text this layer wrote; the memo counts only while the field still shows it
    //   canon  the exact canonical (imperial) text the shown text stands for, in BOTH unit systems. The shown text is rounded
    //          (15000 kPa(g) reads 2175.6 psig): without it, a look at the page in the other system changed the input
    //   k      the metric gas factor orig was shown with (a basis change makes the old metric text wrong)
    function _setMemo(el, cat, sys, orig, canon) {
        el.__wts_memo = { cat: cat, sys: sys, orig: orig, shown: String(_nget(el)), canon: canon, k: _gasK };
    }
    function _canonOf(v, cat, from) {     // shown number → canonical text (12 significant digits)
        var c = convertCategory(v, cat, from || _shown(cat), 'imperial');
        return (typeof c === 'number' && isFinite(c)) ? String(Number(c.toPrecision(12))) : null;
    }
    function _convertInputEl(el, cat, fromSys, toSys) {
        if (!el || fromSys === toSys) return;
        var cur = String(_nget(el));
        var memo = el.__wts_memo, own = !!(memo && memo.cat === cat && memo.shown === cur);
        var canon = (own && memo.canon != null) ? String(memo.canon) : null;
        if (own && memo.sys === toSys && !(toSys === 'metric' && memo.k !== undefined && memo.k !== _gasK && _gasSign(cat))) {
            try { _nset(el, _tidyText(memo.orig)); } catch (e) { return; }
            _setMemo(el, cat, fromSys, cur, canon !== null ? canon : (toSys === 'imperial' ? memo.orig : null));
            return;
        }
        var raw = parseFloat(cur);
        if (!isFinite(raw)) return;
        var converted = canon === null ? convertCategory(raw, cat, fromSys, toSys)
            : (toSys === 'imperial' ? parseFloat(canon) : convertCategory(parseFloat(canon), cat, 'imperial', toSys));
        if (typeof converted !== 'number' || !isFinite(converted)) return;
        if (canon === null) canon = fromSys === 'imperial' ? cur : _canonOf(raw, cat, fromSys);
        try { _nset(el, _roundEl(el, converted, cat, toSys)); } catch (e) { return; }
        _setMemo(el, cat, fromSys, cur, canon);
    }

    // ───────────────────────────────────────────────────────────────
    // CANONICAL CONTEXT
    //
    // Contract for every tagged input (data-wts-unit-cat):
    //   • OUTSIDE a canonical context, el.value is the text on screen
    //     (display system) — what autosave, page export / reports and
    //     any WYSIWYG reader expect.
    //   • INSIDE a canonical context, el.value returns the canonical
    //     imperial value the calculators were written for, and an
    //     assignment is taken as canonical and shown converted.
    //
    // A context is open while (a) any window.calc* / *Export(CSV|PDF)
    // function runs — they are wrapped, so button clicks, live
    // input/change recalcs, setTimeout(calc…) after render and calls
    // from other modules are all covered; (b) any input / change /
    // click / key event is being dispatched inside #pgBody (listeners
    // on #pgBody capture + bubble, so document-level listeners such as
    // autosave run outside it); (c) WTS_units.runCanonical(fn) runs.
    // Nothing is written to the DOM to achieve this (each tagged input
    // gets an own 'value' accessor that consults the context depth), so
    // there is no caret jump, no flicker, and nesting (a wrapped calc
    // called from a wrapped calc / event) can never double-convert.
    // ───────────────────────────────────────────────────────────────
    var _inDesc = null;
    try {
        if (typeof HTMLInputElement !== 'undefined' && HTMLInputElement.prototype) {
            _inDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value') || null;
        }
    } catch (e) { _inDesc = null; }
    function _isInputEl(el) {
        return !!(_inDesc && _inDesc.get && typeof HTMLInputElement !== 'undefined' && el instanceof HTMLInputElement);
    }
    // Native (display) accessors — bypass the per-element accessor.
    function _nget(el) { return _isInputEl(el) ? _inDesc.get.call(el) : el.value; }
    function _nset(el, v) { if (_isInputEl(el)) _inDesc.set.call(el, v); else el.value = v; }

    var _ctxDepth = 0;
    function _enterCanonical() { _ctxDepth++; return { done: false }; }
    function _exitCanonical(tok) {
        if (!tok || tok.done) return;
        tok.done = true;
        if (_ctxDepth > 0) _ctxDepth--;
        if (_ctxDepth === 0) { try { _syncTaggedOutputs(false); } catch (e) {} }
    }
    function runCanonical(fn, self, args) {
        var tok = _enterCanonical();
        try { return fn.apply(self, args || []); }
        finally { _exitCanonical(tok); }
    }

    // Canonical text of a tagged input (memo-exact when the field still
    // shows exactly what the units layer wrote, so an untouched default
    // reaches the calc bit-for-bit identical to imperial mode, and a value
    // typed in the other system or with a unit keeps all its digits).
    function _canonicalText(el, cat) {
        var shown = String(_nget(el));
        var memo = el.__wts_memo;
        if (memo && memo.cat === cat && memo.shown === shown && memo.canon != null) return String(memo.canon);
        if (_shown(cat) === 'imperial') return shown;
        if (memo && memo.cat === cat && memo.sys === 'imperial' && memo.shown === shown) return String(memo.orig);
        var n = parseFloat(shown);
        if (shown === '' || !isFinite(n)) return shown;
        var c = _canonOf(n, cat);
        return c === null ? shown : c;
    }
    // 4.6.2 (units-01 / process-01): show a STORED canonical (imperial) value
    // in a tagged input that already displays the active system (the host's
    // page-autosave / project restore, after tagInput ran). The text goes
    // through the category's display rounding (pressureBase keeps 101.325 kPa)
    // and the memo keeps the stored text, so the canonical read returns it
    // exactly while the field is untouched. Works in and outside a canonical
    // context (native setter). Returns
    //   null  — not applicable (untagged, not yet flipped, not a number, or an
    //           imperial text that is shown as it is): the caller writes the text itself;
    //   true  — the display text or the canonical value changed;
    //   false — nothing changed.
    function applyCanonical(el, v) {
        if (!el || !('value' in el)) return null;
        var cat = (el.dataset && el.dataset.wtsUnitCat) || (el.getAttribute && el.getAttribute('data-wts-unit-cat'));
        if (!cat || !CATEGORIES[cat] || !el.__wts_flipped) return null;
        var s = (v == null) ? '' : String(v), n = parseFloat(s), shownNew;
        if (s === '' || !isFinite(n)) return null;
        var sys = _shown(cat);
        if (sys === 'imperial') {
            shownNew = _tidyText(s);
            if (shownNew === s) return null;
        } else {
            var d = convertCategory(n, cat, 'imperial', sys);
            if (typeof d !== 'number' || !isFinite(d)) return null;
            shownNew = String(_roundEl(el, d, cat, sys));
        }
        var before = String(_nget(el));
        // Canonical value the field stands for right now (memo-exact or re-derived).
        var curCanon = parseFloat(_canonicalText(el, cat));
        if (before !== shownNew) _nset(el, shownNew);
        _setMemo(el, cat, 'imperial', s, s);
        return before !== String(_nget(el)) || curCanon !== n;
    }
    function _accGet() {
        var cat = this.getAttribute && this.getAttribute('data-wts-unit-cat');
        if (!cat || _ctxDepth === 0) return _inDesc.get.call(this);
        return _canonicalText(this, cat);
    }
    function _accSet(v) {
        var cat = this.getAttribute && this.getAttribute('data-wts-unit-cat');
        var sys = cat ? _shown(cat) : _state.system;
        if (!cat || _ctxDepth === 0 || sys === 'imperial') {
            _inDesc.set.call(this, v);
            if (_state.system === 'imperial') this.__wts_memo = null;   // a text set by a page is canonical as it stands
            return;
        }
        // Inside a canonical context an assignment is canonical imperial.
        var s = (v == null) ? '' : String(v), n = parseFloat(s);
        if (s === '' || !isFinite(n)) { _inDesc.set.call(this, v); return; }
        var d = convertCategory(n, cat, 'imperial', sys);
        if (typeof d !== 'number' || !isFinite(d)) { _inDesc.set.call(this, v); return; }
        _inDesc.set.call(this, _roundEl(this, d, cat, sys));
        _setMemo(this, cat, 'imperial', s, s);
    }
    function _installAccessor(el) {
        if (!_isInputEl(el) || el.__wts_acc) return;
        try {
            Object.defineProperty(el, 'value', { configurable: true, enumerable: true, get: _accGet, set: _accSet });
            el.__wts_acc = true;
        } catch (e) {}
    }

    // Wrap calculator entry points on window so ANY invocation (button,
    // live input/change handler, setTimeout after render, other module)
    // runs inside a canonical context. Re-run on every page change to
    // pick up late-defined functions; idempotent.
    var ENTRY_RE = /^calc[A-Z0-9_]|Export(CSV|PDF)$/;
    function _wrapEntryPoints() {
        if (!_hasWin) return 0;
        var n = 0, keys;
        try { keys = Object.keys(G); } catch (e) { return 0; }
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (!ENTRY_RE.test(k)) continue;
            var f;
            try { f = G[k]; } catch (e) { continue; }
            if (typeof f !== 'function' || f.__wtsCanon) continue;
            (function (orig, name) {
                var w = function () { return runCanonical(orig, this, arguments); };
                w.__wtsCanon = true;
                w.__wtsOrig = orig;
                try { G[name] = w; n++; } catch (e) {}
            })(f, k);
        }
        return n;
    }

    // Events dispatched inside #pgBody run in a canonical context:
    // entered in #pgBody's capture phase (after document-level capture
    // listeners such as the autosave), left in its bubble phase (before
    // document-level bubble listeners); a setTimeout fallback closes it
    // if propagation was stopped below #pgBody.
    var CTX_EVENTS = ['input', 'change', 'click', 'keydown', 'keyup'];
    var _ctxHost = null;
    function _installEventContext() {
        if (!_hasDoc) return;
        var host = _byId('pgBody');
        if (!host || host === _ctxHost || typeof host.addEventListener !== 'function') return;
        _ctxHost = host;
        CTX_EVENTS.forEach(function (type) {
            var stack = [];   // nested dispatches (a handler clicking another node) nest cleanly
            host.addEventListener(type, function () {
                while (stack.length && stack[stack.length - 1].done) stack.pop();
                var tok = _enterCanonical();
                stack.push(tok);
                if (typeof setTimeout === 'function') setTimeout(function () { _exitCanonical(tok); }, 0);
            }, true);
            host.addEventListener(type, function () {
                var tok = stack.pop();
                if (tok) _exitCanonical(tok);
            }, false);
        });
    }

    // ───────────────────────────────────────────────────────────────
    // DOM HELPERS
    // ───────────────────────────────────────────────────────────────
    function _byId(id) {
        if (!_hasDoc) return null;
        try { return document.getElementById(id); } catch (e) { return null; }
    }

    // Find the label element for an input. Strategy:
    //   1. Walk up to nearest `.fg-item` ancestor (the host's
    //      pattern). The first <label> child is the visible label.
    //   2. Fallback: previous-sibling <label>.
    //   3. Fallback: scan parent's children for the first <label>.
    function _findLabelFor(el) {
        if (!el || !el.parentNode) return null;
        var ancestor = el;
        for (var i = 0; i < 4 && ancestor && ancestor.parentNode; i++) {
            ancestor = ancestor.parentNode;
            if (ancestor && ancestor.classList && ancestor.classList.contains &&
                ancestor.classList.contains('fg-item')) {
                if (typeof ancestor.querySelector === 'function') {
                    var lab = ancestor.querySelector('label');
                    if (lab) return lab;
                }
            }
        }
        // Fallback: previous sibling.
        var prev = el.previousElementSibling || (el.previousSibling && el.previousSibling.tagName ? el.previousSibling : null);
        if (prev && prev.tagName === 'LABEL') return prev;
        // Last resort.
        if (el.parentNode && typeof el.parentNode.querySelector === 'function') {
            return el.parentNode.querySelector('label');
        }
        return null;
    }

    // Update a label text to reflect the active unit. Two modes:
    //   - If text contains a parenthesised unit ("Pressure (psig)")
    //     replace that () group with the new unit: the group that holds
    //     one of this category's unit labels, else the first group that
    //     holds any known unit label, else the FIRST group.
    //   - Otherwise append " (<unit>)".
    // Groups may nest one level, so the metric gauge label "(kPa(g))" is
    // one group: flipping back to imperial gives "(psig)", not "(kPa(psig))",
    // and "Static (line) pressure (psig)" keeps "(line)".
    //
    // For dimensionless/empty-unit categories, we do NOTHING (no
    // suffix, no rewrite) so the text stays as the author wrote it.
    var _UNIT_PAREN_RE = /\(((?:[^()]|\([^()]*\))*)\)/g;
    var _allUnitTexts = null;
    function _unitTexts(cat, into) {
        var out = into || {};
        if (!cat) return out;
        ['imperial', 'metric', 'field'].forEach(function (s) {
            var c = cat[s];
            if (!c) return;
            if (c.label) out[String(c.label).trim().toLowerCase()] = true;
            if (c.unit) out[String(c.unit).trim().toLowerCase()] = true;
        });
        return out;
    }
    function _unitParenGroup(text, category) {
        var groups = [], m;
        _UNIT_PAREN_RE.lastIndex = 0;
        while ((m = _UNIT_PAREN_RE.exec(text))) groups.push({ at: m.index, len: m[0].length, txt: m[1].trim().toLowerCase() });
        if (!groups.length) return null;
        var own = _unitTexts(CATEGORIES[category]), i;
        for (i = 0; i < groups.length; i++) if (own[groups[i].txt]) return groups[i];
        if (!_allUnitTexts) {
            _allUnitTexts = {};
            for (var k in CATEGORIES) if (Object.prototype.hasOwnProperty.call(CATEGORIES, k)) _unitTexts(CATEGORIES[k], _allUnitTexts);
        }
        for (i = 0; i < groups.length; i++) if (_allUnitTexts[groups[i].txt]) return groups[i];
        return groups[0];
    }
    function _updateLabelText(labelEl, category) {
        if (!labelEl) return;
        var lbl = _label(category);
        if (!lbl) return; // dimensionless / count / sg etc.
        var current = labelEl.textContent || labelEl.innerText || '';
        // Skip if label already shows the active unit.
        var same = current.indexOf('(' + lbl + ')');
        if (same !== -1) { _labelSpan(labelEl, category, { at: same, len: lbl.length + 2 }, current, null); return; }
        var next, g = _unitParenGroup(current, category);
        if (g) {
            next = current.slice(0, g.at) + '(' + lbl + ')' + current.slice(g.at + g.len);
        } else {
            // Append with a single leading space.
            next = current.replace(/\s+$/, '') + ' (' + lbl + ')';
        }
        if (_labelSpan(labelEl, category, g, current, lbl)) return;
        try {
            // Form labels are shown in capitals: "mPa·s" would read as megapascal and "mbar" as megabar. These two keep their case, and so
            // does every unit on a page that wraps them itself (span.u, Chemical Injection): the switch took the wrapper away.
            var own = !!(labelEl.querySelector && labelEl.querySelector('span.u'));
            var at = own || /^(mPa·s|mbar)$/.test(lbl) ? next.indexOf('(' + lbl + ')') : -1;
            labelEl.textContent = at === -1 ? next : next.slice(0, at + 1);
            if (at !== -1) {
                var sp = document.createElement('span'); if (own) sp.className = 'u'; sp.style.textTransform = 'none'; sp.textContent = lbl;
                labelEl.appendChild(sp); labelEl.appendChild(document.createTextNode(next.slice(at + 1 + lbl.length)));
            }
        } catch (e) {}
    }

    // 6.3: the label of a field is its text plus <span class="wts-lu"> (psig)</span>. textContent stays what it was, so reports, CSV and the
    // help checks read the same; the span is not shown while the unit button stands at the field (label.has-u, UI63 block of the page).
    // The other parts of the label (help marks, the source of a value) keep their place. g = {at, len} of the unit in the text, null = append;
    // lbl = the unit to write, null = it is there already. false = no <label>, or the unit runs over the edge of another part: the old way.
    function _labelSpan(lab, category, g, text, lbl) {
        if (String(lab.tagName || '').toUpperCase() !== 'LABEL' || !lab.childNodes || typeof document.createTextNode !== 'function') return false;
        var s = lab.querySelector('.wts-lu'), own = !!lab.querySelector('span.u'), i, n;
        if (!s) {
            if (!g) {
                n = lab.lastChild;
                if (n && n.nodeType === 3) n.nodeValue = n.nodeValue.replace(/\s+$/, '');
                s = document.createElement('span'); s.className = 'wts-lu'; lab.appendChild(s);
            } else {
                var pos = 0, a = null, b = null, ao = 0, bo = 0, kids = [].slice.call(lab.childNodes);
                for (i = 0; i < kids.length; i++) {
                    n = kids[i]; var L = String(n.textContent == null ? n.nodeValue || '' : n.textContent).length;
                    if (a === null && g.at < pos + L) { a = n; ao = g.at - pos; }
                    if (b === null && g.at + g.len <= pos + L) { b = n; bo = g.at + g.len - pos; break; }
                    pos += L;
                }
                if (a && a === b && a.nodeType === 1 && a.classList && !a.childElementCount && a.textContent.trim() === text.slice(g.at, g.at + g.len)) { a.classList.add('wts-lu'); s = a; }      // the page has its own element around it
                else if (!a || !b || a.nodeType !== 3 || b.nodeType !== 3) return false;
                else {
                var ta = a.nodeValue, tb = b.nodeValue; while (!g.in && ao > 0 && /\s/.test(ta.charAt(ao - 1))) ao--;
                s = document.createElement('span'); s.className = 'wts-lu';
                if (a === b) {
                    a.nodeValue = ta.slice(0, ao); s.textContent = ta.slice(ao, bo); lab.insertBefore(s, a.nextSibling);
                    if (bo < ta.length) lab.insertBefore(document.createTextNode(ta.slice(bo)), s.nextSibling);
                } else {
                    lab.insertBefore(s, a.nextSibling); a.nodeValue = ta.slice(0, ao); s.appendChild(document.createTextNode(ta.slice(ao)));
                    while (s.nextSibling && s.nextSibling !== b) s.appendChild(s.nextSibling);
                    b.nodeValue = tb.slice(bo); s.appendChild(document.createTextNode(tb.slice(0, bo)));
                }
                }
            }
        } else if (lbl !== null && g && s.textContent.trim() !== text.slice(g.at, g.at + g.len)) return false;
        if (lbl !== null) {
            var pre = s.previousSibling && s.previousSibling.nodeType === 3 && /\s$/.test(s.previousSibling.nodeValue) ? '(' : ' (';
            if (own || /^(mPa·s|mbar)$/.test(lbl)) {
                s.textContent = pre; n = document.createElement('span'); if (own) n.className = 'u'; n.style.textTransform = 'none'; n.textContent = lbl;
                s.appendChild(n); s.appendChild(document.createTextNode(')'));
            } else s.textContent = pre + lbl + ')';
        }
        return true;
    }

    // ───────────────────────────────────────────────────────────────
    // THE UNIT BUTTON (6.3): <button class="wts-u">psig</button> right after a number field that takes more than one unit. A press opens the
    // entry box; with fingers it is the way to another unit, the number pad has no letters. Not a Tab stop (the keyboard way is to type the
    // unit). A field with one unit only shows it as grey text, but only in a strip or a one-line field: elsewhere the label says it.
    //   unitButtons(root) — after a drawing: every .fg-item field of root (tagged, data-wts-entry="category|unit|word of the page", ENTRY_FIELDS);
    //   data-wts-word on a tagged field = the word of the page for its field unit
    // ───────────────────────────────────────────────────────────────
    var _many = {}, _ubSize = null, UB_MIN = 110;      // a field narrower than 110 px has no room for number and unit: typed units work there too
    function _hasMore(cat) { if (!Object.prototype.hasOwnProperty.call(_many, cat)) _many[cat] = entryUnits(cat).length > 1; return _many[cat]; }
    function _ubFit(input, w) {                        // the button stands inside the field: room for it at the right, or no button at all (78 px: the padding and a number of six digits)
        var u = input.nextElementSibling; if (!u || !u.classList || !u.classList.contains('wts-u') || !(w > 0)) return;
        input.__ubW = w; var kit = !!input.closest('.wts-strip, .wts-line, .wts-cell'), off = !kit && (w < UB_MIN || w - (u.__ubW || 0) < 78), lab = _findLabelFor(input);
        if (off !== u.classList.contains('is-off')) u.classList.toggle('is-off', off);
        input.classList.toggle('has-u', !off && !kit); if (lab) lab.classList.toggle('has-u', !off && !!lab.querySelector('.wts-lu'));
    }
    function _ubWatch(input, u) {
        if (_ubSize === null) _ubSize = typeof G.ResizeObserver === 'function' ? new G.ResizeObserver(function (L) {
            L.forEach(function (x) {
                var t = x.target, b = x.borderBoxSize, w = b ? (b.length ? b[0].inlineSize : b.inlineSize) : t.offsetWidth;
                if (t.classList.contains('wts-u')) { var i = t.previousElementSibling; if (i && w > 0) { t.__ubW = w; i.style.setProperty('--wts-ub', Math.ceil(w) + 6 + 'px'); if (i.__ubW) _ubFit(i, i.__ubW); } } else _ubFit(t, w);
            });
        }) : false;
        if (_ubSize) { try { _ubSize.observe(input, { box: 'border-box' }); _ubSize.observe(u, { box: 'border-box' }); } catch (e) { _ubSize.observe(input); _ubSize.observe(u); } }
    }
    function _unitButton(el, spec) {
        var p = el && el.parentNode, more, word, u, next, kit;
        if (!_isNumEl(el) || !p || !p.classList || !p.classList.contains('fg-item') || !el.insertAdjacentElement && !p.insertBefore) return null;
        spec = spec || _entrySpec(el); next = el.nextElementSibling; u = next && next.classList && (next.classList.contains('wts-u') || next.classList.contains('wts-u0')) ? next : null;
        more = !!spec.cat && _hasMore(spec.cat); kit = !!el.closest('.wts-strip, .wts-line, .wts-cell');
        word = spec.tagged ? spec.word || _label(spec.cat) || spec.unit || '' : spec.word || spec.unit || '';
        if (!word || (!more && !kit)) { if (u && !u.classList.contains('wts-eu')) p.removeChild(u); el.classList.remove('has-u'); return null; }
        if (u && u.classList.contains('wts-u') !== more) { p.removeChild(u); u = null; }      // wts-eu = a unit the page wrote itself because this layer has no word for it (lb/1000 bbl): it stays
        if (!u) {
            u = document.createElement(more ? 'button' : 'span'); u.className = (more ? 'wts-u' : 'wts-u0') + ' rp-skip'; u.setAttribute('data-rp-nosnap', '');
            if (more) { u.setAttribute('type', 'button'); u.setAttribute('tabindex', '-1'); }
            p.insertBefore(u, el.nextSibling);
            if (more) _ubWatch(el, u);
        }
        if (more) { el.classList.toggle('has-u', !kit && !u.classList.contains('is-off')); u.classList.toggle('wts-u--in', !kit); if (kit) u.classList.remove('is-off'); }      // a field that moved into a strip changes its look
        if (u.textContent !== word) { u.textContent = word; if (more) { u.setAttribute('aria-label', 'Unit ' + word + ', press to type another unit'); u.title = 'Type or pick another unit'; } }
        var lab = _findLabelFor(el);
        if (lab && lab.classList) {
            if (!spec.tagged && !lab.querySelector('.wts-lu')) {      // the unit words of a label nobody tagged: "Total liquid rate (BPD)"
                var t = lab.textContent || '', m = /\(([^()]*(?:\([^()]*\))?[^()]*)\)/g, x;
                while ((x = m.exec(t))) if (_ukey(x[1]) === _ukey(spec.unit) || (spec.cat && _entryDef(spec.cat, x[1]) && _entryDef(spec.cat, x[1]).u === (_entryDef(spec.cat, spec.unit) || {}).u)) { _labelSpan(lab, spec.cat, { at: x.index, len: x[0].length }, t, null); break; }
                    else if (x[1].indexOf(spec.unit + ', ') === 0) { _labelSpan(lab, spec.cat, { at: x.index + 1, len: spec.unit.length + 2, in: true }, t, null); break; }      // "(psig, 0–30)" keeps its range
            }
            lab.classList.toggle('has-u', !!lab.querySelector('.wts-lu') && !u.classList.contains('is-off'));
        }
        return u;
    }
    function _ubAll() {                                // after a page was drawn: every button is watched anew
        unitButtons(); var b = _byId('pgBody');
        if (_ubSize && b && b.querySelectorAll) [].forEach.call(b.querySelectorAll('.fg-item > .wts-u'), function (u) { if (u.previousElementSibling) _ubWatch(u.previousElementSibling, u); });
    }
    function unitButtons(root) {
        if (!_hasDoc) return 0; root = root || _byId('pgBody'); if (!root || !root.querySelectorAll) return 0; var n = 0;
        [].forEach.call(root.querySelectorAll('.fg-item > input[type="number"]'), function (el) { try { if (_unitButton(el)) n++; } catch (e) { _warn('[WTS_units] unit button', e); } });
        return n;
    }

    // ───────────────────────────────────────────────────────────────
    // TAGGING
    //
    // Tagging adds two pieces of metadata to a DOM node:
    //   - data-wts-unit-cat="<category>"            (input fields)
    //   - data-wts-unit-cat-out="<category>"        (output spans)
    //
    // The tag is also used by the Calculate-button wrapper to find
    // every input that needs swapping. Tagging is idempotent.
    // ───────────────────────────────────────────────────────────────
    //   opts.stored = the unit the page has always kept in this field ('degC', 'm', 'm/s'): the screen follows the header, everything
    //   behind it (calculation, saved value, report, min / max of the field) stays in that unit.
    function tagInput(elementId, category, opts) {
        var el = _byId(elementId);
        if (!el) return false;
        if (opts && opts.stored) category = _storedCat(category, opts.stored);
        try {
            if (el.dataset) el.dataset.wtsUnitCat = category;
            else if (el.setAttribute) el.setAttribute('data-wts-unit-cat', category);
        } catch (e) {}
        // Update the visible label to match current system.
        var labelEl = _findLabelFor(el);
        if (labelEl && CATEGORIES[category] && CATEGORIES[category].field && !el.__wtsLabel) el.__wtsLabel = (labelEl.textContent || '').replace(/\s+/g, ' ').trim();      // the label of the report: it says the stored unit
        if (labelEl) _updateLabelText(labelEl, category);
        // A freshly rendered node holds a canonical (imperial) value —
        // HTML default, loadInputs() or the page-autosave restore — so
        // show it in the active system, once. (__wts_flipped = "this
        // node's text is in the display system"; the host autosave
        // reads it.)
        if (!el.__wts_flipped) {
            el.__wts_flipped = true;
            if (_shown(category) !== 'imperial' && 'value' in el) _convertInputEl(el, category, 'imperial', _shown(category));
            else if (_isInputEl(el)) {
                var t0 = String(_nget(el)), t1 = _tidyText(t0);
                if (t1 !== t0) { _nset(el, t1); _setMemo(el, category, 'imperial', t0, t0); }
            }
        }
        _installAccessor(el);
        try { _unitButton(el); } catch (e) { _warn('[WTS_units] unit button', e); }
        return true;
    }

    function tagOutput(elementId, category) {
        var el = _byId(elementId);
        if (!el) return false;
        try {
            if (el.dataset) el.dataset.wtsUnitCatOut = category;
            else if (el.setAttribute) el.setAttribute('data-wts-unit-cat-out', category);
        } catch (e) {}
        return true;
    }

    // Tagged OUTPUTS (data-wts-unit-cat-out): calculators write canonical
    // text; convert it to the display system. Runs whenever a canonical
    // context closes (button, live recalc, timer — same path for all)
    // and on every unit flip (force = re-convert from the stored canonical).
    function _syncTaggedOutputs(force) {
        if (!_hasDoc || typeof document.querySelectorAll !== 'function') return;
        var outs;
        try { outs = document.querySelectorAll('[data-wts-unit-cat-out]'); } catch (e) { return; }
        for (var i = 0; i < outs.length; i++) {
            var out = outs[i];
            var cat = out.getAttribute('data-wts-unit-cat-out');
            if (!cat || !CATEGORIES[cat]) continue;
            var isCtl = (out.tagName === 'INPUT' || out.tagName === 'TEXTAREA');
            var text = String(isCtl ? _nget(out) : (out.textContent || ''));
            var st = out.__wts_out;
            var canon;
            if (st && st.shown === text) {
                if (!force) continue;          // still showing what we wrote
                canon = st.canon;
            } else {
                canon = parseFloat(text);      // fresh canonical text from a calc
                if (!isFinite(canon)) continue;
            }
            var shown = text;
            if (_state.system === 'metric') {
                var d = convertCategory(canon, cat, 'imperial', 'metric');
                if (typeof d !== 'number' || !isFinite(d)) continue;
                shown = (Math.abs(d) >= 100) ? d.toFixed(1) : d.toFixed(3);
            } else if (st && st.shown === text) {
                shown = st.canonText;
            }
            try {
                if (shown !== text) { if (isCtl) _nset(out, shown); else out.textContent = shown; }
            } catch (e) {}
            out.__wts_out = { canon: canon, canonText: (st && st.shown === text) ? st.canonText : text, shown: shown };
        }
    }

    // Static unit captions that are not <label>s of a tagged input, e.g.
    // a table header over a column of tagged inputs:
    //   <th data-wts-unit-label="length">Length (ft)</th>
    function _refreshUnitLabels() {
        if (!_hasDoc || typeof document.querySelectorAll !== 'function') return;
        var els;
        try { els = document.querySelectorAll('[data-wts-unit-label]'); } catch (e) { return; }
        for (var i = 0; i < els.length; i++) {
            var cat = els[i].getAttribute('data-wts-unit-label');
            if (cat && CATEGORIES[cat]) _updateLabelText(els[i], cat);
        }
    }

    // Route-scoped tagging: ids are only unique per page (ps_t is °F on
    // PRV but °C on Pump Sizing), so tag the manifest of the page on
    // screen. Unknown route -> legacy behaviour (every manifest).
    var _currentRoute = null;
    function _detectRoute() {
        if (!_hasDoc) return null;
        try {
            var b = document.querySelector('.nav-btn.active');
            return (b && b.getAttribute('data-p')) || null;
        } catch (e) { return null; }
    }
    function _applyForCurrentPage() {
        var r = _currentRoute || _detectRoute();
        var n = (r && MANIFEST[r]) ? applyManifest(r) : (r ? 0 : applyAllManifests());
        _refreshUnitLabels();
        _syncTaggedOutputs(false);
        return n;
    }

    function applyManifest(routeName) {
        var entry = MANIFEST[routeName];
        if (!entry) return 0;
        var n = 0;
        if (entry.inputs) {
            var ids = Object.keys(entry.inputs);
            for (var i = 0; i < ids.length; i++) {
                if (tagInput(ids[i], entry.inputs[ids[i]])) n++;
            }
        }
        if (entry.outputs) {
            var oids = Object.keys(entry.outputs);
            for (var j = 0; j < oids.length; j++) {
                if (tagOutput(oids[j], entry.outputs[oids[j]])) n++;
            }
        }
        return n;
    }

    function applyAllManifests() {
        var routes = Object.keys(MANIFEST);
        var total = 0;
        for (var i = 0; i < routes.length; i++) {
            total += applyManifest(routes[i]);
        }
        return total;
    }

    // ───────────────────────────────────────────────────────────────
    // READ / WRITE — the canonical-aware DOM accessors used by code
    // that wants to participate in the toggle without going through
    // the Calculate-button wrapper.
    // ───────────────────────────────────────────────────────────────
    function _categoryFor(elementId) {
        // Live tag first — ids are only unique per page.
        var live = _byId(elementId);
        if (live && live.getAttribute) {
            var lc = live.getAttribute('data-wts-unit-cat') || live.getAttribute('data-wts-unit-cat-out');
            if (lc) return lc;
        }
        var routes = Object.keys(MANIFEST);
        for (var i = 0; i < routes.length; i++) {
            var entry = MANIFEST[routes[i]];
            if (entry.inputs && entry.inputs[elementId]) return entry.inputs[elementId];
            if (entry.outputs && entry.outputs[elementId]) return entry.outputs[elementId];
        }
        // Also check live data-attribute (set by tagInput/tagOutput).
        var el = _byId(elementId);
        if (el && el.dataset) {
            if (el.dataset.wtsUnitCat) return el.dataset.wtsUnitCat;
            if (el.dataset.wtsUnitCatOut) return el.dataset.wtsUnitCatOut;
        }
        return null;
    }

    function readInput(elementId) {
        var el = _byId(elementId);
        if (!el) return NaN;
        var cat = el.getAttribute && el.getAttribute('data-wts-unit-cat');
        // Tagged: the canonical text (memo-exact). Untagged nodes hold
        // canonical values already (fresh render / no conversion).
        var raw = parseFloat(cat ? _canonicalText(el, cat) : _nget(el));
        return isFinite(raw) ? raw : NaN;
    }

    function readInputs(idList) {
        var out = {};
        if (!idList || !idList.length) return out;
        for (var i = 0; i < idList.length; i++) {
            out[idList[i]] = readInput(idList[i]);
        }
        return out;
    }

    function writeOutput(elementId, canonicalValue, category) {
        var el = _byId(elementId);
        if (!el) return false;
        var cat = category || _categoryFor(elementId);
        var v = canonicalValue;
        if (_state.system === 'metric' && cat) {
            v = convertCategory(canonicalValue, cat, 'imperial', 'metric');
        }
        var disp = (typeof v === 'number' && isFinite(v))
            ? (Math.abs(v) >= 100 ? v.toFixed(1) : v.toFixed(3))
            : '';
        try {
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') _nset(el, disp);
            else el.textContent = disp;
        } catch (e) {}
        // Remember the canonical so a unit flip re-converts it.
        if (el.getAttribute && el.getAttribute('data-wts-unit-cat-out') && typeof canonicalValue === 'number') {
            el.__wts_out = { canon: canonicalValue, canonText: String(canonicalValue), shown: disp };
        }
        return true;
    }

    function writeOutputs(map) {
        if (!map) return 0;
        var ids = Object.keys(map);
        var n = 0;
        for (var i = 0; i < ids.length; i++) {
            var entry = map[ids[i]];
            if (writeOutput(ids[i], entry.value, entry.category)) n++;
        }
        return n;
    }

    // ───────────────────────────────────────────────────────────────
    // SET-SYSTEM — the master flip. Walks every tagged input on
    // the page, converts its visible value, and rewrites its label.
    // Idempotent: if oldSystem == newSystem, returns immediately.
    // ───────────────────────────────────────────────────────────────
    // Walk every tagged input across the page and flip it fromSys -> toSys
    // (memo-exact round trip, see _convertInputEl). only(cat) limits the walk
    // (the metric gas basis re-shows the standard-gas fields only).
    function _flipAll(fromSys, toSys, only, relabel) {
        var inputs;
        try { inputs = document.querySelectorAll('[data-wts-unit-cat]'); } catch (e) { inputs = []; }
        for (var i = 0; i < inputs.length; i++) {
            var el = inputs[i];
            if (!el || !('value' in el)) continue;
            var cat = (el.dataset && el.dataset.wtsUnitCat) ||
                      (el.getAttribute && el.getAttribute('data-wts-unit-cat'));
            if (!cat || (only && !only(cat))) continue;
            _convertInputEl(el, cat, _shown(cat, fromSys), _shown(cat, toSys));
            el.__wts_flipped = true;
            if (relabel) {
                var lab = _findLabelFor(el);
                if (lab) _updateLabelText(lab, cat);
                try { _unitButton(el); } catch (e) { /* the unit is in the label */ }
            }
        }
    }

    function setSystem(newSystem) {
        if (newSystem !== 'imperial' && newSystem !== 'metric') {
            _warn('[WTS_units] Invalid system:', newSystem);
            return;
        }
        var oldSystem = _state.system;
        if (oldSystem === newSystem) return;
        var K = G.WTS_ui, left = null;   // 6.3: an open entry is finished in its own unit first; waiting cells are taken back
        try { left = K && K.settle ? K.settle('units') : null; } catch (e) { /* the kit is optional */ }
        _state.system = newSystem;
        _writePersisted(newSystem);

        if (_hasDoc && typeof document.querySelectorAll === 'function') {
            _flipAll(oldSystem, newSystem, null, true);
            _refreshUnitLabels();
            _syncTaggedOutputs(true);
        }

        // Update any visible toggle button styling.
        try { _refreshToggleVisuals(); } catch (e) {}
        try { _refreshGasSelect(); } catch (e) {}

        // Notify any live calculators.
        try {
            if (_hasDoc && typeof document.dispatchEvent === 'function' &&
                typeof CustomEvent === 'function') {
                document.dispatchEvent(new CustomEvent('wts:unit-system-changed', {
                    detail: { system: newSystem, previous: oldSystem }
                }));
            }
        } catch (e) {}
        if (left) K.done(left);
    }

    // ───────────────────────────────────────────────────────────────
    // (The old capture-phase Calculate-button swap — which rewrote the
    // inputs to canonical only for buttons whose text matched
    // /calculate|compute|run|.../ and so missed every live recalc,
    // setTimeout(calc) after render, and buttons such as "Correct to
    // 60°F" — is replaced by the CANONICAL CONTEXT above.)
    // ───────────────────────────────────────────────────────────────

    // ───────────────────────────────────────────────────────────────
    // AUTO-SAVE CANONICALISER
    //
    // The host auto-saves every edit by writing the DISPLAYED input
    // values to localStorage 'wts_<calcKey>' ('input' debounced 300 ms,
    // 'change' immediately). In metric mode those are metric numbers,
    // but loadInputs() + tagInput()'s fresh flip treat stored values as
    // canonical imperial, so on the next visit a metric value would be
    // converted twice (300 cm saved as "300", reloaded as 300 in, shown
    // as 762 cm). Once the host's write has landed we rewrite every
    // tagged field in that record back to canonical imperial, so the
    // stored values are imperial no matter which system is showing
    // (same as saveInputs() inside a calc, which runs in a canonical
    // context and therefore reads canonical values).
    // ───────────────────────────────────────────────────────────────
    var _canonTimer = null;
    var HOST_LS_PREFIX = 'wts_';

    function _canonicaliseSaved(targetId) {
        if (_state.system !== 'metric' || !targetId) return;
        if (_ctxDepth > 0) {
            if (typeof setTimeout === 'function') setTimeout(function () { _canonicaliseSaved(targetId); }, 50);
            return;
        }
        var target = _byId(targetId);
        if (!target || !('value' in target)) return;
        var ls = null;
        try { ls = (typeof localStorage !== 'undefined') ? localStorage : null; } catch (e) { ls = null; }
        if (!ls || typeof ls.key !== 'function') return;
        var keys = [];
        try {
            for (var i = 0; i < ls.length; i++) {
                var k = ls.key(i);
                if (k && k.indexOf(HOST_LS_PREFIX) === 0 && k !== STORAGE_KEY) keys.push(k);
            }
        } catch (e) { return; }
        for (var j = 0; j < keys.length; j++) {
            var data;
            try {
                var rawJson = ls.getItem(keys[j]);
                if (!rawJson || rawJson.charAt(0) !== '{') continue;
                data = JSON.parse(rawJson);
            } catch (e) { continue; }
            if (!data || typeof data !== 'object') continue;
            // Only the record the host just wrote holds the edited
            // field's live display text.
            if (data[targetId] === undefined || String(data[targetId]) !== String(target.value)) continue;
            var changed = false;
            var ids = Object.keys(data);
            for (var m = 0; m < ids.length; m++) {
                var el = _byId(ids[m]);
                if (!el || !('value' in el)) continue;
                var cat = (el.dataset && el.dataset.wtsUnitCat) ||
                          (el.getAttribute && el.getAttribute('data-wts-unit-cat'));
                if (!cat) continue;
                // Stored text differs from the display -> already canonical.
                if (String(data[ids[m]]) !== String(el.value)) continue;
                var v = parseFloat(data[ids[m]]);
                if (!isFinite(v)) continue;
                var c = convertCategory(v, cat, 'metric', 'imperial');
                if (typeof c !== 'number' || !isFinite(c)) continue;
                data[ids[m]] = String(Number(c.toPrecision(12)));
                changed = true;
            }
            if (changed) { try { (typeof WTS_lsSet === 'function' ? WTS_lsSet(keys[j], JSON.stringify(data), { raw: true }) : ls.setItem(keys[j], JSON.stringify(data))); } catch (e) {} }   /* ls-raw: fallback */
        }
    }

    var _canonInstalled = false;
    function _installAutosaveCanonicaliser() {
        if (_canonInstalled) return;
        if (!_hasDoc || typeof document.addEventListener !== 'function' || typeof setTimeout !== 'function') return;
        try {
            document.addEventListener('input', function (ev) {
                if (_state.system !== 'metric') return;
                var id = ev && ev.target && ev.target.id;
                if (!id) return;
                clearTimeout(_canonTimer);
                // Host debounce is 300 ms — land just after its write.
                _canonTimer = setTimeout(function () { _canonicaliseSaved(id); }, 400);
            }, true);
            document.addEventListener('change', function (ev) {
                if (_state.system !== 'metric') return;
                var id = ev && ev.target && ev.target.id;
                if (!id) return;
                setTimeout(function () { _canonicaliseSaved(id); }, 0);
            }, true);
            _canonInstalled = true;
        } catch (e) {}
    }

    // Installs the canonical-context plumbing: wraps window.calc* /
    // *Export(CSV|PDF) entry points and hooks #pgBody events.
    function _installCalculateWrapper() {
        _wrapEntryPoints();
        _installEventContext();
    }

    // ───────────────────────────────────────────────────────────────
    // UI — header toggle render
    //
    // Renders an inline switch:
    //
    //   Units: [Imperial] [Metric]
    //
    // The active button gets style.background = accent color. Clicking
    // either one calls setSystem('imperial' | 'metric').
    //
    // Idempotent: if the toggle is already in the container, we just
    // re-paint the active state.
    // ───────────────────────────────────────────────────────────────
    var _toggleId = 'wts_unit_toggle';

    function _refreshToggleVisuals() {
        var imp = _byId('wts_units_imperial');
        var met = _byId('wts_units_metric');
        var active = _state.system;
        // the pressed state is announced; its look follows aria-pressed (UI63 block of the page)
        if (imp && imp.setAttribute) imp.setAttribute('aria-pressed', active === 'imperial' ? 'true' : 'false');
        if (met && met.setAttribute) met.setAttribute('aria-pressed', active === 'metric' ? 'true' : 'false');
        var b = _byId('pgUnitsBtn'), t = b && b.querySelector ? b.querySelector('.u-txt') : null;   // 6.3: the button of the header names the system
        if (t) t.textContent = active === 'metric' ? 'Metric' : 'Field';
    }

    function renderToggle(container) {
        if (!_hasDoc || !container || typeof container.appendChild !== 'function') return null;
        // If a toggle already exists somewhere on the page (perhaps a
        // hard-coded one in the host HTML), wire up its buttons and
        // bail without creating a duplicate.
        var existing = _byId(_toggleId);
        if (existing) {
            _wireToggleButtons();
            _refreshToggleVisuals();
            _renderBaseSelect(existing);
            return existing;
        }
        var wrap = document.createElement('div');
        wrap.id = _toggleId;
        wrap.setAttribute('role', 'group');                       // P10
        wrap.setAttribute('aria-label', 'Unit system and standard conditions');
        wrap.className = 'wts-units';
        wrap.innerHTML =
            '<button type="button" id="wts_units_imperial" class="btn btn-secondary" title="Field units (Imperial): psi, °F, bbl, ft">Field units</button>' +
            '<button type="button" id="wts_units_metric" class="btn btn-secondary" title="Metric units: kPa, °C, m³, m">Metric</button>';
        try { container.appendChild(wrap); } catch (e) { return null; }
        _wireToggleButtons();
        _refreshToggleVisuals();
        _renderBaseSelect(wrap);
        _renderPatm(container.parentNode && container.id === 'wts_unit_toggle_host' ? container.parentNode : null);
        return wrap;
    }

    function _wireToggleButtons() {
        var imp = _byId('wts_units_imperial');
        var met = _byId('wts_units_metric');
        if (imp && !imp.__wts_wired) {
            imp.__wts_wired = true;
            imp.onclick = function () { setSystem('imperial'); };
        }
        if (met && !met.__wts_wired) {
            met.__wts_wired = true;
            met.onclick = function () { setSystem('metric'); };
        }
    }

    // Auto-mount: prefer the dedicated host div the page-header
    // markup ships ('wts_unit_toggle_host'); if absent, fall back
    // through several sensible containers.
    function _autoMount() {
        if (!_hasDoc) return;
        // 1. If host pre-rendered an actual toggle, just wire it.
        var existing = _byId(_toggleId);
        if (existing) {
            _wireToggleButtons();
            _refreshToggleVisuals();
            _renderBaseSelect(existing);
            return;
        }
        // 2. Dedicated host container (preferred).
        var host = _byId('wts_unit_toggle_host');
        if (host) { renderToggle(host); return; }
        // 3. Export-buttons row (legacy fallback).
        var ebar = _byId('exportBtns');
        if (ebar) {
            renderToggle(ebar);
            try {
                if (ebar.style && ebar.style.display === 'none') {
                    ebar.style.display = 'flex';
                }
            } catch (e) {}
            return;
        }
        // 4. Page-header div.
        var hdrs;
        try { hdrs = document.querySelectorAll('.page-header'); }
        catch (e) { hdrs = []; }
        if (hdrs && hdrs.length) {
            renderToggle(hdrs[0]);
            return;
        }
        // 5. Last resort: body.
        if (document.body) renderToggle(document.body);
    }

    // After a page render, the host's nav() may toggle exportBtns to
    // display:none on home / clientinfo. Patch that by listening for
    // the host's own pagechange event and re-applying display:flex
    // (only if our toggle is inside it).
    function _patchNavHide() {
        if (!_hasDoc || typeof document.addEventListener !== 'function') return;
        try {
            document.addEventListener('h2oil:pagechange', function (ev) {
                _currentRoute = (ev && ev.detail && ev.detail.page) || _detectRoute();
                var ebar = _byId('exportBtns');
                var tog = _byId(_toggleId);
                if (ebar && tog && ebar.contains && ebar.contains(tog)) {
                    if (ebar.style.display === 'none' || !ebar.style.display) {
                        ebar.style.display = 'flex';
                    }
                }
                // render() has rewritten #pgBody (and the page autosave
                // has restored its values) — tag the fresh inputs of THIS
                // route now, and once more after any deferred rendering.
                _installCalculateWrapper();
                if (_ubSize) _ubSize.disconnect();      // nothing of the page before is kept
                _applyForCurrentPage(); _ubAll();
                _applyBaseFields(_currentRoute, true);
                if (typeof setTimeout === 'function') {
                    setTimeout(function () {
                        _installCalculateWrapper();
                        _applyForCurrentPage(); unitButtons();
                        _applyBaseFields(_currentRoute, true);
                    }, 30);
                }
            });
        } catch (e) {}
    }

    // ───────────────────────────────────────────────────────────────
    // STANDARD (BASE) CONDITIONS — one app-wide setting for the
    // reference state of standard gas volumes (scf / Sm³).
    //
    //   WTS_baseConditions.get()            → current selection
    //       {key, label, short, Tb_F, Tb_R, Tb_C, Pb_psia, Pb_kPa, perCalc}
    //   WTS_baseConditions.set(key)         → persists 'wts_base_conditions',
    //       fires document 'wts:base-conditions-changed' {key, previous, basis}
    //   WTS_baseConditions.resolve(defTb_F, defPb_psia)
    //       → the basis a calculator should use: the app setting, or (for the
    //         'calc' selection) the calculator's own default — {Tb_F, Tb_R,
    //         Pb_psia, key, label, fromSetting}
    //   WTS_baseConditions.volumeFactor(from, to)  scf@from → scf@to
    //   WTS_baseConditions.molarVolume(basis)      ideal-gas scf / lb-mol
    //   WTS_baseConditions.text(basis) / note(basis)  display strings
    //   WTS_baseConditions.OPTIONS
    //
    // 'calc' (the default) keeps every calculator on the basis it has
    // always used (AGA-3 60 °F / 14.696 psia, Oil & Gas orifice 14.73 psia,
    // gas FVF 14.73 psia, …), so existing results are unchanged until the
    // user picks a basis. The key travels in project files (wts_* key).
    // ───────────────────────────────────────────────────────────────
    var BASE_KEY = 'wts_base_conditions';
    var BASE_MARK_KEY = 'wts_base_auto';           // last auto-filled base fields per route
    var PSIA_PER_KPA = 1 / 6.894757293168;
    var ATM_PSIA = 101.325 * PSIA_PER_KPA;         // 14.6959488 psia
    var BASE_OPTIONS = [
        { key: 'calc',        short: 'Std: calc default', label: 'Calculator default', perCalc: true },
        { key: '60F_14.696',  short: '60 °F · 14.696 psia', label: '60 °F / 14.696 psia', Tb_F: 60, Pb_psia: 14.696 },
        { key: '60F_14.65',   short: '60 °F · 14.65 psia',  label: '60 °F / 14.65 psia',  Tb_F: 60, Pb_psia: 14.65 },
        { key: '60F_14.73',   short: '60 °F · 14.73 psia',  label: '60 °F / 14.73 psia',  Tb_F: 60, Pb_psia: 14.73 },
        { key: '15C_101.325', short: '15 °C · 101.325 kPa', label: '15 °C / 101.325 kPa', Tb_F: 59, Pb_psia: ATM_PSIA },
        { key: '0C_101.325',  short: '0 °C · 101.325 kPa',  label: '0 °C / 101.325 kPa (normal)', Tb_F: 32, Pb_psia: ATM_PSIA }
    ];
    function _baseOpt(key) {
        for (var i = 0; i < BASE_OPTIONS.length; i++) if (BASE_OPTIONS[i].key === key) return BASE_OPTIONS[i];
        return null;
    }
    function _lsGet(k) {
        try { if (typeof localStorage !== 'undefined' && localStorage.getItem) return localStorage.getItem(k); } catch (e) {}
        return null;
    }
    function _lsSet(k, v) {
        try {
            if (typeof localStorage === 'undefined') return;
            if (v == null) (typeof WTS_lsRemove === 'function' ? WTS_lsRemove(k) : localStorage.removeItem(k)); else (typeof WTS_lsSet === 'function' ? WTS_lsSet(k, v, { raw: true }) : localStorage.setItem(k, v));   /* ls-raw: fallback */
        } catch (e) {}
    }
    function _baseKey() {
        var k = _lsGet(BASE_KEY);
        return _baseOpt(k) ? k : 'calc';
    }
    function _describe(o) {
        var out = { key: o.key, label: o.label, short: o.short, perCalc: !!o.perCalc,
                    Tb_F: null, Tb_R: null, Tb_C: null, Pb_psia: null, Pb_kPa: null };
        if (!o.perCalc) {
            out.Tb_F = o.Tb_F; out.Tb_R = _rankine(o.Tb_F); out.Tb_C = (o.Tb_F - 32) * 5 / 9;
            out.Pb_psia = o.Pb_psia; out.Pb_kPa = o.Pb_psia / PSIA_PER_KPA;
        }
        return out;
    }
    function _rankine(F) { return Number((F + 459.67).toFixed(6)); }   // 60 °F -> exactly 519.67
    function baseGet() { return _describe(_baseOpt(_baseKey())); }
    var _baseLast = null;
    function _fireBase(prev) {
        var cur = _baseKey();
        _baseLast = cur;
        try { _refreshBaseSelect(); } catch (e) {}
        try {
            if (_hasDoc && typeof document.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                document.dispatchEvent(new CustomEvent('wts:base-conditions-changed', {
                    detail: { key: cur, previous: prev, basis: baseGet() }
                }));
            }
        } catch (e) {}
        try { _applyBaseFields(_currentRoute || _detectRoute(), true); } catch (e) {}
        try { _recalcForBase(_currentRoute || _detectRoute()); } catch (e) {}
    }
    function baseSet(key) {
        if (key && typeof key === 'object') key = key.key;
        var o = _baseOpt(key);
        if (!o) { _warn('[WTS_baseConditions] unknown basis:', key); return false; }
        var prev = _baseKey();
        if (o.perCalc) _lsSet(BASE_KEY, null); else _lsSet(BASE_KEY, o.key);
        if (prev !== o.key) _fireBase(prev);
        else _refreshBaseSelect();
        return true;
    }
    function _near(a, b, rel) { return isFinite(a) && isFinite(b) && Math.abs(a - b) <= (rel || 1e-9) * Math.max(1, Math.abs(b)); }
    // Display text for any basis: a preset keeps its own label; otherwise
    // the numbers in the active unit system.
    function baseText(b) {
        if (!b || !isFinite(b.Tb_F) || !isFinite(b.Pb_psia)) return 'calculator default';
        for (var i = 1; i < BASE_OPTIONS.length; i++) {
            var o = BASE_OPTIONS[i];
            // 4.7 (units-09): in Metric an imperial preset reads in °C / kPa(a)
            // (60 °F / 14.73 psia → 15.56 °C / 101.560 kPa(a)); the metric presets
            // keep their own wording in both systems.
            if (_near(o.Tb_F, b.Tb_F, 1e-6) && _near(o.Pb_psia, b.Pb_psia, 1e-6) && !(_state.system === 'metric' && /psia/.test(o.label))) return o.label.replace(' (normal)', '');
        }
        // the app number format (decimal-comma option; 4.7 review), trailing zeros dropped as before
        var r = function (v, d) {
            var W = (typeof window !== 'undefined') ? window : null;
            if (W && typeof W.WTS_fmtNum === 'function') { try { return W.WTS_fmtNum(Number(v.toFixed(d)), 0, d); } catch (e) { /* plain text below */ } }
            return String(Number(v.toFixed(d)));
        };
        if (_state.system === 'metric') return r((b.Tb_F - 32) * 5 / 9, 2) + ' °C / ' + r(b.Pb_psia / PSIA_PER_KPA, 3) + ' kPa(a)';
        return r(b.Tb_F, 2) + ' °F / ' + r(b.Pb_psia, 3) + ' psia';
    }
    function baseResolve(defTb_F, defPb_psia) {
        var s = baseGet();
        if (!s.perCalc) {
            return { Tb_F: s.Tb_F, Tb_R: s.Tb_R, Pb_psia: s.Pb_psia, key: s.key, label: baseText(s), fromSetting: true };
        }
        var T = isFinite(+defTb_F) ? +defTb_F : 60, P = isFinite(+defPb_psia) ? +defPb_psia : 14.696;
        return { Tb_F: T, Tb_R: _rankine(T), Pb_psia: P, key: 'calc', label: baseText({ Tb_F: T, Pb_psia: P }), fromSetting: false };
    }
    // Standard volume referred to basis `from` → the same gas at basis `to`.
    function baseVolumeFactor(from, to) {
        return (from.Pb_psia / to.Pb_psia) * ((to.Tb_F + 459.67) / (from.Tb_F + 459.67));
    }
    function baseMolarVolume(b) { return 10.73159 * (b.Tb_F + 459.67) / b.Pb_psia; }
    function baseNote(b) {
        return 'Standard volumes (scf' + (_state.system === 'metric' && gasBasisGet() !== '15C' ? ', Sm³' : '') + ') are at ' + baseText(b) +
            (b && b.fromSetting ? ' (app setting)' : ' (this calculator\'s default; change it in the Units menu at the top)') + '.' +
            (_state.system === 'metric' && gasBasisGet() === '15C' ? ' Sm³ are at 15 °C / 101.325 kPa(a), referred from scf at ' + baseText(_gasFrom()) + '.' : '');
    }

    // Base / contract condition INPUT fields that follow the setting while the
    // user has not typed their own values (canonical imperial: °F, psia).
    var BASE_FIELDS = {
        aga3:     { T: 'a_Tb',  P: 'a_Pb',     def: { Tb_F: 60, Pb_psia: 14.696 } },
        flareghg: { T: 'fe_tb', P: 'fe_pbase', def: { Tb_F: 60, Pb_psia: 14.696 } },
        // Orifice Plate Selection runs the AGA-3 engine: same basis as the AGA-3 page
        // (its change listener re-runs the page when the fields move).
        orifice:  { T: 'op_Tb', P: 'op_Pb',    def: { Tb_F: 60, Pb_psia: 14.696 } }
    };
    // Pages whose shown results depend on the basis: re-run when it changes
    // (only when a result is already on screen).
    var BASE_RECALC = {
        aga3: ['calcAGA3', 'a_res'], oilgas: ['calcOilGas', 'og_res'], gascalc: ['calcGasVel', 'gv_res'],
        choke: ['calcChoke', 'c_res'], chokeflow: ['calcChokeGas', 'cf_gres'],
        // 5.0 Wave 0 (units-48-02): the 4.8 _baseCond callers on Separator Rating / Handling and the Indirect Heater
        seprate: ['calcSepRate', 'sr_res'], sephand: ['calcSepHandling', 'sh_res'], heater: ['calcHeater', 'ih_res']
    };
    function _readMarks() {
        try { var m = JSON.parse(_lsGet(BASE_MARK_KEY) || '{}'); return (m && typeof m === 'object') ? m : {}; }
        catch (e) { return {}; }
    }
    function _applyBaseFields(route, fire) {
        var spec = route && BASE_FIELDS[route];
        if (!spec || !_hasDoc) return false;
        var eT = _byId(spec.T), eP = _byId(spec.P);
        if (!eT || !eP) return false;
        var changed = false;
        runCanonical(function () {
            var curT = parseFloat(eT.value), curP = parseFloat(eP.value);
            var marks = _readMarks(), m = marks[route] || { T: spec.def.Tb_F, P: spec.def.Pb_psia };
            if (!_near(curT, +m.T, 1e-7) || !_near(curP, +m.P, 1e-7)) return;   // user override
            var b = baseResolve(spec.def.Tb_F, spec.def.Pb_psia);
            var tT = Number(b.Tb_F.toPrecision(9)), tP = Number(b.Pb_psia.toPrecision(9));
            if (!_near(curT, tT, 1e-9) || !_near(curP, tP, 1e-9)) {
                eT.value = String(tT); eP.value = String(tP);
                changed = true;
            }
            marks[route] = { T: tT, P: tP };
            _lsSet(BASE_MARK_KEY, JSON.stringify(marks));
        });
        if (changed && fire) {
            try {
                [eT, eP].forEach(function (el) {
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                });
            } catch (e) {}
        }
        return changed;
    }
    function _recalcForBase(route) {
        var r = route && BASE_RECALC[route];
        if (!r || !_hasDoc) return;
        var res = _byId(r[1]);
        if (!res || !String(res.innerHTML || '').trim() || !res.querySelector || !res.querySelector('.rrow')) return;
        if (typeof G[r[0]] === 'function') { try { G[r[0]](); } catch (e) { _warn('[WTS_baseConditions] recalc failed', e); } }
    }
    // Header selector (in the Units panel, under a small heading of its own).
    function _capOf(id, text) { var l = document.createElement('label'); l.className = 'wts-h'; l.setAttribute('for', id); l.textContent = text; return l; }
    function _lineOf(text, hidden) { var l = document.createElement('small'); l.className = 'wts-uline'; l.textContent = text; l.hidden = hidden; return l; }      // one line under a list: what it is for (s7)
    function _renderBaseSelect(container) {
        if (!_hasDoc || !container || typeof container.appendChild !== 'function') return null;
        var sel = _byId('wts_base_select');
        if (!sel) {
            sel = document.createElement('select');
            sel.id = 'wts_base_select';
            sel.setAttribute('title', 'Standard (base) conditions for gas volumes (scf / Sm³)');
            sel.setAttribute('aria-label', 'Standard conditions for gas volumes');
            var h = '';
            for (var i = 0; i < BASE_OPTIONS.length; i++) {
                h += '<option value="' + BASE_OPTIONS[i].key + '">' + BASE_OPTIONS[i].short + '</option>';
            }
            sel.innerHTML = h;
            try { container.appendChild(_capOf(sel.id, 'Standard conditions of gas')); container.appendChild(sel); container.appendChild(_lineOf('The base at which the pages calculate gas volumes.', false)); } catch (e) { return null; }
        }
        if (!sel.__wts_wired) {
            sel.__wts_wired = true;
            sel.addEventListener('change', function () { baseSet(sel.value); });
        }
        _refreshBaseSelect();
        _renderGasSelect(container);
        return sel;
    }
    function _refreshBaseSelect() {
        var sel = _byId('wts_base_select');
        if (!sel) return;
        var k = _baseKey();
        if (sel.value !== k) sel.value = k;
        var o = _baseOpt(k);
        sel.setAttribute('title', 'Standard (base) conditions for gas volumes: ' + (o.perCalc ? 'each calculator\'s own default' : o.label));
    }
    // A project Open / New replaces localStorage — pick the new basis up.
    if (_hasDoc && typeof document.addEventListener === 'function') {
        try {
            document.addEventListener('wts:project-loaded', function () {
                var cur = _baseKey();
                if (_baseLast !== null && cur !== _baseLast) _fireBase(_baseLast); else _refreshBaseSelect();
                _baseLast = cur;
            });
            // 5.0 Wave 0 (units-48-01 / crosscut-48-02): a toolbar New clears the key — the select and the pages follow at once
            document.addEventListener('wts:project-new', function () {
                var cur = _baseKey();
                if (_baseLast !== null && cur !== _baseLast) _fireBase(_baseLast); else _refreshBaseSelect();
                _baseLast = cur;
            });
            // A key-level apply (WTS_project.applyChanges, docs/ACCOUNTS-PLAN.md H4) that changed the basis does the same.
            document.addEventListener('wts:project-changed', function (e) {
                var keys = (e && e.detail && Array.isArray(e.detail.keys)) ? e.detail.keys : [];
                if (keys.indexOf(BASE_KEY) === -1) return;
                var cur = _baseKey();
                if (_baseLast !== null && cur !== _baseLast) _fireBase(_baseLast); else _refreshBaseSelect();
                _baseLast = cur;
            });
        } catch (e) {}
    }
    _baseLast = _baseKey();

    // ───────────────────────────────────────────────────────────────
    // 4.7 (units-07 / units-12) METRIC GAS BASIS — what an Sm³ means in
    // Metric mode. 'scf' (the default, no key stored): an Sm³ is at the SAME
    // base conditions as the scf it converts (a pure volume factor,
    // 1 scf = 0.028316846592 Sm³), so existing results do not change.
    // '15C': an Sm³ is at 15 °C / 101.325 kPa (ISO 13443). The scf base it is
    // referred from is the "Std" setting, or 60 °F / 14.696 psia while that is
    // on "calculator default" (the units-layer convention):
    //   1 Sm³(15 °C) = (14.6959488 / 14.696) × (519.67 / 518.67) = 1.0019245 m³
    //   at 60 °F / 14.696 psia, i.e. 35.38263 scf; with Std = 15 °C the
    //   factor is exactly 1 (no double correction).
    // Canonical (imperial) values never change: only the metric side's factor
    // of the standard-gas categories below is scaled (+1: gas volume in the
    // numerator, -1: in the denominator), and the shown metric fields are
    // re-derived from their canonical values (memo-exact).
    // A category added by another module can join with  cat.gasStd = ±1.
    // ───────────────────────────────────────────────────────────────
    var GAS_BASIS_KEY = 'wts_metric_gas_basis';
    var GAS_STD = { gasVolume: 1, gasRate: 1, gasRateSmall: 1, gasVolumeStd: 1, gor: 1, cgr: -1, sandLoading: -1, heatingValue: -1,
        gasPI: 1 };   // 5.0 Wave 0 (units-48-03): Build-up gas PI, Sm³/d/kPa (category added by 49-calc-buildup.js)
    var GAS_BASIS_15C = { Tb_F: 59, Pb_psia: ATM_PSIA };
    var _gasK = 1;
    function _gasSign(cat) {
        if (Object.prototype.hasOwnProperty.call(GAS_STD, cat)) return GAS_STD[cat];
        var c = CATEGORIES[cat];
        return (c && (c.gasStd === 1 || c.gasStd === -1)) ? c.gasStd : 0;
    }
    function gasBasisGet() { return _lsGet(GAS_BASIS_KEY) === '15C' ? '15C' : 'scf'; }
    // The scf base the canonical values refer to (Std setting, else 60 °F / 14.696 psia).
    function _gasFrom() {
        var b = baseGet();
        return b.perCalc ? { Tb_F: 60, Pb_psia: 14.696 } : { Tb_F: b.Tb_F, Pb_psia: b.Pb_psia };
    }
    // m³ at the scf base per metric Sm³ (1 for the default basis).
    function _gasKFor(from) {
        return gasBasisGet() === '15C' ? baseVolumeFactor(GAS_BASIS_15C, from || _gasFrom()) : 1;
    }
    function _applyGasFactors() {
        _gasK = _gasKFor();
        for (var k in CATEGORIES) {
            if (!Object.prototype.hasOwnProperty.call(CATEGORIES, k)) continue;
            var sg = _gasSign(k), m = CATEGORIES[k] && CATEGORIES[k].metric;
            if (!sg || !m) continue;
            if (typeof m._f0 !== 'number') m._f0 = m.factor;
            m.factor = (_gasK === 1) ? m._f0 : (sg > 0 ? m._f0 * _gasK : m._f0 / _gasK);
        }
        return _gasK;
    }
    // Re-derive the shown metric standard-gas fields when the factors move:
    // read each field's canonical text with the OLD factors (memo-exact, else
    // 12 significant digits, as a calc would read it), move the factors, then
    // show the canonical value with the NEW factors and keep it in the memo
    // (as applyCanonical), so the canonical value is unchanged bit for bit;
    // then re-run the shown results.
    function _gasReflow() {
        var kNew = _gasKFor();
        var met = (_state.system === 'metric') && _hasDoc && typeof document.querySelectorAll === 'function';
        if (kNew === _gasK) { _applyGasFactors(); _refreshGasSelect(); return false; }
        var keep = [];
        if (met) {
            var inputs;
            try { inputs = document.querySelectorAll('[data-wts-unit-cat]'); } catch (e) { inputs = []; }
            for (var i = 0; i < inputs.length; i++) {
                var el = inputs[i], cat = el && el.getAttribute && el.getAttribute('data-wts-unit-cat');
                if (!cat || !_gasSign(cat) || !('value' in el) || !el.__wts_flipped) continue;
                var c = _canonicalText(el, cat);
                if (c === '' || !isFinite(parseFloat(c))) continue;
                keep.push([el, cat, c]);
            }
        }
        _applyGasFactors();
        if (met) {
            for (var j = 0; j < keep.length; j++) {
                var e2 = keep[j][0], cat2 = keep[j][1], cs = keep[j][2];
                var d = convertCategory(parseFloat(cs), cat2, 'imperial', 'metric');
                if (typeof d !== 'number' || !isFinite(d)) continue;
                try { _nset(e2, _roundEl(e2, d, cat2, 'metric')); } catch (e) { continue; }
                _setMemo(e2, cat2, 'imperial', cs, cs);
            }
            _syncTaggedOutputs(true);
        }
        _refreshGasSelect();
        if (met) {
            try {
                if (typeof document.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                    document.dispatchEvent(new CustomEvent('wts:unit-system-changed', {
                        detail: { system: 'metric', previous: 'metric', gasBasis: gasBasisGet() }
                    }));
                }
            } catch (e) {}
        }
        return true;
    }
    function gasBasisSet(key) {
        key = (key === '15C') ? '15C' : 'scf';
        if (key === gasBasisGet()) { _refreshGasSelect(); return false; }
        _lsSet(GAS_BASIS_KEY, key === '15C' ? '15C' : null);
        try { if (_hasDoc && typeof CustomEvent === 'function') document.dispatchEvent(new CustomEvent('wts:gas-basis-changed', { detail: { basis: key } })); } catch (e) {}
        return _gasReflow();
    }
    // Sm³ per scf for display code that converts by hand (AGA-3, Dual Choke,
    // compressor, emissions, chemical injection …): from = the scf base of
    // that page's numbers (default: the Std setting / 60 °F / 14.696 psia).
    function gasSm3PerScf(from) { return 0.028316846592 / _gasKFor(from); }
    function gasBasisText() {
        return gasBasisGet() === '15C' ? '15 °C / 101.325 kPa' : 'the scf base';
    }
    function _renderGasSelect(container) {
        if (!_hasDoc || !container || typeof container.appendChild !== 'function') return null;
        var sel = _byId('wts_gasbasis_select');
        if (!sel) {
            sel = document.createElement('select');
            sel.id = 'wts_gasbasis_select';
            sel.setAttribute('aria-label', 'Metric standard gas volume basis (Sm³)');
            sel.setAttribute('data-no-persist', '1');
            sel.innerHTML = '<option value="scf">Sm³ = scf base</option><option value="15C">Sm³ at 15 °C</option>';
            try { container.appendChild(sel); container.appendChild(_lineOf('What one Sm³ on the screen means. It changes no calculation.', true)); } catch (e) { return null; }
        }
        if (!sel.__wts_wired) {
            sel.__wts_wired = true;
            sel.addEventListener('change', function () { gasBasisSet(sel.value); });
        }
        _refreshGasSelect();
        return sel;
    }
    function _refreshGasSelect() {
        var sel = _byId('wts_gasbasis_select');
        if (!sel) return;
        var k = gasBasisGet();
        if (sel.value !== k) sel.value = k;
        sel.setAttribute('title', 'Metric standard gas volumes (Sm³): ' + (k === '15C'
            ? 'at 15 °C / 101.325 kPa (1 Sm³ = ' + String(Number((35.3146667 * _gasK).toFixed(4))) + ' scf at ' + baseText(_gasFrom()) + ')'
            : 'at the same base as the scf (1 Sm³ = 35.3147 scf)'));
        if (sel.style) sel.style.display = (_state.system === 'metric') ? '' : 'none';
        var cap = sel.nextSibling; if (cap && cap.className === 'wts-uline') cap.hidden = _state.system !== 'metric';
    }
    if (_hasDoc && typeof document.addEventListener === 'function') {
        try {
            var _gasSync = function () { try { _gasReflow(); } catch (e) {} };
            // the scf base moved (Std selector): an Sm³(15 °C) factor moves with it
            document.addEventListener('wts:base-conditions-changed', _gasSync);
            document.addEventListener('wts:project-loaded', _gasSync);
            // 4.8.1 (crosscut-48-01): a toolbar New clears the basis key — the factor and its select follow at once (a gas value typed
            // after New was stored with the old Sm³ (15 °C) factor)
            document.addEventListener('wts:project-new', _gasSync);
            document.addEventListener('wts:project-changed', function (e) {
                var keys = (e && e.detail && Array.isArray(e.detail.keys)) ? e.detail.keys : [];
                if (keys.indexOf(GAS_BASIS_KEY) !== -1) _gasSync();
            });
        } catch (e) {}
    }
    _applyGasFactors();

    // ───────────────────────────────────────────────────────────────
    // 5.0 Wave 0 (metering-i05, units-48-07): ONE site (local) atmospheric
    // pressure, job-wide (key 'wts_site_patm', psia, 4–16; a JOB key of
    // 29-multiwell; travels in project files). No key = no setting: every
    // page keeps its own legacy default (AGA-3 / Choke / Choke Flow 14.696,
    // Turbine 14.7, Orifice blank = 14.696) — existing results unchanged.
    //   patm.get() → psia | null      patm.set(psia | null) → {ok}
    //   patm.resolve(defPsia) → {psia, fromSetting}
    // Pages adopt it as their default (a typed page value still wins) in
    // the 5.0 lanes; set() fires 'wts:site-patm-changed' {psia}.
    // ───────────────────────────────────────────────────────────────
    var PATM_KEY = 'wts_site_patm', PATM_MIN = 4, PATM_MAX = 16;
    function patmGet() {
        var raw = _lsGet(PATM_KEY);
        if (raw == null || raw === '') return null;
        var v = Number(raw);
        return (isFinite(v) && v >= PATM_MIN && v <= PATM_MAX) ? v : null;
    }
    function patmSet(v) {
        if (v === null || v === undefined || v === '') { _lsSet(PATM_KEY, null); }
        else {
            var n = Number(v);
            if (!(isFinite(n) && n >= PATM_MIN && n <= PATM_MAX)) return { ok: false, error: 'local atmospheric pressure must be ' + PATM_MIN + '–' + PATM_MAX + ' psia' };
            _lsSet(PATM_KEY, String(n));
        }
        try {
            if (_hasDoc && typeof CustomEvent === 'function') document.dispatchEvent(new CustomEvent('wts:site-patm-changed', { detail: { psia: patmGet() } }));
        } catch (e) {}
        return { ok: true, psia: patmGet() };
    }
    // The row of the Units menu (6.3; it stood in Settings before): a finished entry sets it at once, a blank field clears it. It shows the unit on
    // the screen like every field; what cannot be is refused at the field and the value from before comes back.
    function _renderPatm(host) {
        if (!_hasDoc || !host || _byId('wtsSetPatm')) return;
        var box = document.createElement('div'); box.className = 'fg-item wts-patm';
        box.innerHTML = '<label for="wtsSetPatm">Site atmospheric pressure (psia)</label><input type="number" id="wtsSetPatm" min="4" max="16" step="0.001" placeholder="each page’s own" title="Kept in this project. It turns gauge into absolute pressure on the metering, choke, separator and relief pages. Blank: each page uses its own default.">';
        host.appendChild(box);
        var el = _byId('wtsSetPatm'); if (!el || !el.addEventListener) return; _refreshPatm(); tagInput('wtsSetPatm', 'pressureA');
        el.addEventListener('change', function () {
            var v = String(runCanonical(function () { return el.value; }) || '').trim(), r = patmSet(v === '' ? null : Number(v));
            if (!r.ok) { _refreshPatm(true); _ueNote(el, 'Site atmospheric pressure goes from ' + (_state.system === 'metric' ? '27.6 to 110.3 kPa(a)' : PATM_MIN + ' to ' + PATM_MAX + ' psia') + '. Nothing was changed.'); }
        });
        try { ['wts:site-patm-changed', 'h2oil:pagechange'].forEach(function (t) { document.addEventListener(t, _refreshPatm); }); } catch (e) { /* no events */ }
    }
    function _refreshPatm(force) {
        var el = _byId('wtsSetPatm'), v = patmGet(); if (!el || (el === document.activeElement && force !== true)) return;
        _nset(el, v == null ? '' : String(Number(v.toFixed(3)))); el.__wts_memo = null;
        if (v != null && String(_nget(el)) !== String(v)) _setMemo(el, 'pressureA', 'imperial', String(_nget(el)), String(v));      // 0.95 bar reads 13.779 psia, 13.778579675 is kept
        if (el.__wts_flipped && v != null && _state.system !== 'imperial') _convertInputEl(el, 'pressureA', 'imperial', _state.system);
    }
    function patmResolve(defPsia) {
        var v = patmGet();
        return v === null ? { psia: defPsia, fromSetting: false } : { psia: v, fromSetting: true };
    }

    // unitTable() → [{spelling, cat, system, factor, offset, abs}] for every category unit / label (spellings lower-cased,
    // whitespace removed; first category wins on a clash, so 'psi' maps to 'pressure' = gauge / difference — the 4.6.2 / Live Data
    // rule that a bare 'psi' is gauge). factor / offset = that side of CATEGORIES (internal = (value − offset)·factor, the same
    // internal value for both sides), so a value converts with convertCategory / these numbers and never with a second table.
    // abs: true for pressureA, false for pressure / pressureG, null otherwise.
    function unitTable() {
        var out = [], seen = {};
        var order = ['pressure', 'pressureG', 'pressureA'];
        var keys = order.filter(function (k) { return CATEGORIES[k]; }).concat(Object.keys(CATEGORIES).filter(function (k) { return order.indexOf(k) === -1; }));
        keys.forEach(function (cat) {
            var c = CATEGORIES[cat];
            if (!c || !c.imperial || !c.metric) return;
            var abs = cat === 'pressureA' ? true : (cat === 'pressure' || cat === 'pressureG') ? false : null;
            [['imperial', c.imperial], ['metric', c.metric]].forEach(function (pr) {
                [pr[1].unit, pr[1].label].forEach(function (sp) {
                    var k = String(sp == null ? '' : sp).toLowerCase().replace(/\s+/g, '');
                    if (!k || seen[k]) return;
                    seen[k] = 1;
                    out.push({ spelling: k, cat: cat, system: pr[0], factor: Number(pr[1].factor), offset: Number(pr[1].offset) || 0, abs: abs });
                });
            });
        });
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // TYPED UNITS — a number field takes "150 bar"
    //
    // A number field drops every letter without a word: "150 bar" typed or
    // pasted into a psig field was 150 psig. Now the first character the
    // field would drop (a letter, a space, ° " ' / %) opens a small box
    // with what is typed so far. The box shows the converted value before
    // Enter and says how it was read (gauge or absolute, which standard
    // conditions). Enter or Tab sets it, Esc puts back the value from before
    // the edit, and what cannot be read is refused in words and never stored.
    //
    //   entryUnits(cat)              → [{unit, own}] units that can be typed
    //   parseEntry(cat, text, opts?) → {value, unit, n, basisNote} — value is
    //       canonical (imperial) — or {error, choices?: [{unit, text}]}
    //       opts: {atm: {psia, from}, unit: the unit of a number without one}
    //   openEntry(el, text?)         → opens the box on a number field; without
    //       text it shows the present value, and Enter then changes nothing
    // ───────────────────────────────────────────────────────────────
    // Other units of a quantity: [name, factor, offset, 1 = read but not offered as a button, more spellings]. As in CATEGORIES,
    // internal (metric) value = (typed value − offset) · factor. The category's own two units come from CATEGORIES itself, so psi ↔ kPa has
    // its one factor (bar = 100 kPa) and an Sm³ follows the metric gas basis.
    var ENTRY_X = {
        pressureSmall:   [['kPa', 10], ['Pa', 0.01], ['psi', 68.9476], ['mmH2O', 2.49089 / 25.4]],
        pressureSmall60: [['kPa', 10], ['Pa', 0.01], ['psi', 68.9476], ['mmH2O', 2.48845 / 25.4]],
        pressureGradient: [['bar/m', 100]],
        temperature:  [['K', 1, 273.15], ['°R', 5 / 9, 491.67]],
        tempAbsolute: [['°F', 5 / 9, -459.67], ['°C', 1, -273.15]],
        tempDelta:    [['K', 1], ['°R', 5 / 9]],
        tempDiff:     [['K', 1], ['°R', 5 / 9]],
        length:       [['in', 0.0254], ['cm', 0.01], ['mm', 0.001], ['km', 1000]],
        lengthSmall:  [['cm', 10], ['m', 1000], ['ft', 304.8]],
        lengthCm:     [['mm', 1], ['m', 1000], ['ft', 304.8]],
        lengthFtCm:   [['m', 1000], ['in', 25.4], ['mm', 1]],
        area:         [['in²', 0.00064516], ['cm²', 0.0001], ['mm²', 0.000001, 0, 1]],
        volume:       [['L', 0.001], ['gal', 0.158987 / 42], ['ft³', 0.028316846592]],
        volumeReading: [['L', 0.001], ['gal', 0.158987 / 42], ['ft³', 0.028316846592]],
        volumeSmall:  [['bbl', 158.987], ['m³', 1000], ['ft³', 28.316846592], ['mL', 0.001, 0, 1]],
        volumeFt3:    [['bbl', 0.158987], ['L', 0.001], ['gal', 0.158987 / 42]],
        liquidRate:   [['m³/h', 24], ['L/min', 1.44], ['bbl/h', 24 * 0.158987], ['bbl/min', 1440 * 0.158987], ['gpm', 1440 * 0.158987 / 42], ['L/s', 86.4, 0, 1], ['L/h', 0.024, 0, 1], ['L/d', 0.001, 0, 1], ['gal/d', 0.158987 / 42, 0, 1]],
        liquidRateSmall: [['bbl/min', 158.987], ['bbl/d', 158.987 / 1440], ['m³/h', 1000 / 60], ['m³/d', 1000 / 1440], ['L/s', 60, 0, 1], ['L/h', 1 / 60, 0, 1]],
        airFlow:      [['Sm³/min', 1 / 0.0283168466, 0, 0, ['m³/min']]],
        capacity:     [['L/m', 0.001]],
        mass:         [['t', 1000], ['g', 0.001, 0, 1]],
        massTon:      [['kg', 1], ['lb', 0.45359237]],
        massRate:     [['t/h', 1000], ['kg/s', 3600], ['lb/d', 0.453592 / 24], ['kg/d', 1 / 24]],
        density:      [['g/cm³', 1000], ['kg/L', 1000, 0, 1], ['ppg', 119.826], ['SG', 999.016]],
        densityLiquid: [['kg/m³', 0.001], ['g/cm³', 1], ['lb/ft³', 0.0160185], ['SG', 0.999016]],
        viscosity:    [['Pa·s', 1000]],
        velocity:     [['ft/min', 0.3048 / 60], ['m/min', 1 / 60], ['km/h', 1 / 3.6, 0, 1]],
        windSpeed:    [['km/h', 1 / 3.6], ['kn', 1852 / 3600], ['ft/s', 0.3048]],
        tripSpeed:    [['ft/s', 0.3048 * 60], ['m/s', 60]],
        permeability: [['D', 1000, 0, 0, ['darcy']]],
        modulus:      [['psi', 6.89476e-6], ['MPa', 0.001]],
        compressibility: [['1/bar', 0.01], ['1/MPa', 0.001], ['10⁻⁶/psi', 1e-6 / 6.89476]],
        compressibilityMicro: [['1/psi', 1e6 / 6.894757], ['1/kPa', 1e6], ['1/bar', 1e4]],
        productivityIndex: [['m³/d/bar', 0.01]],
        power:        [['MW', 1000], ['W', 0.001, 0, 1]],
        powerKw:      [['hp', 0.7457], ['MW', 1000], ['W', 0.001, 0, 1]],
        powerLarge:   [['MW', 1000], ['Btu/hr', 0.000293071]],
        energy:       [['MJ', 1000]],
        force:        [['kN', 1000], ['daN', 10], ['kgf', 9.80665], ['kip', 4448.22, 0, 1]],
        torque:       [['kN·m', 1000]],
        voltage:      [['kV', 1000]],
        current:      [['mA', 0.001]],
        concentration: [['%', 10000]],
        time:         [['min', 1 / 60], ['s', 1 / 3600], ['d', 24]],
        timeMin:      [['h', 60], ['s', 1 / 60], ['d', 1440]],
        chemRate:     [['gal/h', 3.785411784 * 24], ['L/h', 24], ['mL/min', 1.44]],
        chemRateHr:   [['gal/d', 3.785411784 / 24], ['L/d', 1 / 24], ['mL/min', 0.06], ['L/min', 60, 0, 1]],
        lbPerBbl:     [['g/L', 1]],
        // choke sizes in 64ths of an inch (label "(64ths)"; no category of their own)
        size64:       [['in', 64], ['mm', 64 / 25.4]]
    };
    var ENTRY_PRESS = { pressureG: 'g', pressureA: 'a', pressureBase: 'a', pressure: '' };
    // other spellings of a unit name (both sides as _ukey writes them)
    var ENTRY_ALIAS = {
        'in': ['inch', 'inches', '"', '”', '″', '“'], 'ft': ['feet', 'foot', "'", '’', '′'], 'm': ['metre', 'meter', 'metres', 'meters'],
        'mm': ['millimetre', 'millimeter', 'millimetres', 'millimeters'], 'cm': ['centimetre', 'centimeter', 'centimetres', 'centimeters'],
        'f': ['fahrenheit'], 'c': ['celsius', 'centigrade'], 'k': ['kelvin'], 'r': ['rankine'], 'df': ['f'], 'dc': ['c'],
        'bbl': ['bbls', 'barrel', 'barrels', 'stb'], 'm3': ['sm3', 'cum'], 'l': ['litre', 'liter', 'litres', 'liters', 'ltr'], 'gal': ['usgal', 'gallon', 'gallons'], 'ml': ['cc', 'cm3'],
        'ft3': ['cuft', 'cf'], 'bbl/d': ['bpd', 'b/d', 'stb/d', 'stbd', 'bopd', 'bwpd', 'blpd', 'bfpd', 'bbls/d'], 'm3/d': ['sm3/d', 'm3pd'], 'bbl/h': ['bph', 'stb/h'], 'bbl/min': ['bpm'],
        'm3/h': ['sm3/h'], 'l/min': ['lpm'], 'ml/min': ['cc/min', 'cm3/min'], 'gal/min': ['gpm', 'usgpm', 'usgal/min'],
        'mmscfd': ['mmscf/d', 'mmcfd', 'mmcf/d'], 'mscfd': ['mscf/d', 'mcfd', 'mcf/d'], 'scf/d': ['scfd', 'cfd', 'cf/d', 'sft3/d'], 'mmscf': ['mmcf'], 'mscf': ['mcf'], 'scf': ['sft3'],
        'mscf/h': ['mscfh', 'mcfh'], 'mmscf/h': ['mmscfh'], 'scf/h': ['scfh'],
        'e3sm3/d': ['e3m3/d', 'ksm3/d', 'km3/d'], 'e6sm3/d': ['e6m3/d', 'mmsm3/d', 'mmscm/d', 'mmscmd'], 'sm3/d#': ['m3/d', 'scm/d', 'scmd'], 'nm3/d': ['ncm/d', 'ncmd'], 'sm3/h#': ['m3/h', 'scm/h', 'scmh'],
        'e3sm3': ['e3m3', 'ksm3', 'km3'], 'e6sm3': ['e6m3', 'mmsm3', 'mmscm'], 'sm3#': ['m3', 'scm'], 'nm3': ['ncm'],
        'scf/stb': ['scf/bbl', 'cf/bbl', 'scf/b', 'cf/b', 'ft3/bbl', 'scf/sbbl'], 'sm3/sm3': ['m3/m3', 'sm3/m3', 'm3/sm3'], 'bbl/mmscf': ['stb/mmscf', 'bbl/mmcf'], 'm3/e6sm3': ['m3/e6m3', 'sm3/e6sm3'],
        'lb': ['lbs', 'lbm', 'pound', 'pounds'], 'kg': ['kilo', 'kilos', 'kilogram', 'kilograms'], 't': ['te', 'tonne', 'tonnes', 'mt'], 'tons': ['ton', 'shortton', 'shorttons'], 'lb/h': ['lbs/h', 'pph', 'lbm/h'], 'lb/d': ['lbs/d'],
        'lb/gal': ['ppg', 'lbs/gal'], 'lb/ft3': ['pcf', 'lbs/ft3'], 'g/cm3': ['g/cc', 'gcc', 'g/ml', 'sgu'], 'cp': ['mpas', 'mpa.s', 'centipoise'], 'md': ['millidarcy'], 'd': ['days', 'day'],
        'mph': ['mi/h'], 'kn': ['kt', 'kts', 'knot', 'knots'], 'km/h': ['kph', 'kmh'], 'lbf': ['lb', 'lbs'], 'lbfft': ['ftlb', 'ftlbf', 'lbft'], 'kip': ['kips', 'klbf', 'klb'], '1/psi': ['/psi', 'psi-1'], '1/kpa': ['/kpa'], '1/bar': ['/bar'],
        'hr': ['h', 'hrs', 'hour', 'hours'], 'h': ['hr', 'hrs', 'hour', 'hours'], 'min': ['mins', 'minute', 'minutes'], 's': ['sec', 'secs', 'second', 'seconds'], 'api': ['degapi'], 'stb/dpsi': ['bbl/dpsi', 'bpd/psi'],
        'mmbtu/h': ['mmbtuh'], 'btu/scf': ['btu/cf'], 'mj/sm3': ['mj/m3'], 'kj/sm3': ['kj/m3'], '64ths': ['64', '/64', '64th', '64thsin', '/64in', '/64"'], 'psi/ft': ['psi/foot'], 'ppm': ['ppmv', 'ppmmol'], 'a': ['amp', 'amps'], 'v': ['volt', 'volts']
    };
    // M and k do not say which thousand or million: refused, with the two readings to pick
    var ENTRY_AMBIG = { 'm': ['MSCF', 'MMSCF'], 'mm': ['MMSCF', '10⁶ Sm³'], 'k': ['MSCF', '10³ Sm³'], 'mm3': ['10³ Sm³', '10⁶ Sm³'], 'msm3': ['10³ Sm³', '10⁶ Sm³'], 'mscm': ['10³ Sm³', '10⁶ Sm³'], 'mcm': ['10³ Sm³', '10⁶ Sm³'], 'kscm': ['10³ Sm³', 'MSCF'], 'kscf': ['MSCF', '10³ Sm³'] };
    // Fields without a unit tag whose unit is fixed (their pages calculate in it in both systems): route → id → [category, unit]. '' = the
    // unit is the one in the label (a PRiSM rate is STB/d or Mscf/d with the fluid).
    var ENTRY_FIELDS = {
        prism: { prism_well_pi: ['pressureA', 'psia'], prism_well_pwf0: ['pressureA', 'psia'], prism_well_tp: ['time', 'h'], prism_well_tShut: ['time', 'h'], prism_fp_tp: ['time', 'h'], prism_fp_tshut: ['time', 'h'], prism_well_q: '',
            prism_well_rw: ['length', 'ft'], prism_well_h: ['length', 'ft'], prism_well_mu: ['viscosity', 'cp'], prism_well_ct: ['compressibility', '1/psi'],
            prism_sl_t0: ['time', 'h'], prism_sl_t1: ['time', 'h'], prism_sl_h: ['length', 'ft'], prism_sl_hp: ['length', 'ft'], prism_sl_rw: ['length', 'ft'], prism_sl_xf: ['length', 'ft'],
            prism_skc_hp: ['length', 'ft'], prism_skc_htop: ['length', 'ft'], prism_crop_tstart: ['time', 'h'], prism_crop_tend: ['time', 'h'], prism_clean_tstart: ['time', 'h'], prism_clean_tend: ['time', 'h'] },
        flare: { fl_flow: ['gasRate', 'MMSCFD'], fl_nhv: ['heatingValue', 'BTU/SCF'], fl_H: ['length', 'm'], fl_D: ['length', 'm'], fl_W: ['windSpeed', 'm/s'], fl_Ta: ['temperature', '°C'], fl_cl: ['radiation', 'kW/m²'],
            fl_bgW: ['length', 'm'], fl_bgH: ['length', 'm'], fl_bgOX: ['length', 'm'], fl_bgOY: ['length', 'm'] },
        heater: { ih_ti: ['temperature', '°C'], ih_to: ['temperature', '°C'] },
        pumpsz: { ps_t: ['temperature', '°C'], ps_hs: ['length', 'm'], ps_hd: ['length', 'm'], ps_ls: ['length', 'm'], ps_ld: ['length', 'm'] },
        sephand: { sh_t: ['temperature', '°C'], sh_vlimg: ['velocity', 'm/s'], sh_vliml: ['velocity', 'm/s'], sh_vlimt: ['velocity', 'm/s'], sh_vlimd: ['velocity', 'm/s'] },
        flamearr: { fa_t: ['temperature', '°C'] },
        cablesz: { cs_l: ['length', 'm'], cs_amb: ['temperature', '°C'] },
        vdrop: { vd_l: ['length', 'm'] },
        wts: { wts_Psurge: ['pressureG', 'psig'] },
        '*': {}
    };
    ENTRY_FIELDS.dca = ENTRY_FIELDS.pta = ENTRY_FIELDS.prism;

    // One spelling per unit: lower case, no spaces, dots or degree signs, ³ → 3, "10³" → e3, "/day" → /d, one slash only.
    function _ukey(s) {
        s = String(s == null ? '' : s).trim().toLowerCase()
            .replace(/10\s*(?:³|\^\s*3)/g, 'e3').replace(/10\s*(?:⁶|\^\s*6)/g, 'e6').replace(/10\s*(?:⁻⁶|\^\s*[-−]\s*6)/g, 'e-6')
            .replace(/³/g, '3').replace(/²/g, '2').replace(/ⁿ/g, 'n').replace(/[µμ]/g, 'u').replace(/[°º·∙⋅.*^()\s\u00a0\u202f]/g, '')
            .replace(/^deg(?:rees?)?/, '').replace(/\/(?:hours?|hrs?)/g, '/h').replace(/\/days?(?=$|\/)/g, '/d').replace(/\/minutes?/g, '/min').replace(/\/sec(?:onds?)?/g, '/s');
        var i = s.indexOf('/');
        return i === -1 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\//g, '');
    }
    // {spelling: unit def}, [listed defs] of a category now (the gas factors move with the Sm³ basis). def: {u: name, f, o, own, hide, basis, gas}
    function _entryTable(cat) {
        if (CATEGORIES[cat] && CATEGORIES[cat].of) cat = CATEGORIES[cat].of;      // a field with a stored unit takes every unit of its quantity
        var C = CATEGORIES[cat], T = { by: {}, list: [], amb: null, frac: false }, seen = {};
        function put(d, keys) {
            if (!d.hide && !seen[d.u]) { seen[d.u] = 1; T.list.push(d); }
            keys.forEach(function (k) {
                k = _ukey(k);
                if (!k) return;
                [k].concat(ENTRY_ALIAS[k] || [], d.gas ? (ENTRY_ALIAS[k + '#'] || []) : []).forEach(function (a) { if (!Object.prototype.hasOwnProperty.call(T.by, a)) T.by[a] = d; });
            });
        }
        if (cat === 'size64') { put({ u: '64ths', f: 1, o: 0, own: true }, ['64ths']); T.frac = true; }
        else if (!C) return null;
        else if (Object.prototype.hasOwnProperty.call(ENTRY_PRESS, cat)) {
            var B = ENTRY_PRESS[cat], P = [['psi', C.imperial.factor], ['bar', 100], ['kPa', 1], ['MPa', 1000], ['kg/cm²', 98.0665], ['mbar', 0.1, 1], ['Pa', 0.001, 1], ['ksi', 1000 * C.imperial.factor, 1]];
            var nm = function (u, b) { return u === 'psi' ? 'psi' + b : b ? u + '(' + b + ')' : u; };
            P.forEach(function (p) { put({ u: nm(p[0], B), f: p[1], o: 0, own: p[0] === 'psi' || p[0] === 'kPa', hide: !!p[2], bare: p[0], basis: B }, [p[0] + B].concat(p[0] === 'kg/cm²' ? ['kgf/cm2' + B, 'ksc' + B] : [])); });
            P.forEach(function (p) {      // the other basis: through the atmospheric pressure (a difference has none)
                if (B) put({ u: nm(p[0], B === 'g' ? 'a' : 'g'), f: p[1], o: 0, hide: !!p[2] || p[0] === 'MPa' || p[0] === 'kg/cm²', atm: B === 'g' ? -1 : 1, basis: B === 'g' ? 'a' : 'g' }, [p[0] + (B === 'g' ? 'a' : 'g')].concat(p[0] === 'kg/cm²' ? ['kgf/cm2' + (B === 'g' ? 'a' : 'g')] : []));
                else ['a', 'g'].forEach(function (b) { T.by[_ukey(p[0] + b)] = { diff: true }; });
            });
            if (B) P.forEach(function (p) { var k = _ukey(p[0]); if (!T.by[k]) T.by[k] = T.by[_ukey(p[0] + B)]; if (p[0] === 'kg/cm²') { T.by['kgf/cm2'] = T.by['ksc'] = T.by[k]; } });
            return T;
        } else {
            var gas = /^gas(Volume|Rate|RateSmall|VolumeStd)$/.exec(cat), I = C.imperial, M = C.metric;
            // both labels first, then their other spellings: mPa·s is another spelling of cp and still a unit of its own on the screen
            var own = [I, M].map(function (s) { return { u: s.label || s.unit, f: s.factor, o: s.offset || 0, own: true, hide: !s.label, gas: !!gas || !!_gasSign(cat) }; });
            own.forEach(function (d) { var k = _ukey(d.u); if (k && !d.hide && !Object.prototype.hasOwnProperty.call(T.by, k)) T.by[k] = d; });
            [I, M].forEach(function (s, i) { put(own[i], [s.label, gas ? '' : s.unit]); });
            if (gas) {
                var per = /^gasRate/.test(cat) ? '/d' : '', big = cat === 'gasRate' || cat === 'gasVolume';
                var scf = I.factor / (big ? 1e6 : cat === 'gasRateSmall' ? 1e3 : 1), sm = M.factor / (big ? 1e3 : 1), nm3 = baseVolumeFactor({ Tb_F: 32, Pb_psia: ATM_PSIA }, _gasFrom());
                var G3 = [[per ? 'MMSCFD' : 'MMSCF', 1e6 * scf], [per ? 'MSCFD' : 'MSCF', 1e3 * scf], ['scf' + per, scf], ['Sm³' + per, sm], ['10³ Sm³' + per, 1e3 * sm], ['10⁶ Sm³' + per, 1e6 * sm, 1], ['Nm³' + per, nm3], ['10³ Nm³' + per, 1e3 * nm3, 1]];
                if (per) G3.push(['MSCF/h', 24e3 * scf, 1], ['scf/h', 24 * scf, 1], ['Sm³/h', 24 * sm, 1], ['Nm³/h', 24 * nm3, 1]);
                G3.forEach(function (g) { put({ u: g[0], f: g[1], o: 0, hide: !!g[2], gas: true }, [g[0]]); });
                T.amb = per || '/';
            }
            T.frac = cat === 'lengthSmall' || cat === 'lengthCm' ? 1 : cat === 'length' || cat === 'lengthFtCm' ? 2 : 0;
        }
        (ENTRY_X[cat] || []).forEach(function (x) { put({ u: x[0], f: x[1], o: x[2] || 0, hide: !!x[3] }, [x[0]].concat(x[4] || [])); });
        return T;
    }
    function entryUnits(cat) {
        var T = _entryTable(cat);
        return T ? T.list.filter(function (d) { return !!d.u; }).map(function (d) { return { unit: d.u, own: !!d.own }; }) : [];
    }
    function _entryDc() { var F = G.WTS_numFormat; return !!(F && typeof F.decimalComma === 'function' && F.decimalComma()); }
    // A number in the app's number format (NaN = none). With the decimal comma off, "1.500,5" does not fit it.
    function _entryNum(s) {
        s = String(s).trim().replace(/^−/, '-').replace(/^([-+])\s+/, '$1');
        var F = G.WTS_numFormat, dc = _entryDc();
        if (!dc && (/^[-+]?\d{1,3}(\.\d{3})+,\d+$/.test(s) || /^[-+]?0\d*,/.test(s))) return NaN;   // "0,500" is no thousand
        if (F && typeof F.parse === 'function') return F.parse(s, dc);
        return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s) ? parseFloat(s) : NaN;
    }
    // "9 5/8", "9-5/8", "42/64" → inches
    function _entryFrac(s) {
        var m = /^(?:(\d+)[\s-]+)?(\d+)\s*\/\s*(\d+)$/.exec(String(s).trim());
        if (!m || !(+m[3] > 0) || +m[2] >= +m[3]) return NaN;
        return (m[1] ? +m[1] : 0) + m[2] / m[3];
    }
    function _entryToCanon(cat, d, n) {
        var c = cat === 'size64' ? (n - d.o) * d.f : _convertValue(n, { factor: d.f, offset: d.o }, CATEGORIES[cat].imperial);
        return c;
    }
    function _entryFromCanon(cat, d, c) {
        return cat === 'size64' ? c / d.f + d.o : _convertValue(c, CATEGORIES[cat].imperial, { factor: d.f, offset: d.o });
    }
    function _n6(v, max) {              // a number for reading, in the app's number format
        var a = Math.abs(v), d = a >= 1e6 ? 0 : a > 0 ? Math.min(12, Math.max(0, 5 - Math.floor(Math.log(a) / Math.LN10 + 1e-12))) : 0;
        var F = G.WTS_numFormat;
        if (max != null) d = max;
        return F && typeof F.format === 'function' ? F.format(v, 0, Math.min(d, 12)) : String(Number(v.toFixed(Math.min(d, 12))));
    }
    function _entryErr(msg, choices) { var o = { error: msg }; if (choices) o.choices = choices; return o; }
    // A comma that is no thousands comma ("1,5", "150,5 bar"; 1,5 switched off): refused, with the other reading on one button.
    function _entryComma(num, rest) {
        num = String(num).trim().replace(/^−/, '-').replace(/^([-+])\s+/, '$1');
        // "1.500.000": the same mark twice, groups of three, and not the mark of the number format in force
        var g = /^([-+]?)(\d{1,3}([.,])\d{3}(?:\3\d{3})+)$/.exec(num), w = g ? (g[1] === '-' ? '-' : '') + g[2].replace(/[.,]/g, '') + (rest ? ' ' + rest : '') : '';
        if (g) return _entryErr('“' + num + '” does not fit the number format ' + (_entryDc() ? '1234,5' : '1,234.5') + '.', [{ unit: 'Take it as ' + w, text: w, take: true }]);
        if (_entryDc() || num.indexOf(',') === -1) return null;
        var m = /^([-+]?)(\d{1,3}(?:\.\d{3})+|\d*),(\d+)$/.exec(num), v = m ? (m[1] === '-' ? '-' : '') + (m[2].replace(/\./g, '').replace(/^0+(?=\d)/, '') || '0') + '.' + m[3] + (rest ? ' ' + rest : '') : '';
        return _entryErr('“' + num + '” does not fit the number format 1,234.5. The decimal comma is switched on under Numbers in the Units menu.', m ? [{ unit: 'Take it as ' + v, text: v, take: true }] : null);
    }
    // text that a number can still come out of: "-", "1,", "9-5/" where fractions are read
    function _entryGoOn(t, frac) {
        if (!/^[-+−]\s*$/.test(t) && !(!_entryDc() && /^[-+−]?\s*\d[\d,.]*,$/.test(t)) && !/^[-+−]?\s*\d*[.,]\d[\d.,]*[.,]$/.test(t) && !(frac && /^\d+[\s-]+\d*\s*\/?$|^\d+\s*\/$/.test(t))) return null;
        var e = _entryErr('Go on with the number.'); e.partial = true; return e;
    }
    // "64" and "10³ Sm³" start with a digit: they are a unit only after a space ("20 64ths"), never the end of a number ("164")
    function _entryCuts(t, i) { return /[\d.,]/.test(t.charAt(i)) && /[\d.,]/.test(t.charAt(i - 1)); }
    // Feet and inches in one entry: 5 ft 6 in · 5'6" · 5 ft 6 1/2 in. The inches stay below 12 and the feet are whole, so that it can be read in one way only.
    function _entryFeet(cat, T, t) {
        var F = T.by.ft, I = T.by['in'], m = F && I && F.f && I.f ? /^([-+−]?)\s*(\d[\d.,]*)\s*(?:ft|feet|foot|['’′])\.?\s*(?:and\s+|[-–]\s*)?(\d+\s*\/\s*\d+|\d[\d.,]*(?:[\s-]+\d+(?:\s*\/\s*\d*)?)?)\s*(in(?:\.|ch(?:es)?)?|["”″]|''|i|inche?|)$/i.exec(t) : null, e;
        if (!m) return null;
        var a = _entryNum(m[2]), b = _entryNum(m[3]); if (!isFinite(b)) b = _entryFrac(m[3]);
        if (/^(i|inc|inche|)$/i.test(m[4])) { e = _entryErr('Go on with the inches, for example ' + m[2] + ' ft 6 in.'); e.partial = true; return e; }
        if (!isFinite(a) || !isFinite(b)) return null;
        if (a % 1) return _entryErr('Feet with a decimal part and inches together can be read in two ways: type one of them.');
        if (!(b < 12)) return _entryErr(_n6(b) + ' in is a foot or more: type inches below 12 behind the feet.');
        var n = (m[1] && m[1] !== '+' ? -1 : 1) * (a + b / 12);
        return { value: Number(_entryToCanon(cat, F, n).toPrecision(12)), unit: F.u, n: Number(n.toPrecision(12)), mixed: true, basisNote: 'read as feet and inches', num: String(Number(n.toPrecision(12))) };
    }
    // A time of day or a duration in a field of hours, as on the Test Data Sheet: 06:30 is 6.5
    function _entryClock(cat, t) {
        var m = cat === 'time' ? /^(\d{1,3}):([0-5]?\d?)(?::([0-5]\d))?$/.exec(t) : null, e; if (!m) return null;
        if (m[2].length < 2) { e = _entryErr('Go on with the minutes, for example 06:30.'); e.partial = true; return e; }
        var h = +m[1] + m[2] / 60 + (m[3] || 0) / 3600; return { value: Number(h.toPrecision(12)), unit: 'hr', n: h, basisNote: 'read as hours and minutes', num: String(Number(h.toPrecision(12))) };
    }
    function parseEntry(cat, text, opts) {
        opts = opts || {};
        var T = _entryTable(cat), t = String(text == null ? '' : text).trim();
        if (!T) return _entryErr('Type the number only.');
        if (t === '') return _entryErr('Type a number and its unit.');
        var units = T.list.filter(function (d) { return !!d.u; }).map(function (d) { return d.u; });
        var ex = units.length > 1 ? ' It can be typed in ' + units.join(', ') + '.' : units.length ? ' The unit here is ' + units[0] + '.' : ' This field has no unit.';
        var fi = _entryFeet(cat, T, t) || _entryClock(cat, t); if (fi) return fi;
        var d = null, n = NaN, i, u, k, uk = '', note = [], hadUnit = true, nt = t;
        // the unit is the longest known spelling at the END of the text that leaves a number before it ("10³ Sm³/d" and "1/psi" start with digits)
        for (i = 1; i < t.length && !d; i++) {
            u = t.slice(i); k = _ukey(u);
            if (_entryCuts(t, i)) continue;
            if (!k || !Object.prototype.hasOwnProperty.call(T.by, k)) continue;
            n = _entryNum(t.slice(0, i));
            if (!isFinite(n) && T.frac && T.by[k].u === 'in') { n = _entryFrac(t.slice(0, i)); }
            if (isFinite(n)) { d = T.by[k]; uk = k; nt = t.slice(0, i).trim(); }
        }
        if (!d) {                        // a number alone, or a fraction of an inch
            n = _entryNum(t);
            var fr = isFinite(n) ? NaN : _entryFrac(t);
            if (isFinite(fr) && T.frac && T.frac !== 2) { n = fr; d = T.by['in']; note.push('read as inches'); }
            else if (isFinite(n)) {
                hadUnit = false;
                k = _ukey(opts.unit || (cat === 'size64' ? '64ths' : CATEGORIES[cat][_shown(cat)].label || CATEGORIES[cat][_shown(cat)].unit));
                d = T.by[k] || { u: '', f: 1, o: 0, own: true };
            }
        }
        if (!d) {
            var go = _entryGoOn(t, T.frac); if (go) return go;
            var m = /^([-+−]?[\d.,\s\u00a0\u202f\/]*\d(?:[eE][-+]?\d+)?)\s*([\s\S]*)$/.exec(t), rest = m ? m[2].trim() : t, num = m ? m[1].trim() : '';
            if (!m || rest === t) return _entryErr('Type a number first, then the unit.');
            if (!isFinite(_entryNum(num)) && !isFinite(_entryFrac(num))) {
                var cm = _entryComma(num, rest); if (cm) return cm;
                if (/,/.test(num)) return _entryErr('“' + num + '” does not fit the number format ' + (_entryDc() ? '1234,5' : '1,234.5') + '. The format is changed under Numbers in the Units menu.');
                return _entryErr('“' + num + '” is not one number.');
            }
            if (T.amb) {
                var rk = _ukey(rest), A = ENTRY_AMBIG[rk.replace(/\/d$/, '')] || ENTRY_AMBIG[rk.length > 1 ? rk.replace(/d$/, '') : rk] || null;
                if (A) return _entryErr('“' + rest + '” can be read in more than one way. Pick the one you mean:', A.map(function (x) { var q = T.amb === '/d' ? (/^M*SCF$/.test(x) ? x + 'D' : x + '/d') : x; return { unit: q, text: num + ' ' + q }; }));
            }
            if (rest === '') return _entryErr('“' + num + '” is a fraction: ' + (T.frac ? 'add the unit (in).' : 'type it as a decimal number.'));
            var pk = _ukey(rest), part = !!pk && Object.keys(T.by).some(function (x) { return x.indexOf(pk) === 0; });
            u = _entryErr((part ? 'Go on with the unit.' : '“' + rest + '” is not a unit this field knows.') + ex);
            if (part) u.partial = true;
            return u;
        }
        if (d.diff) return _entryErr('This field does not tell gauge from absolute: type the unit without (g) or (a).');
        var c = _entryToCanon(cat, d, n);
        if (d.atm) {
            var A0 = opts.atm || _entryAtm(null);
            c += d.atm * A0.psia;
            note.push('with ' + _n6(A0.psia) + ' psi atmosphere (' + A0.from + ')');
        }
        if (!isFinite(c)) return _entryErr('Type a number and its unit.');
        if (d.basis && !d.atm && (uk === _ukey(d.bare) || uk === 'kgf/cm2' || uk === 'ksc')) note.push('read as ' + d.u);
        if (d.gas && hadUnit) {
            if (/^(10[³⁶] )?Nm³/.test(d.u)) note.push('Nm³ at 0 °C / 101.325 kPa, scf at ' + baseText(_gasFrom()));
            else if (/Sm³/.test(d.u)) note.push('Sm³ at ' + (gasBasisGet() === '15C' ? '15 °C / 101.325 kPa' : 'the same standard conditions as the scf'));
            else note.push('scf at ' + (baseGet().perCalc ? 'this calculator’s standard conditions' : baseText(baseGet())));
        }
        return { value: Number(c.toPrecision(12)), unit: d.u, n: n, basisNote: note.join('; '), num: nt };
    }
    // A number and a unit out of lists of names (Unit Conversions): groups = [{key, units}], the open quantity first. A spelling of the open
    // quantity wins, then an exact name of another one, then another spelling. → {n, unit, group, note} | {error, partial}; unit '' = a bare number.
    var ENTRY_ALIAS2 = { 'tonshort': ['ton', 'tons', 'shortton', 'shorttons'], 'tonnemetric': ['t', 'te', 'tonne', 'tonnes', 'mt'], 'galus': ['gal', 'usgal', 'gallon', 'gallons'], 'miles': ['mi', 'mile'], 'yards': ['yd', 'yard'],
        'mmhg': ['torr'], 'therm': ['therms'], 'ft3/min': ['cfm', 'acfm'], 'lb/fts': ['lbm/fts'], 'sm3/d15c': ['sm3/d15'], 'api': ['degapi'], 'sg': [], 'oz': ['ounce', 'ounces'], 'g': ['gram', 'grams'], 'kwh': [] };
    function readQuantity(text, groups) {
        var t = String(text == null ? '' : text).trim(), has = Object.prototype.hasOwnProperty, exact = {}, other = {}, press = /^(psi|bar|kpa|mpa|kg\/cm2)([ag])$/;
        var put = function (M, k, g, u) { if (k && !has.call(M, k)) M[k] = { group: g, unit: u }; };
        (groups || []).forEach(function (g, i) {
            g.units.forEach(function (u) { put(exact, _ukey(u), g.key, u); });
            g.units.forEach(function (u) {
                var k = _ukey(u);
                [ENTRY_ALIAS, ENTRY_ALIAS2].forEach(function (A) { Object.keys(A).forEach(function (c) { var L = [c].concat(A[c]); if (L.indexOf(k) !== -1) L.forEach(function (a) { put(i ? other : exact, a, g.key, u); }); }); });
            });
        });
        var find = function (k) { return has.call(exact, k) ? exact[k] : has.call(other, k) ? other[k] : null; }, i, k, n = NaN, d = null, note = '', nt = t;
        if (t === '') return _entryErr('Type a number and its unit.');
        var g0 = groups && groups[0] || { key: '', units: [] }, gas0 = /gas/i.test(g0.key), liq0 = /liquid/i.test(g0.key), am = /^([-+−]?\s*[\d.,]*\d(?:[eE][-+]?\d+)?)\s*([a-z]+\d?)\s*(\/\s*d(?:ay)?|pd|d)?$/i.exec(t);
        // with a gas quantity open "10 MM" is no 10 mm and "5 M" no 5 m: refused with the readings to pick, as in the gas fields of the other pages
        if (gas0 && am && isFinite(_entryNum(am[1])) && has.call(ENTRY_AMBIG, _ukey(am[2])) && !g0.units.some(function (u) { return _ukey(u) === _ukey(am[2] + (am[3] || '')); }))
            return _entryErr('“' + (am[2] + (am[3] || '')) + '” can be read in more than one way (' + ENTRY_AMBIG[_ukey(am[2])].join(', ') + '). Pick the one you mean:', g0.units.filter(function (u) { return /^M+SCF/.test(u) && (_ukey(am[2]) !== 'mm' || /^MM/.test(u)); }).map(function (u) { return { unit: u, text: am[1] + ' ' + u }; }));
        for (i = 1; i < t.length && !d; i++) {
            k = _ukey(t.slice(i));
            if (_entryCuts(t, i)) continue;
            var p = press.exec(k), x = k ? find(k) || (p ? find(p[1]) : null) : null;
            if (!x || (liq0 && /gas/i.test(x.group) && !/[sm]cf|[sn]m3|[sn]cm/.test(k))) continue;   // a volume rate typed for a liquid is no gas
            n = _entryNum(t.slice(0, i));
            if (!isFinite(n) && x.unit === 'in') n = _entryFrac(t.slice(0, i));
            if (isFinite(n)) { d = x; nt = t.slice(0, i).trim(); if (p && !find(k)) note = 'gauge and absolute are not told apart here: the number is converted as it stands'; }
        }
        if (!d && isFinite(n = _entryNum(t))) d = { group: groups[0].key, unit: '' };
        if (d) return { n: n, unit: d.unit, group: d.group, note: note, num: nt };
        var go = _entryGoOn(t, true); if (go) return go;
        var m = /^([-+−]?[\d.,\s\u00a0\u202f\/]*\d(?:[eE][-+]?\d+)?)\s*([\s\S]*)$/.exec(t), rest = m ? m[2].trim() : '';
        if (!m) return _entryErr('Type a number first, then the unit.');
        var cm = isFinite(_entryNum(m[1])) || isFinite(_entryFrac(m[1])) ? null : _entryComma(m[1], rest); if (cm) return cm;
        if (!isFinite(_entryNum(m[1])) && !isFinite(_entryFrac(m[1]))) return _entryErr('“' + m[1].trim() + '” is not one number in the format ' + (_entryDc() ? '1234,5' : '1,234.5') + '.');
        k = _ukey(rest);
        var part = !!k && Object.keys(exact).concat(Object.keys(other)).some(function (a) { return a.indexOf(k) === 0; }), e = _entryErr(part || !rest ? 'Go on with the unit.' : '“' + rest + '” is not a unit of this page.');
        if (part || !rest) e.partial = true;
        return e;
    }
    // The atmospheric pressure between gauge and absolute: the page's own field, else the site setting, else 14.696 psia.
    function _entryAtm(el) {
        try {
            var pg = el && _byId('pgBody'), L = pg && pg.querySelectorAll ? pg.querySelectorAll('input[id$="_patm"], input[id$="_Patm"]') : [];
            for (var i = 0; i < L.length; i++) {
                if (L[i] === el || (el && !pg.contains(el))) continue;
                var v = readInput(L[i].id);
                if (isFinite(v) && v >= PATM_MIN && v <= PATM_MAX) return { psia: v, from: 'this page' };
            }
        } catch (e) { /* the site value */ }
        var s = patmResolve(14.696);
        return { psia: s.psia, from: s.fromSetting ? 'site setting' : 'standard' };
    }

    // ── the box ──
    var _ueQuiet = false;                // the events of _entryBack are no typing
    var _ue = null;                      // {el, spec, ov, inp, …} while it is open
    var _ueT = typeof WeakMap === 'function' ? new WeakMap() : null;   // number field → {v, memo}: the value before the edit that is going on
    function _isNumEl(t) { return !!(t && t.nodeType === 1 && String(t.localName || t.tagName || '').toLowerCase() === 'input' && String(t.getAttribute('type') || '').toLowerCase() === 'number'); }
    // "Design P" with "kPa(g)" on the line below it → "Design P (kPa(g))"
    function _headText(c) {
        var a = '', b = '', br = false;
        [].slice.call(c.childNodes || []).forEach(function (n) { var k = String(n.localName || '').toLowerCase(); if (k === 'br' || (k === 'div' && a.trim())) { br = true; b += k === 'br' ? ' ' : ' ' + n.textContent; } else if (br) b += n.textContent || ''; else a += n.textContent || ''; });
        if (!br) return c.textContent || '';
        a = a.trim(); b = b.trim();
        return a && b && _isUnitName(b) ? a + ' (' + b + ')' : a + ' ' + b;
    }
    function _entryLabel(el) {
        var td = el.closest ? el.closest('td, th') : null, l = null, s = '';
        try { l = (el.id && document.querySelector('label[for="' + el.id + '"]')) || (el.closest && el.closest('label')) || (td ? null : _findLabelFor(el)); } catch (e) { l = null; }
        if (!l && td) {                       // a table cell: the head of its column
            var tb = td.closest('table'), h = tb && tb.rows && tb.rows[0] && tb.rows[0].cells ? tb.rows[0].cells[td.cellIndex] : null;
            if (h && h !== td) l = h;
        }
        if (l) { var c = l.cloneNode(true); try { [].slice.call(c.querySelectorAll('button, input, select, [class*="help"], [class*="chip"], [data-badge-for]')).forEach(function (n) { n.remove(); }); } catch (e) {} s = _headText(c); }
        if (!s && el.getAttribute) s = el.getAttribute('aria-label') || el.getAttribute('placeholder') || '';
        return s.replace(/\s+/g, ' ').trim();
    }
    // Is it the name of a unit? Only then a refusal says "this field is in …" (a label can end in "(flowing)" or ", measured").
    var _knownU = null;
    function _isUnitName(u) {
        if (!_knownU) {
            _knownU = {};
            ['%', '% wt', 'wt %', 'vol %', 'mol %', '% mol', '% vol', 'ppm', 'ppb', 'mg/L', 'g/L', 'g/mL', 'mm²', 'µm', 'mV', 'V', 'mA', 'A', 'W', 'kW', 'MW', 'kVA', 'kVAr', 'kWh', 'Ω', 'ohm', 'Hz', 'rpm', 'dB', 'dBA', 'deg', '°', 'mil', 'mm/yr', 'cSt', 'mPa·s', 'lb/ft', 'kg/m', 'SG', 'API', 'g/mol', 'lb/lbmol', 'kg/kmol', 'J', 'kJ', 'years', 'yr', 'days', 'weeks', 'SPM', 'strokes/min', 'scfm', 'acfm', 'cfm', 'darcy', 'md', 'mils', 'inHg', 'mmHg', 'atm', 'ksi', 'lb/MMscf', 'psi²/cp'].forEach(function (x) { _knownU[_ukey(x)] = 1; });
            Object.keys(CATEGORIES).concat('size64').forEach(function (c) { if (c !== 'count') { var T = _entryTable(c); if (T) Object.keys(T.by).forEach(function (k) { _knownU[k] = 1; }); } });
        }
        return Object.prototype.hasOwnProperty.call(_knownU, _ukey(u)) || /^64ths/i.test(u);
    }
    // the unit words of a label: "Rate (BPD)", "Sodium, mg/L", "RO Size (64ths in)"
    function _labelUnitOf(lab) {
        var m = /\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$/.exec(lab) || /,\s*([^,\s][^,]*)$/.exec(lab), u = m ? m[1].replace(/^as shown,/, '').split(/[,;]/)[0].trim() : '';
        return u && u.length <= 18 && !/=|^(optional|blank|typed|fraction|assumed|valve|legacy|rated|excl|dimensionless|single)/i.test(u) && _isUnitName(u) ? u : / — /.test(lab) ? _labelUnitOf(lab.slice(0, lab.lastIndexOf(' — '))) : '';   // "Min (scf/d) — empty = alarm limits"
    }
    // what a field takes: {cat, tagged} | {cat, unit} (a fixed unit) | {unit: words of the label} (number only)
    function _entrySpec(el) {
        var cat = el.getAttribute('data-wts-unit-cat'), lab = _entryLabel(el), a = el.getAttribute('data-wts-entry');
        if ((!cat || cat === 'count') && /\b64ths\b|\/\s*64\b/i.test(lab)) return { cat: 'size64', unit: '64ths', label: lab };
        if (cat && CATEGORIES[cat]) {
            var w0 = _state.system === 'imperial' && !CATEGORIES[cat].field && el.getAttribute('data-wts-word');      // the word of the page for the field unit of this field: stock-tank oil in STB/d
            return w0 ? { cat: cat, tagged: true, label: lab, unit: CATEGORIES[cat].imperial.label, word: w0 } : { cat: cat, tagged: true, label: lab };
        }
        var F = ENTRY_FIELDS[_currentRoute || _detectRoute()] || {}, f = null;
        [F, ENTRY_FIELDS['*']].forEach(function (x) { if (f === null && el.id && Object.prototype.hasOwnProperty.call(x, el.id)) f = x[el.id]; });
        if (a && a.indexOf('|') > 0) f = a.split('|');      // category | unit | the word the page uses for it
        if (f === '') { var q = _labelUnitOf(lab); f = /^(stb|bbl)\/d$|^bpd$/i.test(q) ? ['liquidRate', 'bbl/d', q] : /^mscf\/d$|^mscfd$/i.test(q) ? ['gasRateSmall', 'MSCFD', q] : null; }
        if (f && CATEGORIES[f[0]]) return { cat: f[0], unit: f[1], word: f[2] || '', label: lab };
        return { cat: null, unit: _labelUnitOf(lab), label: lab };
    }
    function _entryDef(cat, unit) { var T = _entryTable(cat); return (T && T.by[_ukey(unit)]) || null; }
    // the word the page uses for its unit (STB/d on a page that says STB/d, where the table says BPD): in the box, on its button and in its messages
    function _entryWord(spec, u) { var d = spec && spec.word && spec.cat && u ? _entryDef(spec.cat, spec.unit) : null; return d && (d.u === u || _ukey(spec.unit) === _ukey(u)) ? spec.word : u; }
    // canonical value → the text the field will show, and its unit
    function _entryShown(spec, c) {
        if (spec.tagged) {
            var sys = _shown(spec.cat), cfg = CATEGORIES[spec.cat][sys], v = sys === 'imperial' ? c : convertCategory(c, spec.cat, 'imperial', sys);
            if (sys !== 'imperial') v = _roundForDisplay(v, spec.cat, sys);
            else if (typeof cfg.dp === 'number') v = Number(v.toFixed(cfg.dp));
            else if (Math.abs(v) < 1e6) v = Number(v.toPrecision(6)); else v = Number(v.toFixed(1));
            return { text: String(v), v: v, unit: cfg.label };
        }
        var d = _entryDef(spec.cat, spec.unit), w = Number(_entryFromCanon(spec.cat, d, c).toPrecision(7));
        return { text: String(w), v: w, unit: spec.unit };
    }
    // Range of the field (min / max are in its stored unit): the message is in the unit that was typed.
    function _entryRange(el, spec, r) {
        var lo = parseFloat(el.getAttribute('min')), hi = parseFloat(el.getAttribute('max')), d = _entryDef(spec.cat, r.unit) || { f: 1, o: 0 };
        var own = spec.tagged ? r.value : parseFloat(_entryShown(spec, r.value).text);
        var say = function (lim) {
            var c = spec.tagged ? lim : _entryToCanon(spec.cat, _entryDef(spec.cat, spec.unit), lim);
            if (d.atm) c -= d.atm * _entryAtm(el).psia;
            return _n6(_entryFromCanon(spec.cat, d, c)) + (r.unit ? ' ' + r.unit : '');
        };
        var eps = 1e-9 * Math.max(1, Math.abs(own));
        if (isFinite(lo) && own < lo - eps) return 'This field takes ' + say(lo) + ' or more.';
        if (isFinite(hi) && own > hi + eps) return 'This field takes ' + say(hi) + ' or less.';
        return '';
    }
    function _entryRead(el, spec, text) {
        if (spec.read) return spec.read(text);
        if (!spec.cat) {                // number only; the label's own unit after it is fine
            var s = String(text).trim(), n = _entryNum(s), u = spec.unit, i;
            for (i = 1; i < s.length && !isFinite(n) && u; i++) if (_ukey(s.slice(i)) === _ukey(u)) n = _entryNum(s.slice(0, i));
            if (isFinite(n)) return { value: n, unit: u, shown: { text: String(n), v: n, unit: u } };
            var go = _entryGoOn(s, false); if (go) return go;
            var cm = /^[-+−]?\s*[\d.,]+$/.test(s) ? _entryComma(s, '') : null; if (cm) return cm;
            return _entryErr('Type the number only' + (u ? ': this field is in ' + u : '') + '.');
        }
        var r = parseEntry(spec.cat, text, { atm: _entryAtm(el), unit: spec.tagged ? '' : spec.unit });
        var own = spec.word ? (_entryDef(spec.cat, spec.unit) || {}).u : '', say = function (t) { return own ? t.split(/( |, )/).map(function (w) { return w === own ? spec.word : w === own + '.' ? spec.word + '.' : w; }).join('') : t; };
        if (r.error) { r.error = say(r.error); return r; }
        var bad = _entryRange(el, spec, r);
        if (bad) return _entryErr(say(bad));
        r.shown = _entryShown(spec, r.value);
        // typed in the field's own unit: the number as typed, exactly as if it had been typed in the field
        if (!r.mixed && _ukey(r.unit) === _ukey(r.shown.unit)) { r.plain = true; r.shown = { text: String(r.n), v: r.n, unit: r.shown.unit }; }
        return r;
    }
    // user = a person entered it (the entry box): detail {user: true}, so a page takes its "taken from …" mark away as for the browser's own event (6.3)
    function _fieldEvents(el, user) {
        ['input', 'change'].forEach(function (t) { try { el.dispatchEvent(user && typeof CustomEvent === 'function' ? new CustomEvent(t, { bubbles: true, detail: { user: true } }) : new Event(t, { bubbles: true })); } catch (e) { /* no Event */ } });
    }
    function _entryStore(el, spec, r) {
        if (spec.set) { spec.set(r); return; }
        _nset(el, r.shown.text);
        if (spec.tagged) { var c = String(r.value); if (r.plain) el.__wts_memo = null; else _setMemo(el, spec.cat, 'imperial', c, c); }
        _fieldEvents(el, true);
        if (r.unit && r.unit !== r.shown.unit && !el.getAttribute('title') && el.closest && el.closest('.fg-item')) {
            var tip = 'entered as ' + _n6(r.n) + ' ' + r.unit;
            el.setAttribute('title', tip); el.__wtsUeTip = String(_nget(el));
        }
    }
    function _entryBefore(el) { var b = _ueT && _ueT.get(el); return b || { v: String(_nget(el)), memo: el.__wts_memo || null }; }
    // The edit that is going on in a number field: {v, memo} from before it, raw = the characters typed so far (while they are no number yet the
    // browser gives '' for "-" or "9-"), typed = something was typed, unmark = puts the page's "out of date" marks back as they were.
    function _ueEdit(el) {
        var b = _ueT && _ueT.get(el);
        if (!b) { b = { v: String(_nget(el)), memo: el.__wts_memo || null, raw: String(_nget(el)), typed: false, unmark: typeof G.__wtsStaleMarks === 'function' ? G.__wtsStaleMarks() : null }; if (_ueT) _ueT.set(el, b); }
        return b;
    }
    function _ueRaw(el) {                // the text in the field now, as typed
        var v = String(_nget(el)), b = _ueT && _ueT.get(el);
        return v === '' && b && el.validity && el.validity.badInput ? b.raw : v;
    }
    // Said to a page that keeps "typed by somebody" for a field (Pipe Service Life, Hydrate Management): the typing was taken back, so nobody typed.
    function _undone(el) { try { el.dispatchEvent(new Event('wts:entry-undone', { bubbles: true })); } catch (e) { /* no Event */ } }
    // The value from before the edit. Up to here the field fired 'input' only (its digits before the unit), so 'input' takes them back.
    // before = {v, memo} (from entryNow): the value to go back to when no edit is open any more (a cell of a strip that was left and still waits).
    function _entryBack(el, both, before) {
        var b = _entryBefore(el);
        if (before) { b = { v: String(before.v), memo: before.memo || null, unmark: b.unmark }; if (_ueT) _ueT['delete'](el); }
        if (String(_nget(el)) === b.v && !both) { el.__wts_memo = b.memo; _undone(el); return; }
        _nset(el, b.v); el.__wts_memo = b.memo;
        _ueQuiet = true;
        try { if (both) _fieldEvents(el); else el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* no Event */ }
        _ueQuiet = false;
        _undone(el);
        if (both && b.unmark) b.unmark();
    }
    var UE_CSS = '.wts-ue{position:fixed;left:var(--ue-x,8px);top:var(--ue-y,8px);z-index:100000;width:300px;max-width:calc(100vw - 16px);box-sizing:border-box;padding:12px;background:var(--bg2,#161b22);color:var(--text,#e6edf3);border:1px solid var(--accent,#f0883e);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.5);font-size:13px;line-height:1.4}.wts-ue[role=alert]{pointer-events:none}' +      // a note says something and is pressed by nobody: the press goes to the field under it
        '.wts-ue-l{color:var(--text2,#8b949e);margin-bottom:6px}.wts-ue input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:8px 10px;background:var(--bg,#0d1117);color:var(--text,#e6edf3);border:1px solid var(--border,#30363d);border-radius:6px}' +
        '.wts-ue-r{margin:8px 0;font-weight:600;overflow-wrap:anywhere}.wts-ue-r small{display:block;font-weight:400;font-size:12px;color:var(--text2,#8b949e)}.wts-ue-r.bad{color:var(--red,#f85149);font-weight:400}.wts-ue-r.part{color:var(--text2,#8b949e);font-weight:400}' +
        '.wts-ue-u{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 10px}.wts-ue button{padding:5px 9px;min-height:30px;border:1px solid var(--border,#30363d);border-radius:12px;background:var(--bg3,#1c2128);color:var(--text,#e6edf3);font:inherit;font-size:12px;cursor:pointer}' +
        '.wts-ue button.on{border-color:var(--accent,#f0883e);color:var(--accent,#f0883e)}.wts-ue-f{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--text2,#8b949e);font-size:12px}.wts-ue-f button{border-radius:6px}';
    var UE_KEY = 'wtspref_entry_unit';   // device: the last unit typed per quantity
    function _ueLast(cat, unit) {
        var o = {}; try { o = JSON.parse(_lsGet(UE_KEY) || '{}') || {}; } catch (e) { o = {}; }
        if (unit === undefined) return typeof o[cat] === 'string' ? o[cat] : '';
        if (o[cat] !== unit) { o[cat] = unit; _lsSet(UE_KEY, JSON.stringify(o)); }
        return unit;
    }
    function _ueCalc() {                 // where the page's Calculate buttons are
        var pg = _byId('pgBody'), L = [];
        try { L = pg ? [].slice.call(pg.querySelectorAll('button[onclick]')) : []; } catch (e) { L = []; }
        return L.filter(function (b) { return /^\s*(window\.)?calc/.test(b.getAttribute('onclick') || ''); }).map(function (b) { return b.getBoundingClientRect(); }).filter(function (q) { return q.width > 0 && q.height > 0; });
    }
    function _uePlace() {
        if (!_ue) return;
        var r = _ue.el.getBoundingClientRect(), W = G.innerWidth || 1280, H = G.innerHeight || 800, b = _ue.ov.getBoundingClientRect(), vv = G.visualViewport;
        if (vv && vv.height) H = Math.min(H, vv.offsetTop + vv.height);
        var cs = null; try { cs = G.getComputedStyle(_ue.ov); } catch (e) {}
        var ins = function (k) { return 8 + ((cs && cs.getPropertyValue && parseFloat(cs.getPropertyValue(k))) || 0); }, T = ins('--ue-st'), B = ins('--ue-sb');   // the iPhone insets (ios-styles.css)
        var w = b.width || 300, h = b.height || 190, x = Math.max(8, Math.min(r.left, W - w - 8)), y = r.bottom + 4;
        if (y + h > H - B) y = r.top - h - 4 >= T ? r.top - h - 4 : H - h - B;
        y = Math.max(T, Math.min(y, H - h - B));      // the field scrolled out of the window: the box stays in it (it holds the clicks)
        // not over the Calculate button, when there is another place at the field: above it, right of it, left of it
        var btn = _ueCalc(), hits = function (p) { return btn.some(function (q) { return p[0] < q.right && p[0] + w > q.left && p[1] < q.bottom && p[1] + h > q.top; }); };
        if (hits([x, y])) {
            var ys = Math.max(T, Math.min(r.top, H - h - B)), alt = [[x, r.top - h - 4], [r.right + 8, ys], [r.left - w - 8, ys]].filter(function (p) { return p[0] >= 8 && p[0] + w <= W - 8 && p[1] >= T && p[1] + h <= H - B && !hits(p); })[0];
            if (alt) { x = alt[0]; y = alt[1]; }
        }
        _ueAt(_ue.ov, x, y);
    }
    function _ueAt(b, x, y) { b.style.setProperty('--ue-x', Math.round(x) + 'px'); b.style.setProperty('--ue-y', Math.round(y) + 'px'); }
    function _ueShow() {
        if (!_ue) return null;
        var U = _ue, t = U.inp.value.trim(), as = U.unit && (isFinite(_entryNum(t)) || (U.unit === 'in' && isFinite(_entryFrac(t)))) ? U.unit : '';      // a bare number is read in the unit that is marked
        var r = _entryRead(U.el, U.spec, as ? t + ' ' + as : U.inp.value), q = U.res;
        if (as && !r.error) { r.num = t; r.basisNote = 'read as ' + _entryWord(U.spec, as) + (r.basisNote ? '; ' + r.basisNote : ''); }
        else if (!t) { r.partial = true; if (U.unit) r.error = 'Type a number in ' + _entryWord(U.spec, U.unit) + '.'; }
        else if (!r.error && r.unit !== U.unit) U.unit = null;                    // another unit was typed: the pressed one no longer counts
        var on = r.error ? (t ? '' : U.unit || U.own) : r.unit;
        while (q.firstChild) q.removeChild(q.firstChild);
        q.className = 'wts-ue-r' + (r.error ? (r.partial ? ' part' : ' bad') : '');
        q.appendChild(document.createTextNode(r.error || '= ' + _n6(r.shown.v, _dpOf(r.shown.text)) + (r.shown.unit === '64ths' ? '/64 in' : r.shown.unit ? ' ' + _entryWord(U.spec, r.shown.unit) : '')));
        if (r.basisNote) { var sm = document.createElement('small'); sm.textContent = r.basisNote; q.appendChild(document.createTextNode(' ')); q.appendChild(sm); }
        U.inp.setAttribute('aria-invalid', r.error ? 'true' : 'false');
        while (U.units.firstChild) U.units.removeChild(U.units.firstChild);
        var L = r.choices ? r.choices.map(function (c) { return c.unit; }) : (U.spec.units ? U.spec.units(r) : U.spec.cat ? entryUnits(U.spec.cat).map(function (x) { return x.unit; }) : []);
        if (L.length > 1 || r.choices) L.forEach(function (u) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = _entryWord(U.spec, u); if (u === on) b.className = 'on'; b.setAttribute('aria-pressed', u === on ? 'true' : 'false');
            b.addEventListener('click', function () { _uePick(u); }); U.units.appendChild(b);
        });
        U.units.style.display = U.units.firstChild ? '' : 'none';
        U.last = r;
        _uePlace();
        return r;
    }
    function _dpOf(t) { var m = /\.(\d+)$/.exec(t); return m ? m[1].length : /e/i.test(t) ? null : 0; }
    // a unit button: the number stays and takes that unit; a value the box itself filled in is converted instead. The unit stays the one a bare
    // number is read in, so it can be picked first and the number typed after it.
    function _uePick(u) {
        var U = _ue; if (!U) return;
        var c = U.last && U.last.choices ? U.last.choices.filter(function (x) { return x.unit === u; })[0] : null;
        if (c && c.take) { U.inp.value = c.text; _ueSet(true); return; }         // "Take it as 1.5": says what it does, and does it
        var n = 0, sel = 0; U.unit = u === U.own ? null : u;
        if (!U.inp.value.trim()) { /* the number comes next */ }
        else if (U.filled !== null && U.inp.value === U.filled) { U.filled = U.inp.value = _ueText(U, u); n = U.inp.value.indexOf(' '); sel = 1; }
        else {
            var m = /^\s*([-+−]?[\d.,\s\u00a0\u202f\/]*\d(?:[eE][-+]?\d+)?)/.exec(U.inp.value), k = m ? m[1].trim() : '';
            // the unit in the box can start with digits itself (283 10³ Sm³/d): the number is the one that was read, else the first one
            if (U.last && !U.last.error && U.last.num != null) k = U.last.num;
            else if (k && !isFinite(_entryNum(k)) && !isFinite(_entryFrac(k)) && k.indexOf(',') === -1) { k = k.split(/[\s\u00a0\u202f]+/)[0]; }
            U.inp.value = k ? k + ' ' + _entryWord(U.spec, u) : ''; n = k.length;
        }
        _ueShow();
        try { U.inp.focus(); if (n > 0 && U.inp.setSelectionRange) U.inp.setSelectionRange(sel ? 0 : n, n); } catch (e) {}      // typed next: over the converted number, or on at the end of the own one
    }
    // the present value of the field in a unit (openEntry without text)
    function _ueText(U, u) {
        var s = U.spec, c = s.tagged ? parseFloat(_canonicalText(U.el, s.cat)) : NaN, d = s.cat ? _entryDef(s.cat, u) : null;
        if (!s.tagged && s.cat) c = _entryToCanon(s.cat, _entryDef(s.cat, s.unit), parseFloat(_nget(U.el)));
        if (!isFinite(c) || !d) return String(_nget(U.el));
        if (d.atm) c -= d.atm * _entryAtm(U.el).psia;
        var v = Number(_entryFromCanon(s.cat, d, c).toPrecision(6)), t = String(v);
        return (_entryDc() ? t.replace('.', ',') : t) + ' ' + _entryWord(s, d.u);
    }
    function _ueClose(focus) {
        var U = _ue; if (!U) return;
        _ue = null;
        if (U.ov.parentNode) U.ov.parentNode.removeChild(U.ov);
        ['mousedown', 'click'].forEach(function (t) { document.removeEventListener(t, _ueOutside, true); });
        ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (t) { document.removeEventListener(t, _ueFs); });
        if (G.removeEventListener) G.removeEventListener('keydown', _ueKeyCap, true);
        document.removeEventListener('scroll', _uePlace, true);
        if (G.removeEventListener) G.removeEventListener('resize', _uePlace);
        if (_ueT) _ueT['delete'](U.el);
        if (focus) try { _ueLive(U).focus(); } catch (e) {}
    }
    // the field itself, or the one that took its place when the page was drawn again
    function _ueLive(U) { var n = U.el.isConnected === false && U.el.id ? _byId(U.el.id) : null; return n && _isNumEl(n) ? n : U.el; }
    // Enter, Tab, Set or a click elsewhere. false = the text cannot be read: nothing is stored and the box stays.
    function _ueSet(focus) {
        var U = _ue; if (!U) return true;
        if (U.filled !== null && U.inp.value === U.filled) { _ueClose(focus); return true; }   // shown, not changed: nothing to write
        var r = _ueShow();
        if (!r || r.error) { try { U.inp.focus(); } catch (e) {} return false; }
        U.busy = true;
        U.el = _ueLive(U);
        _entryStore(U.el, U.spec, r);
        if (U.spec.cat && r.unit) _ueLast(U.spec.cat, r.unit);
        _ueClose(focus);
        return true;
    }
    // Enter or Set in the box: the value is in the field, and the page kit hears that the person is done (a strip that sets together then sends all that
    // waits, WTS_ui.strip). Tab and a press elsewhere only put the value into the field.
    function _ueDone() { var U = _ue; if (!U || !_ueSet(true)) return; try { _ueLive(U).dispatchEvent(new Event('wts:entry-enter', { bubbles: true })); } catch (e) { /* no Event */ } }
    // Esc, Cancel, or a second click elsewhere: the field holds the value from before the edit since the box opened, and the marks go back with it
    function _ueCancel(focus) {
        if (!_ue) return;
        var b = _ueT && _ueT.get(_ue.el);
        _ue.busy = true;
        if (b && b.unmark) b.unmark();
        _ueClose(focus);
    }
    // full screen was left (Esc does that before any script hears of it) or the page behind drew itself again without the box
    function _ueFs() { if (_ue && (_ue.ov.isConnected === false || _ueLive(_ue).isConnected === false)) _ueCancel(false); }
    // Leaving with the mouse is leaving a field: the value is set before the click acts (Calculate must not run on the value from before);
    // a text that cannot be read keeps the box open, and that click does nothing. The next one leaves: the old value stays, and it is said.
    function _ueOutside(ev) {
        var U = _ue; if (!U || (U.ov.contains && U.ov.contains(ev.target))) { if (U) U.hold = false; return; }
        if (U.ov.isConnected === false) { _ueCancel(false); return; }             // gone with the panel it was in: nothing to hold
        if (ev.type === 'click' && !U.hold) return;
        if (ev.type === 'mousedown' && U.refused === U.inp.value) {
            var el = _ueLive(U), t = U.inp.value.trim(); _ueCancel(false);
            _ueNote(el, (t ? '“' + t + '” was not set' : 'Nothing was set') + (String(_nget(el)) === '' ? ': the field is empty.' : ': the value is still ' + _nget(el) + '.'));
            return;
        }
        if (ev.type === 'mousedown' && _ueSet(false)) return;
        if (ev.type === 'mousedown') U.refused = U.inp.value;
        U.hold = ev.type === 'mousedown';
        ev.preventDefault(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation(); else ev.stopPropagation();
    }
    function _ueNext(el, back) {         // Tab goes on from the field, as if it had been left there
        var L = [].slice.call(document.querySelectorAll('input, select, textarea, button, a[href], [tabindex]')).filter(function (x) {
            return x === el || (!x.disabled && x.tabIndex >= 0 && x.type !== 'hidden' && x.getClientRects && x.getClientRects().length > 0);
        }), i = L.indexOf(el), n = L[i + (back ? -1 : 1)];
        if (i !== -1 && n) try { n.focus(); if (n.select && _isNumEl(n)) n.select(); } catch (e) {}
    }
    function _ueKey(ev) {
        if (!_ue) return;
        var k = ev.key, el = _ue.el;
        if (k === 'Enter' && String(ev.target && ev.target.localName) !== 'button') { ev.preventDefault(); ev.stopPropagation(); _ueDone(); }
        else if (k === 'Escape' || k === 'Esc') { ev.preventDefault(); ev.stopPropagation(); _ueCancel(true); }
        else if (k === 'Tab' && ev.target === _ue.inp) { ev.preventDefault(); ev.stopPropagation(); if (_ueSet(false)) _ueNext(el, ev.shiftKey); }
        else ev.stopPropagation();
    }
    // Esc and Tab in the box belong to it: a full-screen layer listens on the document before the box hears them
    function _ueKeyCap(ev) {
        if (!_ue || !_ue.ov.contains || !_ue.ov.contains(ev.target) || !/^(Escape|Esc|Tab)$/.test(ev.key)) return;
        _ueKey(ev);
        if (ev.defaultPrevented && ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        else if (ev.key === 'Tab') ev.stopPropagation();
    }
    // Where the box goes: into the open dialog or the full-screen layer its field is in (what is outside is inert or not drawn), else the page.
    function _ueHost(el) {
        var fs = document.fullscreenElement || document.webkitFullscreenElement || null;
        return (el.closest && el.closest('dialog[open]')) || (fs && fs !== el && fs.contains && fs.contains(el) && fs !== document.documentElement ? fs : null) || (el.closest && el.closest('[role="dialog"][aria-modal="true"]')) || document.body;
    }
    // A finger, no keyboard to speak of: the number pad has no letters and there is no Esc.
    function _ueTouch() { try { return !!(G.matchMedia && G.matchMedia('(hover: none) and (pointer: coarse)').matches); } catch (e) { return false; } }
    function _ueStyle() {
        if (_byId('wts_ue_css')) return;
        var st = document.createElement('style'); st.id = 'wts_ue_css'; st.textContent = UE_CSS; (document.head || document.body).appendChild(st);
    }
    function openEntry(el, text) {
        if (typeof el === 'string') el = _byId(el);
        if (!_hasDoc || !_isNumEl(el) || el.disabled || el.readOnly) return false;
        if (_ue) { if (_ue.el === el && text == null) return true; if (!_ueSet(false)) return false; }
        var spec = el.__wtsEntry || _entrySpec(el);
        _ueStyle();
        var ov = document.createElement('div'); ov.className = 'wts-ue rp-skip';
        ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Value with a unit'); ov.setAttribute('data-rp-nosnap', ''); ov.setAttribute('data-no-persist', '');
        var lab = document.createElement('div'); lab.className = 'wts-ue-l'; lab.textContent = spec.label || 'Value';
        var inp = document.createElement('input'); inp.type = 'text'; inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('spellcheck', 'false'); inp.setAttribute('aria-label', (spec.label || 'Value') + ', with its unit');
        var res = document.createElement('div'); res.className = 'wts-ue-r'; res.setAttribute('role', 'status');
        var un = document.createElement('div'); un.className = 'wts-ue-u';
        var ft = document.createElement('div'); ft.className = 'wts-ue-f';
        var ht = document.createElement('span'); ht.textContent = _ueTouch() ? '' : 'Enter sets it · Esc leaves it';
        var no = document.createElement('button'); no.type = 'button'; no.textContent = 'Cancel'; no.setAttribute('title', 'Keep the value from before');
        no.addEventListener('click', function () { _ueCancel(true); });
        var ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'Set';
        ok.addEventListener('click', _ueDone);
        [ht, no, ok].forEach(function (x) { ft.appendChild(x); }); ht.style.flex = '1';
        [lab, inp, res, un, ft].forEach(function (x) { ov.appendChild(x); });
        _ue = { el: el, spec: spec, ov: ov, inp: inp, res: res, units: un, filled: null, last: null, busy: false, hold: false, refused: null, unit: null, own: '' };      // unit = what a bare number is read in (null = the field's own)
        ov.__wtsFor = el;                // for the page kit: a press in the box is a press at its field
        _ueEdit(el);
        if (text != null) inp.value = String(text).replace(/\s+/g, ' ');
        else _ue.filled = inp.value = _ueText(_ue, (spec.cat && _ueLast(spec.cat)) || (spec.tagged ? _label(spec.cat) : spec.unit) || '');
        if (spec.cat) {                  // the value is shown in the last unit used: a number typed over it is in that unit too, and the box says so
            var d0 = _entryDef(spec.cat, spec.tagged ? _label(spec.cat) : spec.unit), i0 = inp.value.indexOf(' '), u0 = text == null && i0 > 0 ? inp.value.slice(i0 + 1) : ''; _ue.own = d0 ? d0.u : '';
            if (u0 && u0 !== _entryWord(spec, _ue.own)) _ue.unit = u0;
        }
        inp.addEventListener('input', _ueShow);
        ov.addEventListener('keydown', _ueKey);
        _ueHost(el).appendChild(ov);
        ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (t) { document.addEventListener(t, _ueFs); });
        if (G.addEventListener) G.addEventListener('keydown', _ueKeyCap, true);
        ['mousedown', 'click'].forEach(function (t) { document.addEventListener(t, _ueOutside, true); });
        document.addEventListener('scroll', _uePlace, true);
        if (G.addEventListener) G.addEventListener('resize', _uePlace);
        _entryBack(el);                  // "150" of "150 bar" is in the field by now: it must not stay there, or be saved, as 150 psig
        _ueShow();
        try { inp.focus(); if (text == null) inp.select(); else if (inp.setSelectionRange) inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) {}
        return true;
    }
    // A note at a field, without taking the focus: goes with the next click, key or page.
    function _ueNote(el, text) {
        var n = document.createElement('div'); n.className = 'wts-ue rp-skip'; n.setAttribute('role', 'alert'); n.setAttribute('data-rp-nosnap', ''); n.textContent = text; n.__wtsFor = el;
        _ueStyle(); _ueHost(el).appendChild(n);
        if (el.classList) el.classList.add('input-err');
        var r = el.getBoundingClientRect(), nh = n.getBoundingClientRect().height || 60; _ueAt(n, Math.max(8, Math.min(r.left, (G.innerWidth || 1280) - 308)), Math.max(8, Math.min(r.bottom + 4, (G.innerHeight || 800) - nh - 8)));
        var ev = ['mousedown', 'keydown', 'h2oil:pagechange'], off = function () { if (n.parentNode) n.parentNode.removeChild(n); if (el.classList) el.classList.remove('input-err'); ev.forEach(function (t) { document.removeEventListener(t, off, true); }); };
        ev.forEach(function (t) { document.addEventListener(t, off, true); });
    }

    // Number fields everywhere: what the field would drop opens the box; the wheel scrolls the page.
    function _selectedAll(el) { try { var s = String(G.getSelection ? G.getSelection() : ''); return s !== '' && s === _ueRaw(el); } catch (e) { return false; } }
    // A second point or comma in one number ("1.500,5" with 1,5 on): the browser drops it and leaves 1.5005. The text as typed goes to the box,
    // which reads it by the rule of the paste or refuses it. E.comma: the one mark in the field was typed as a comma (50-a11y.js puts a point).
    function _twoMarks(t, ch) {
        var raw = _ueRaw(t), sel = ''; try { sel = String(G.getSelection ? G.getSelection() : ''); } catch (e) { sel = ''; }
        if (!/[.,]/.test(raw) || /[.,]/.test(sel) || _selectedAll(t)) return null;
        return (_ueEdit(t).comma ? raw.replace('.', ',') : raw) + ch;
    }
    function _onNumComma(ev) {
        var b = _ueT && _isNumEl(ev.target) ? _ueT.get(ev.target) : null; if (b) b.byKey = false;       // that was the key before this one
        if (ev.key !== ',' || ev.ctrlKey || ev.metaKey || ev.altKey || !_isNumEl(ev.target) || !_entryDc()) return;
        var t = ev.target, s = t.disabled || t.readOnly ? null : _twoMarks(t, ',');
        if (s === null) { var E = _ueEdit(t); E.comma = true; E.byKey = true; return; }
        ev.preventDefault(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        openEntry(t, s);
    }
    function _onBeforeInput(ev) {
        var t = ev.target;
        if (!_isNumEl(t) || (_ue && _ue.ov.contains && _ue.ov.contains(t))) return;
        var E = _ueEdit(t);                                                                            // the edit starts here
        E.typed = true;
        if (/^delete/.test(ev.inputType || '')) { E.byKey = false; if (_selectedAll(t)) E.raw = ''; else if (ev.inputType === 'deleteContentBackward') E.raw = _ueRaw(t).slice(0, -1); return; }
        if (!/^insert/.test(ev.inputType || '') || ev.isComposing) return;
        var d = ev.data; if (d == null) try { d = ev.dataTransfer ? ev.dataTransfer.getData('text') : ''; } catch (e) { d = ''; }
        d = String(d == null ? '' : d);
        if (d === '.' || (d === ',' && _entryDc())) {
            var two = _twoMarks(t, d); if (two !== null) { ev.preventDefault(); openEntry(t, two); return; }
            if (!E.byKey) E.comma = d === ','; E.byKey = false;
        } else if (_selectedAll(t)) E.comma = false;                                                     // typed over the old text: its comma is gone
        var now = (_selectedAll(t) ? '' : _ueRaw(t)) + d;                                                // as typed: "-" or "9-" is '' for the browser
        if (d === '' || /^[\d.+\-eE]$/.test(d) || (d === ',' && _entryDc())) { E.raw = now; return; }     // typed digits, sign, point, 1.5e3 (a comma: 50-a11y.js)
        var paste = d.length > 1, s = d.trim();
        if (paste && /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return;                           // a plain number
        ev.preventDefault();
        openEntry(t, paste ? s : now.replace(/^\s+/, ''));
    }
    // Ctrl+Z after typing over 102.3 mm brings the text 102.3 back: it stands for the 4.026 in from before, not for 102.3 / 25.4.
    // Kept beyond Tab (the browser undoes there too); of no use after a change of units or of the gas basis, the texts are others then.
    function _memoDrop(t) { if (t.__wts_memo) t.__wtsMemoU = { m: t.__wts_memo, sys: _state.system, k: _gasK }; t.__wts_memo = null; }
    function _memoUndo(t) {
        var v = String(_nget(t)), u = t.__wtsMemoU;
        if (t.__wts_memo && t.__wts_memo.shown === v) return;
        t.__wts_memo = u && u.sys === _state.system && u.k === _gasK && u.m.shown === v ? u.m : null;
    }
    function _onNumChange(ev) {
        var t = ev.target;
        if (!_isNumEl(t)) return;
        var E = _ueT && _ueT.get(t);
        var own = ev.type === 'input' && !_ueQuiet && !(_ue && _ue.el === t);
        if (own && /^history/.test(ev.inputType || '')) _memoUndo(t);
        else if (own && E && E.typed) _memoDrop(t);   // typed: the number on screen is the value, also when it reads like the rounded one from before
        if (own && E && E.typed) {
            if (String(_nget(t)) !== '') E.raw = String(_nget(t)); else if (!(t.validity && t.validity.badInput)) E.raw = '';
        }
        // a browser that lets letters into a number field gives '' for the text: the last good value comes back, in words
        if (ev.type === 'change' && !_ueQuiet && t.validity && t.validity.badInput && !(_ue && _ue.el === t)) {
            _entryBack(t, true);
            if (_ueT) _ueT['delete'](t);
            _ueNote(t, 'That could not be read' + (String(_nget(t)) === '' ? ': the field is empty again.' : ': the value is still ' + _nget(t) + '.') + (_ueTouch() ? ' Type the number only.' : ' Type the number, a space and the unit.'));
            return;
        }
        if (ev.type === 'change' && _ueT && !(_ue && _ue.el === t)) _ueT['delete'](t);                     // committed: the next edit starts from here
        if (t.__wtsUeTip != null && t.__wtsUeTip !== String(_nget(t))) { if (/^entered as /.test(t.getAttribute('title') || '')) t.removeAttribute('title'); t.__wtsUeTip = null; }
    }
    // A wheel turn over a focused number field stepped its value (1500 → 1499) and the page stood still: the page scrolls instead.
    function _onNumWheel(ev) {
        if (ev.ctrlKey || !_isNumEl(ev.target)) return;
        ev.preventDefault();
        var m = ev.deltaMode === 1 ? 32 : ev.deltaMode === 2 ? (G.innerHeight || 800) * 0.9 : 1, dy = (ev.deltaY || 0) * m, dx = (ev.deltaX || 0) * m, p = ev.target.parentElement;
        for (; p; p = p.parentElement) {
            var cs = null; try { cs = G.getComputedStyle(p); } catch (e) {}
            var root = p === document.scrollingElement || p === document.documentElement;
            if (dy && p.scrollHeight > p.clientHeight + 1 && (root || /auto|scroll/.test(cs ? cs.overflowY : '')) && (dy > 0 ? p.scrollTop + p.clientHeight < p.scrollHeight - 1 : p.scrollTop > 0)) { p.scrollTop += dy; return; }
            if (!dy && dx && p.scrollWidth > p.clientWidth + 1 && (root || /auto|scroll/.test(cs ? cs.overflowX : ''))) { p.scrollLeft += dx; return; }
        }
    }
    function _installEntry() {
        if (!_hasDoc || typeof document.addEventListener !== 'function' || G.__wtsEntryWired) return;
        G.__wtsEntryWired = true;
        document.addEventListener('beforeinput', _onBeforeInput, true);
        document.addEventListener('click', function (ev) {      // the unit button
            var u = ev.target && ev.target.closest ? ev.target.closest('.wts-u') : null, i = u && u.previousElementSibling;
            if (i && _isNumEl(i)) { ev.preventDefault(); openEntry(i); }
        });
        document.addEventListener('keydown', _onNumComma, true);          // before 50-a11y.js, which turns the comma into a point
        document.addEventListener('input', _onNumChange, true);
        document.addEventListener('change', _onNumChange, true);
        document.addEventListener('focusout', function (ev) {
            var t = ev.target;
            if (_isNumEl(t)) { t.removeEventListener('wheel', _onNumWheel); if (_ueT && !(_ue && _ue.el === t)) _ueT['delete'](t); }
            // keyboard or script took the focus out of the box (Ctrl+K): as with a click elsewhere, but nothing can be held back
            if (_ue && !_ue.busy && _ue.ov.contains && _ue.ov.contains(t) && ev.relatedTarget && !_ue.ov.contains(ev.relatedTarget) && ev.relatedTarget !== _ue.el && !_ue.hold) { if (!_ue.last || _ue.last.error) _ueCancel(false); else _ueSet(false); }
        }, true);
        // listened to on the focused field only: a page-wide listener that may cancel the wheel slows every scroll
        document.addEventListener('focusin', function (ev) { if (_isNumEl(ev.target)) ev.target.addEventListener('wheel', _onNumWheel, { passive: false }); }, true);
        document.addEventListener('h2oil:pagechange', function () { if (_ue) { _ue.busy = true; _ueClose(false); } });
    }

    var WTS_baseConditions = {
        patm: { get: patmGet, set: patmSet, resolve: patmResolve, STORAGE_KEY: PATM_KEY, MIN: PATM_MIN, MAX: PATM_MAX },
        get: baseGet,
        set: baseSet,
        resolve: baseResolve,
        isSet: function () { return _baseKey() !== 'calc'; },
        volumeFactor: baseVolumeFactor,
        molarVolume: baseMolarVolume,
        text: baseText,
        note: baseNote,
        OPTIONS: BASE_OPTIONS,
        STORAGE_KEY: BASE_KEY,
        FIELDS: BASE_FIELDS,
        applyFields: function (route) { return _applyBaseFields(route || _currentRoute || _detectRoute(), true); },
        renderSelect: _renderBaseSelect
    };
    G.WTS_baseConditions = WTS_baseConditions;

    // (Fresh-node flipping now happens inside tagInput(), atomically
    // with tagging, so a node is never tagged-but-unflipped.)

    // ───────────────────────────────────────────────────────────────
    // DOM-READY BOOTSTRAP
    //
    // Fires once on script load (or on DOMContentLoaded if not yet
    // ready). Idempotent guards prevent double-mounting.
    // ───────────────────────────────────────────────────────────────
    var _mounted = false;
    function _bootstrap() {
        if (_mounted) return;
        _mounted = true;
        // 4.7: categories other modules add after this file loads (cat.gasStd, e.g. doseGasVol) join the stored metric gas basis
        try { _applyGasFactors(); } catch (e) {}
        _installCalculateWrapper();
        _installAutosaveCanonicaliser();
        _patchNavHide();
        // Initial mount + tag pass (tagInput flips fresh nodes to the
        // persisted system).
        _autoMount();
        _applyForCurrentPage();
        unitButtons();
        // parts of a page that are drawn later: the steps of PRiSM (their events go to window), another tab of a module
        try { if (G.addEventListener) ['prism:tab-open', 'prism:step-changed'].forEach(function (t) { G.addEventListener(t, function () { unitButtons(); }); }); document.addEventListener('wts:pane-changed', function () { unitButtons(); }); } catch (e) { /* no events */ }
    }

    _installEntry();   // typed units and the wheel on number fields: from the start, on every page
    if (_hasDoc) {
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            // Already ready — defer to next tick so any post-script
            // host code has a chance to finish wiring.
            if (typeof setTimeout === 'function') setTimeout(_bootstrap, 0);
            else _bootstrap();
        } else if (typeof document.addEventListener === 'function') {
            document.addEventListener('DOMContentLoaded', _bootstrap);
        }
    }

    // ───────────────────────────────────────────────────────────────
    // PUBLIC EXPORT
    // ───────────────────────────────────────────────────────────────
    var WTS_units = {
        get system() { return _state.system; },
        set system(v) { setSystem(v); },
        getSystem: getSystem,
        setSystem: setSystem,

        convert: convertByUnit,
        convertCategory: convertCategory,

        format: _format,
        label: _label,

        readInput: readInput,
        readInputs: readInputs,
        writeOutput: writeOutput,
        writeOutputs: writeOutputs,

        tagInput: tagInput,
        tagOutput: tagOutput,
        applyManifest: applyManifest,
        applyAllManifests: applyAllManifests,

        renderToggle: renderToggle,

        // Canonical context (see CANONICAL CONTEXT): run fn so that
        // tagged inputs read/write canonical imperial values.
        runCanonical: function (fn, self, args) { return runCanonical(fn, self, args); },
        inCanonicalContext: function () { return _ctxDepth > 0; },
        // 6.6, a field with a stored unit (tagInput's opts.stored): storedUnit(cat) → '°C', '' for every other quantity; shownSystem(cat) = the side of
        // convertCategory that stands on the screen ('imperial' = as stored, 'field', 'metric'); storedNow(el) = the stored number as text, for a report.
        storedUnit: function (cat) { var c = CATEGORIES[cat]; return c && c.field ? c.imperial.label : ''; },
        shownSystem: function (cat) { return _shown(cat); },
        storedNow: function (el) { var cat = el.getAttribute('data-wts-unit-cat'), t = String(_canonicalText(el, cat)), n = parseFloat(t); return t === '' || !isFinite(n) ? t : String(Number(n.toPrecision(7))) === String(n) ? t : String(_roundForDisplay(n, cat, 'field')); },
        // The text actually on screen for an input, in any context.
        displayValue: function (el) { return el ? String(_nget(el)) : ''; },
        // Restore a stored canonical value into a flipped tagged input (4.6.2).
        applyCanonical: applyCanonical,
        // Typed units ("150 bar" in a psig field): see TYPED UNITS.
        entryUnits: entryUnits,
        parseEntry: parseEntry,
        openEntry: openEntry,
        // 6.3, for the page kit (29-ui-kit.js); all four work on the text on the screen, in any context (`.value` inside a page event is the stored unit):
        //   entryNow(el) → {v, memo}     the shown text and the exact stored value behind it
        //   entryBack(el, both, before)  the value from before the edit, or `before`, exact; one 'input', with `both` also a 'change'
        //   entryNote(el, text)          the small note at the field: goes with the next click, key or page
        //   typeInto(el, text)           writes the shown text and forgets the exact stored value; no event
        entryNow: function (el) { return { v: String(_nget(el)), memo: el.__wts_memo || null }; },
        entryBack: _entryBack,
        entryNote: _ueNote,
        typeInto: function (el, text) { _nset(el, String(text)); el.__wts_memo = null; },
        readQuantity: readQuantity,
        ENTRY_FIELDS: ENTRY_FIELDS,
        unitButtons: unitButtons,
        // 4.7 metric gas basis (units-07): get() 'scf' | '15C', set(key),
        // k() = m³ at the scf base per Sm³, sm3PerScf(from?), text().
        gasBasis: { get: gasBasisGet, set: gasBasisSet, k: function (from) { return from ? _gasKFor(from) : _gasK; },
                    sm3PerScf: gasSm3PerScf, text: gasBasisText, STORAGE_KEY: GAS_BASIS_KEY, CATEGORIES: GAS_STD },

        CATEGORIES: CATEGORIES,
        MANIFEST: MANIFEST,
        baseConditions: WTS_baseConditions,
        // 5.0 Wave 0 (units-48-11): the ONE spelling table other modules read (import, Live Data) instead of their own.
        unitTable: unitTable,

        // Test-friendly internals (not in the public contract but
        // useful for the self-test below).
        _convertValue: _convertValue,
        _roundForDisplay: _roundForDisplay,
        _convertInputEl: _convertInputEl,
        _canonicalText: _canonicalText,
        _canonicaliseSaved: _canonicaliseSaved,
        _wrapEntryPoints: _wrapEntryPoints,
        _findLabelFor: _findLabelFor,
        _updateLabelText: _updateLabelText,
        _bootstrap: _bootstrap
    };

    G.WTS_units = WTS_units;

    // ════════════════════════════════════════════════════════════════
    // === SELF-TEST ===
    // ════════════════════════════════════════════════════════════════
    (function () {
        var checks = [];
        var EPS = 1e-3;
        function near(a, b, e) { return Math.abs(a - b) <= (e == null ? EPS : e); }
        function check(name, ok, info) { checks.push({ name: name, ok: !!ok, info: info }); }

        // Pure conversion sanity.
        check('100 psi -> 689.476 kPa',
            near(convertCategory(100, 'pressure', 'imperial', 'metric'), 689.476, 0.01));
        check('50 psig -> 344.74 kPa(g)',
            near(convertCategory(50, 'pressureG', 'imperial', 'metric'), 344.738, 0.01));
        check('212 F -> 100 C',
            near(convertCategory(212, 'temperature', 'imperial', 'metric'), 100, 0.01));
        check('0 F -> -17.778 C',
            near(convertCategory(0, 'temperature', 'imperial', 'metric'), -17.778, 0.01));
        check('100 C -> 212 F (round-trip)',
            near(convertCategory(100, 'temperature', 'metric', 'imperial'), 212, 0.01));
        check('R -> K (519.67 R -> 288.706 K)',
            near(convertCategory(519.67, 'tempAbsolute', 'imperial', 'metric'), 288.706, 0.01));
        check('1 ft -> 0.3048 m',
            near(convertCategory(1, 'length', 'imperial', 'metric'), 0.3048, 1e-6));
        check('1 in -> 25.4 mm',
            near(convertCategory(1, 'lengthSmall', 'imperial', 'metric'), 25.4, 1e-6));
        check('100 ft2 -> 9.2903 m2',
            near(convertCategory(100, 'area', 'imperial', 'metric'), 9.2903, 1e-3));
        check('1 bbl -> 0.158987 m3',
            near(convertCategory(1, 'volume', 'imperial', 'metric'), 0.158987, 1e-6));
        check('1 gal -> 3.78541 L',
            near(convertCategory(1, 'volumeSmall', 'imperial', 'metric'), 3.78541, 1e-5));
        check('10 MMSCFD -> 283.168 Mm3/d',
            near(convertCategory(10, 'gasRate', 'imperial', 'metric'), 283.168, 1e-2));
        check('1000 BPD -> 158.987 m3/d',
            near(convertCategory(1000, 'liquidRate', 'imperial', 'metric'), 158.987, 1e-2));
        check('1 lb -> 0.453592 kg',
            near(convertCategory(1, 'mass', 'imperial', 'metric'), 0.453592, 1e-6));
        check('62.4 lb/ft3 -> 999.555 kg/m3',
            near(convertCategory(62.4, 'density', 'imperial', 'metric'), 999.5544, 1e-2));
        check('5 cP -> 5 mPa.s (1:1)',
            near(convertCategory(5, 'viscosity', 'imperial', 'metric'), 5, 1e-9));
        check('100 ft/s -> 30.48 m/s',
            near(convertCategory(100, 'velocity', 'imperial', 'metric'), 30.48, 1e-3));
        check('1 md -> 1 mD',
            near(convertCategory(1, 'permeability', 'imperial', 'metric'), 1, 1e-9));
        check('100 md.ft -> 30.48 mD.m',
            near(convertCategory(100, 'permThickness', 'imperial', 'metric'), 30.48, 1e-3));
        check('1e-5 1/psi -> 1.4504e-6 1/kPa',
            near(convertCategory(1e-5, 'compressibility', 'imperial', 'metric'), 1e-5/6.89476, 1e-9));
        check('100 hp -> 74.57 kW',
            near(convertCategory(100, 'power', 'imperial', 'metric'), 74.57, 1e-3));
        check('1000 Btu -> 1055.06 kJ',
            near(convertCategory(1000, 'energy', 'imperial', 'metric'), 1055.06, 1e-2));
        check('100 lbf -> 444.822 N',
            near(convertCategory(100, 'force', 'imperial', 'metric'), 444.822, 1e-3));
        check('100 lbf.ft -> 135.582 N.m',
            near(convertCategory(100, 'torque', 'imperial', 'metric'), 135.582, 1e-3));
        check('1.58 BTU/hr/ft2 -> 0.00498 kW/m2',
            near(convertCategory(1.58, 'radiation', 'imperial', 'metric'), 1.58 * 0.003154, 1e-6));
        check('100 BTU/hr/F -> 52.75 W/K',
            near(convertCategory(100, 'heatTransfer', 'imperial', 'metric'), 52.75, 1e-2));

        check('10 ft3 -> 0.283168 m3 (volumeFt3)',
            near(convertCategory(10, 'volumeFt3', 'imperial', 'metric'), 0.28316847, 1e-7));
        check('9 F difference -> 5 C difference (tempDelta)',
            near(convertCategory(9, 'tempDelta', 'imperial', 'metric'), 5, 1e-9));
        check('20 mph -> 8.9408 m/s', near(convertCategory(20, 'windSpeed', 'imperial', 'metric'), 8.9408, 1e-6));
        check('10 mpy -> 0.254 mm/y', near(convertCategory(10, 'erosionRate', 'imperial', 'metric'), 0.254, 1e-9));
        check('1 lb/MMscf -> 16.0185 kg/1e6 Sm3', near(convertCategory(1, 'sandLoading', 'imperial', 'metric'), 16.0185, 1e-4));
        // Base conditions: 1 scf at 60 F / 14.73 psia = 1.002314 scf at 60 F / 14.696 psia.
        check('base volumeFactor 14.73 -> 14.696 psia',
            near(baseVolumeFactor({ Tb_F: 60, Pb_psia: 14.73 }, { Tb_F: 60, Pb_psia: 14.696 }), 14.73 / 14.696, 1e-12));
        check('base volumeFactor 60 F -> 15 C (59 F) at the same pressure',
            near(baseVolumeFactor({ Tb_F: 60, Pb_psia: 14.696 }, { Tb_F: 59, Pb_psia: 14.696 }), 518.67 / 519.67, 1e-12));
        check('molar volume at 60 F / 14.696 psia = 379.48 scf/lbmol',
            near(baseMolarVolume({ Tb_F: 60, Pb_psia: 14.696 }), 379.48, 0.01));
        check('resolve() without a setting keeps the calculator default',
            (function () { var b = baseResolve(60, 14.73); return b.Pb_psia === 14.73 && near(b.Tb_R, 519.67, 1e-9) && !b.fromSetting; })() || _baseKey() !== 'calc');
        check('101.325 kPa = 14.6959 psia', near(ATM_PSIA, 14.69595, 1e-5));

        // Round-trip / identity.
        check('round-trip pressure',
            near(convertCategory(convertCategory(123.456, 'pressure', 'imperial', 'metric'),
                                  'pressure', 'metric', 'imperial'), 123.456, 1e-6));
        check('round-trip temperature',
            near(convertCategory(convertCategory(180, 'temperature', 'imperial', 'metric'),
                                  'temperature', 'metric', 'imperial'), 180, 1e-6));
        check('round-trip gasRate',
            near(convertCategory(convertCategory(10, 'gasRate', 'imperial', 'metric'),
                                  'gasRate', 'metric', 'imperial'), 10, 1e-6));
        check('round-trip volumeSmall',
            near(convertCategory(convertCategory(2.5, 'volumeSmall', 'imperial', 'metric'),
                                  'volumeSmall', 'metric', 'imperial'), 2.5, 1e-6));
        // Tank dimensions: metric is cm for every field.
        check('1 in -> 2.54 cm (lengthCm)',
            near(convertCategory(1, 'lengthCm', 'imperial', 'metric'), 2.54, 1e-9));
        check('10 ft -> 304.8 cm (lengthFtCm)',
            near(convertCategory(10, 'lengthFtCm', 'imperial', 'metric'), 304.8, 1e-9));
        check('300 cm -> 118.1102 in (lengthCm)',
            near(convertCategory(300, 'lengthCm', 'metric', 'imperial'), 300 / 2.54, 1e-9));
        check('4 short tons -> 3.6287 t (massTon)',
            near(convertCategory(4, 'massTon', 'imperial', 'metric'), 3.62873896, 1e-6));
        check('42 in displays as 106.68 cm (dp 2)',
            _roundForDisplay(convertCategory(42, 'lengthCm', 'imperial', 'metric'), 'lengthCm', 'metric') === 106.68);
        (function () {
            // Exact round-trip on a node-like object: 47.3 in -> cm -> in.
            var fake = { value: '47.3' };
            _convertInputEl(fake, 'lengthCm', 'imperial', 'metric');
            var shownCm = String(fake.value);
            _convertInputEl(fake, 'lengthCm', 'metric', 'imperial');
            var back = String(fake.value);
            _convertInputEl(fake, 'lengthCm', 'imperial', 'metric');
            check('lengthCm flip round-trip 47.3 in -> ' + shownCm + ' cm -> 47.3 in',
                shownCm === '120.14' && back === '47.3' && String(fake.value) === '120.14',
                shownCm + ' / ' + back + ' / ' + fake.value);
            var edited = { value: '1440' };
            _convertInputEl(edited, 'pressure', 'imperial', 'metric');
            edited.value = '10000';   // user edits while metric -> must re-convert
            _convertInputEl(edited, 'pressure', 'metric', 'imperial');
            check('machine-precision text tidied, human text untouched',
                _tidyText('1450.37680789') === '1450.377' && _tidyText('0.00015') === '0.00015' &&
                _tidyText('47.3') === '47.3' && _tidyText('118.11023622') === '118.1102' && _tidyText('21755.6521184') === '21755.65' && _tidyText('123456.789') === '123456.789');
            check('edited field re-converts (no stale memo)',
                near(parseFloat(edited.value), 10000 / 6.89476, 0.05), edited.value);
        })();
        // Canonical context + canonical reads.
        (function () {
            var d0 = _ctxDepth, seen = [];
            runCanonical(function () {
                seen.push(_ctxDepth);
                runCanonical(function () { seen.push(_ctxDepth); });
                seen.push(_ctxDepth);
            });
            var threw = false;
            try { runCanonical(function () { throw new Error('x'); }); } catch (e) { threw = true; }
            check('runCanonical nests and always unwinds (re-entrancy guard)',
                seen.join(',') === (d0 + 1) + ',' + (d0 + 2) + ',' + (d0 + 1) && _ctxDepth === d0 && threw,
                seen.join(',') + ' depth=' + _ctxDepth);
            var saved = _state.system;
            _state.system = 'metric';
            try {
                var typed = { value: '20684.3' };
                var viaMemo = { value: '20684.3', __wts_memo: { cat: 'pressureG', sys: 'imperial', orig: '3000', shown: '20684.3' } };
                var cmTyped = { value: '300' };
                check('metric display 20684.3 kPa(g) reads canonical ~3000 psig',
                    near(parseFloat(_canonicalText(typed, 'pressureG')), 3000, 0.01), _canonicalText(typed, 'pressureG'));
                check('untouched default reads memo-exact canonical "3000"',
                    _canonicalText(viaMemo, 'pressureG') === '3000');
                check('300 cm reads 118.11023622 in (12 sig. digits)',
                    _canonicalText(cmTyped, 'lengthCm') === '118.11023622', _canonicalText(cmTyped, 'lengthCm'));
            } finally { _state.system = saved; }
        })();
        check('imperial -> imperial is identity',
            convertCategory(42, 'pressure', 'imperial', 'imperial') === 42);
        check('metric -> metric is identity',
            convertCategory(42, 'pressure', 'metric', 'metric') === 42);
        check('unknown category falls through',
            convertCategory(7, 'definitely_not_a_category', 'imperial', 'metric') === 7);
        check('NaN input -> NaN out',
            isNaN(convertCategory(NaN, 'pressure', 'imperial', 'metric')));

        // Format / label.
        var f = _format(100, 'pressure');
        check('format(100 psi) (imperial system)',
            f.unit === 'psi' && f.value === 100 && f.label === 'psi');
        check('label(temperature) returns °F in imperial',
            _label('temperature') === '°F');

        // CATEGORIES coverage.
        var requiredCats = [
            'pressure','pressureG','temperature','tempAbsolute','length','lengthSmall',
            'area','volume','volumeSmall','gasVolume','gasRate','liquidRate','liquidRateSmall',
            'mass','massRate','density','viscosity','velocity','permeability','permThickness',
            'compressibility','power','energy','voltage','current','frequency','force','torque',
            'concentration','percent','sg','api','dimensionless','count','noise','radiation',
            'heatTransfer','lengthCm','lengthFtCm','massTon'
        ];
        var missingCats = [];
        for (var c = 0; c < requiredCats.length; c++) {
            if (!CATEGORIES[requiredCats[c]]) missingCats.push(requiredCats[c]);
        }
        check('all required categories defined (' + requiredCats.length + ')',
            missingCats.length === 0,
            missingCats.length ? 'missing: ' + missingCats.join(', ') : null);

        // MANIFEST sanity.
        var routeKeys = Object.keys(MANIFEST);
        check('manifest has >= 10 routes', routeKeys.length >= 10,
            'routes=' + routeKeys.length);
        var totalInputIds = 0;
        var unknownCats = [];
        for (var rk = 0; rk < routeKeys.length; rk++) {
            var entry = MANIFEST[routeKeys[rk]];
            if (entry.inputs) {
                var ids = Object.keys(entry.inputs);
                totalInputIds += ids.length;
                for (var ii = 0; ii < ids.length; ii++) {
                    var ec = entry.inputs[ids[ii]];
                    if (!CATEGORIES[ec]) unknownCats.push(routeKeys[rk] + '.' + ids[ii] + '=' + ec);
                }
            }
        }
        check('manifest has >= 100 input IDs', totalInputIds >= 100,
            'count=' + totalInputIds);
        check('every manifest category exists in CATEGORIES',
            unknownCats.length === 0,
            unknownCats.length ? unknownCats.slice(0, 5).join('; ') : null);

        // Idempotent setSystem.
        var initialSystem = _state.system;
        try {
            setSystem(initialSystem); // no-op
            setSystem(initialSystem); // no-op
            check('setSystem(same) is idempotent', _state.system === initialSystem);
        } catch (e) {
            check('setSystem(same) is idempotent', false, e && e.message);
        }

        // tagInput returns false for missing element (defensive).
        var taggedMissing = tagInput('this_element_does_not_exist_xyz_12345', 'pressure');
        check('tagInput returns false for missing element', taggedMissing === false);

        // applyManifest returns 0 for unknown route.
        check('applyManifest returns 0 for unknown route',
            applyManifest('definitely_not_a_route') === 0);

        // Public API surface.
        check('window.WTS_units present', G && typeof G.WTS_units === 'object');
        check('WTS_units.setSystem is fn', typeof WTS_units.setSystem === 'function');
        check('WTS_units.convert is fn', typeof WTS_units.convert === 'function');
        check('WTS_units.convertCategory is fn', typeof WTS_units.convertCategory === 'function');
        check('WTS_units.format is fn', typeof WTS_units.format === 'function');
        check('WTS_units.label is fn', typeof WTS_units.label === 'function');
        check('WTS_units.readInput is fn', typeof WTS_units.readInput === 'function');
        check('WTS_units.writeOutput is fn', typeof WTS_units.writeOutput === 'function');
        check('WTS_units.tagInput is fn', typeof WTS_units.tagInput === 'function');
        check('WTS_units.applyManifest is fn', typeof WTS_units.applyManifest === 'function');
        check('WTS_units.applyAllManifests is fn', typeof WTS_units.applyAllManifests === 'function');
        check('WTS_units.renderToggle is fn', typeof WTS_units.renderToggle === 'function');
        check('WTS_units.CATEGORIES is obj', typeof WTS_units.CATEGORIES === 'object');
        check('WTS_units.MANIFEST is obj', typeof WTS_units.MANIFEST === 'object');

        var fails = checks.filter(function (c) { return !c.ok; });
        if (fails.length) {
            _err('WTS_units self-test FAILED:', fails.map(function (f) {
                return f.name + (f.info ? ' [' + f.info + ']' : '');
            }));
        } else {
            _log('✓ WTS_units self-test passed (' + checks.length + ' checks).');
        }
    })();

})();
