// 5.0 lane L2 — own sample inputs for the import-adapter identity tests (import-adapters.test.js). Plain data; the expected
// outputs are SHA-256 digests of the 4.8.1 parsers' output on these texts, captured on v5/w0 before any adapter edit.
'use strict';
const PRISM = {
  P1: 'Time (h),Pressure (psia),Rate (STB/d)\n0,3000,0\n0.5,2950,500\n1,2930,500\n2,2915,500\n4,2905,500\n',
  P2: 'Elapsed (hr);BHP (bar);Q (m3/d)\n0,01;206,8;0\n0,5;205,1;80\n1,25;204,0;80\n2,5;203,6;80\n',
  P3: 'Date,Time,BHP psig,Gas (Mscf/d)\n03/04/2026,06:00,2500,1200\n03/04/2026,07:00,2400,1300\n13/04/2026,08:00,2350,1310\n',
  P4: '0  1000  500\n1  990  500\n2  985  500\n3  982  500\n',
  P5: '# gauge export\n"t (min)","p (kPa)","T (degC)"\n0,"20000",80.5\n10,"19950",80.6\n20,"19940",80.6\n'
};
const BUILDUP = {
  B1: 'Time (h),Pressure (psia),Temperature (degF)\n0,3000,180\n0.5,3100,180.1\n1,3150,180.1\n2,3180,180.2\n4,3195,180.2\n',
  B2: 'time_utc,BHP [kPa]\n2026-04-03T02:00:00Z,20000\n2026-04-03T03:00:00Z,20500\n2026-04-03T04:00:00Z,20700\n',
  B3: 'Date;Pressure (bar);Rate (STB/d)\n03/04/2026 06:00;206,8;1200\n03/04/2026 07:00;207,9;0\n03/04/2026 08:00;208,4;0\n',
  B4: '2026-04-03 06:00:00 3000.5\n2026-04-03 06:10:00 3010.25\n2026-04-03 06:20:00 3015\n'
};
const HISTORIAN = {
  H1: 'time_utc,tag,value,unit,quality\r\n2026-09-29T08:00:00Z,PT-1,1500.5,psig,good\r\n2026-09-29T08:00:10Z,PT-1,1501,psig,good\r\n2026-09-29T08:00:10Z,TT-1,180.2,degF,stale\r\n',
  H2: 'time_utc,W1 [kPa],W2 [bbl/d]\r\n2026-09-29T08:00:00Z,1.5,\r\n2026-09-29T08:00:01Z,2,7\r\n'
};
module.exports = { PRISM, BUILDUP, HISTORIAN };
