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
        var sys = _state.system;
        var displayValue = (sys === 'imperial')
            ? canonicalValue
            : convertCategory(canonicalValue, category, 'imperial', 'metric');
        return {
            value: displayValue,
            unit:  cat[sys].unit,
            label: cat[sys].label
        };
    }

    function _label(category) {
        var cat = CATEGORIES[category];
        if (!cat) return '';
        return cat[_state.system].label;
    }

    // Rounding applied when an input is flipped between systems. A
    // category side may pin its decimals via 'dp'; otherwise the
    // legacy rule (1 dp at >= 100, else 4 dp) applies.
    function _roundForDisplay(value, category, system) {
        var cat = CATEGORIES[category];
        var cfg = cat && cat[system];
        if (cfg && typeof cfg.dp === 'number') return Number(value.toFixed(cfg.dp));
        return (Math.abs(value) >= 100) ? Number(value.toFixed(1)) : Number(value.toFixed(4));
    }

    // Convert one input element's displayed value fromSys -> toSys.
    // Exact round-trip: the pre-conversion text is remembered on the
    // node, and if the field is still showing exactly what we wrote
    // when it is flipped back, the original text is restored instead
    // of re-converting a rounded number (so imperial -> metric ->
    // imperial always returns the user's original numbers).
    // Machine-precision text (a stored canonical such as 1450.37680789,
    // produced by a metric -> imperial conversion) is shown to 7
    // significant digits. Human-typed numbers never reach 8 decimals,
    // so they — and small legitimate values like 0.00015 — are untouched.
    function _tidyText(s) {
        s = String(s);
        return /^-?\d+\.\d{8,}$/.test(s) ? String(Number(parseFloat(s).toPrecision(7))) : s;
    }

    // NB: __wts_memo = { cat, sys, orig, shown } is also read by the
    // host's universal page autosave (__ctrlValue) — keep its meaning.
    function _convertInputEl(el, cat, fromSys, toSys) {
        if (!el || fromSys === toSys) return;
        var cur = String(_nget(el));
        var memo = el.__wts_memo;
        if (memo && memo.cat === cat && memo.sys === toSys && memo.shown === cur) {
            try { _nset(el, _tidyText(memo.orig)); } catch (e) { return; }
            el.__wts_memo = { cat: cat, sys: fromSys, orig: cur, shown: String(_nget(el)) };
            return;
        }
        var raw = parseFloat(cur);
        if (!isFinite(raw)) return;
        var converted = convertCategory(raw, cat, fromSys, toSys);
        if (typeof converted !== 'number' || !isFinite(converted)) return;
        try { _nset(el, _roundForDisplay(converted, cat, toSys)); } catch (e) { return; }
        el.__wts_memo = { cat: cat, sys: fromSys, orig: cur, shown: String(_nget(el)) };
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
    // reaches the calc bit-for-bit identical to imperial mode).
    function _canonicalText(el, cat) {
        var shown = String(_nget(el));
        if (_state.system === 'imperial') return shown;
        var memo = el.__wts_memo;
        if (memo && memo.cat === cat && memo.sys === 'imperial' && memo.shown === shown) return String(memo.orig);
        var n = parseFloat(shown);
        if (shown === '' || !isFinite(n)) return shown;
        var c = convertCategory(n, cat, 'metric', 'imperial');
        return (typeof c === 'number' && isFinite(c)) ? String(Number(c.toPrecision(12))) : shown;
    }
    // 4.6.2 (units-01 / process-01): show a STORED canonical (imperial) value
    // in a tagged input that already displays the active system (the host's
    // page-autosave / project restore, after tagInput ran). The text goes
    // through the category's display rounding (pressureBase keeps 101.325 kPa)
    // and the memo keeps the stored text, so the canonical read returns it
    // exactly while the field is untouched. Works in and outside a canonical
    // context (native setter). Returns
    //   null  — not applicable (imperial, untagged, not yet flipped, or not a
    //           number): the caller writes the text itself;
    //   true  — the display text or the canonical value changed;
    //   false — nothing changed.
    function applyCanonical(el, v) {
        if (!el || !('value' in el)) return null;
        var cat = (el.dataset && el.dataset.wtsUnitCat) || (el.getAttribute && el.getAttribute('data-wts-unit-cat'));
        if (!cat || !CATEGORIES[cat] || !el.__wts_flipped || _state.system === 'imperial') return null;
        var s = (v == null) ? '' : String(v), n = parseFloat(s);
        if (s === '' || !isFinite(n)) return null;
        var d = convertCategory(n, cat, 'imperial', _state.system);
        if (typeof d !== 'number' || !isFinite(d)) return null;
        var shownNew = String(_roundForDisplay(d, cat, _state.system));
        var before = String(_nget(el));
        // Canonical value the field stands for right now (memo-exact or re-derived).
        var curCanon = parseFloat(_canonicalText(el, cat));
        if (before !== shownNew) _nset(el, shownNew);
        el.__wts_memo = { cat: cat, sys: 'imperial', orig: s, shown: String(_nget(el)) };
        return before !== String(_nget(el)) || curCanon !== n;
    }
    function _accGet() {
        var cat = this.getAttribute && this.getAttribute('data-wts-unit-cat');
        if (!cat || _ctxDepth === 0) return _inDesc.get.call(this);
        return _canonicalText(this, cat);
    }
    function _accSet(v) {
        var cat = this.getAttribute && this.getAttribute('data-wts-unit-cat');
        if (!cat || _ctxDepth === 0 || _state.system === 'imperial') { _inDesc.set.call(this, v); return; }
        // Inside a canonical context an assignment is canonical imperial.
        var s = (v == null) ? '' : String(v), n = parseFloat(s);
        if (s === '' || !isFinite(n)) { _inDesc.set.call(this, v); return; }
        var d = convertCategory(n, cat, 'imperial', 'metric');
        if (typeof d !== 'number' || !isFinite(d)) { _inDesc.set.call(this, v); return; }
        _inDesc.set.call(this, _roundForDisplay(d, cat, 'metric'));
        this.__wts_memo = { cat: cat, sys: 'imperial', orig: s, shown: String(_inDesc.get.call(this)) };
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
        ['imperial', 'metric'].forEach(function (s) {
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
        if (current.indexOf('(' + lbl + ')') !== -1) return;
        var next, g = _unitParenGroup(current, category);
        if (g) {
            next = current.slice(0, g.at) + '(' + lbl + ')' + current.slice(g.at + g.len);
        } else {
            // Append with a single leading space.
            next = current.replace(/\s+$/, '') + ' (' + lbl + ')';
        }
        try {
            labelEl.textContent = next;
        } catch (e) {}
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
    function tagInput(elementId, category) {
        var el = _byId(elementId);
        if (!el) return false;
        try {
            if (el.dataset) el.dataset.wtsUnitCat = category;
            else if (el.setAttribute) el.setAttribute('data-wts-unit-cat', category);
        } catch (e) {}
        // Update the visible label to match current system.
        var labelEl = _findLabelFor(el);
        if (labelEl) _updateLabelText(labelEl, category);
        // A freshly rendered node holds a canonical (imperial) value —
        // HTML default, loadInputs() or the page-autosave restore — so
        // show it in the active system, once. (__wts_flipped = "this
        // node's text is in the display system"; the host autosave
        // reads it.)
        if (!el.__wts_flipped) {
            el.__wts_flipped = true;
            if (_state.system !== 'imperial' && 'value' in el) _convertInputEl(el, category, 'imperial', _state.system);
            else if (_isInputEl(el)) {
                var t0 = String(_nget(el)), t1 = _tidyText(t0);
                if (t1 !== t0) _nset(el, t1);
            }
        }
        _installAccessor(el);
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
            _convertInputEl(el, cat, fromSys, toSys);
            el.__wts_flipped = true;
            if (relabel) {
                var lab = _findLabelFor(el);
                if (lab) _updateLabelText(lab, cat);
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
        if (imp && imp.style) {
            imp.style.background = (active === 'imperial') ? 'var(--accent, #f0883e)' : 'transparent';
            imp.style.color      = (active === 'imperial') ? '#0d1117' : 'var(--text2, #8b949e)';
            imp.style.fontWeight = (active === 'imperial') ? '700' : '500';
        }
        // P10: a two-button toggle — the pressed state is announced, not just coloured.
        if (imp && imp.setAttribute) imp.setAttribute('aria-pressed', active === 'imperial' ? 'true' : 'false');
        if (met && met.setAttribute) met.setAttribute('aria-pressed', active === 'metric' ? 'true' : 'false');
        if (met && met.style) {
            met.style.background = (active === 'metric') ? 'var(--accent, #f0883e)' : 'transparent';
            met.style.color      = (active === 'metric') ? '#0d1117' : 'var(--text2, #8b949e)';
            met.style.fontWeight = (active === 'metric') ? '700' : '500';
        }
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
        wrap.style.cssText = 'display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11px;color:var(--text2,#8b949e);margin-left:12px;';
        wrap.innerHTML =
            '<span aria-hidden="true">Units:</span>' +
            '<button type="button" id="wts_units_imperial" class="btn btn-secondary" ' +
                'style="padding:3px 8px;font-size:11px;border-radius:4px;border:1px solid var(--border,#30363d);cursor:pointer;background:transparent;color:var(--text2,#8b949e);">Imperial</button>' +
            '<button type="button" id="wts_units_metric" class="btn btn-secondary" ' +
                'style="padding:3px 8px;font-size:11px;border-radius:4px;border:1px solid var(--border,#30363d);cursor:pointer;background:transparent;color:var(--text2,#8b949e);">Metric</button>';
        try { container.appendChild(wrap); } catch (e) { return null; }
        _wireToggleButtons();
        _refreshToggleVisuals();
        _renderBaseSelect(wrap);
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
                _applyForCurrentPage();
                _applyBaseFields(_currentRoute, true);
                if (typeof setTimeout === 'function') {
                    setTimeout(function () {
                        _installCalculateWrapper();
                        _applyForCurrentPage();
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
            (b && b.fromSetting ? ' (app setting)' : ' (this calculator\'s default; change it with the "Std" selector in the header)') + '.' +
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
        choke: ['calcChoke', 'c_res'],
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
    // Header selector (lives inside the unit toggle; compact for 375 px).
    function _renderBaseSelect(container) {
        if (!_hasDoc || !container || typeof container.appendChild !== 'function') return null;
        var sel = _byId('wts_base_select');
        if (!sel) {
            sel = document.createElement('select');
            sel.id = 'wts_base_select';
            sel.setAttribute('title', 'Standard (base) conditions for gas volumes (scf / Sm³)');
            sel.setAttribute('aria-label', 'Standard conditions for gas volumes');
            sel.style.cssText = 'font-size:11px;padding:2px 4px;max-width:124px;border-radius:4px;' +
                'border:1px solid var(--border,#30363d);background:var(--bg2,#161b22);color:var(--text2,#8b949e);cursor:pointer;';
            var h = '';
            for (var i = 0; i < BASE_OPTIONS.length; i++) {
                h += '<option value="' + BASE_OPTIONS[i].key + '">' + BASE_OPTIONS[i].short + '</option>';
            }
            sel.innerHTML = h;
            try { container.appendChild(sel); } catch (e) { return null; }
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
                try { _nset(e2, _roundForDisplay(d, cat2, 'metric')); } catch (e) { continue; }
                e2.__wts_memo = { cat: cat2, sys: 'imperial', orig: cs, shown: String(_nget(e2)) };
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
            sel.style.cssText = 'font-size:11px;padding:2px 4px;max-width:124px;border-radius:4px;' +
                'border:1px solid var(--border,#30363d);background:var(--bg2,#161b22);color:var(--text2,#8b949e);cursor:pointer;';
            sel.innerHTML = '<option value="scf">Sm³ = scf base</option><option value="15C">Sm³ at 15 °C</option>';
            try { container.appendChild(sel); } catch (e) { return null; }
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
    }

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
        // The text actually on screen for an input, in any context.
        displayValue: function (el) { return el ? String(_nget(el)) : ''; },
        // Restore a stored canonical value into a flipped tagged input (4.6.2).
        applyCanonical: applyCanonical,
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
                _tidyText('47.3') === '47.3' && _tidyText('118.11023622') === '118.1102');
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
