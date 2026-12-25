// Writes the block UI63:START … END at the end of the main style sheet of the page, out of shell-ref.js and kit-ref.js (6.3, Wave 0).
//   node docs/ui63/css-block.js            as it stands after the first half of W0a: without the rules that touch today's header
//   node docs/ui63/css-block.js --header   with the header, the left menu, the dashboard and the place of the help panel (W0a item 7, W0b)
// After the first change by hand in the block do not run it again: the page is the source then.
// Since the second half of W0a the block is changed by hand in the page: the script stops unless --force is given.
if(!process.argv.includes('--force')){console.error('The block UI63 of well-testing-app.html has been changed by hand since: edit it there. (--force writes it anew and loses those changes.)');process.exit(1);}
const fs=require('fs'),R=__dirname+'/../../',HEAD=process.argv.includes('--header');
const sh=fs.readFileSync(R+'docs/ui63/shell-ref.js','utf8'),kt=fs.readFileSync(R+'docs/ui63/kit-ref.js','utf8');
const grab=(s,n)=>{const m=s.match(new RegExp('var '+n+' = `\\n([\\s\\S]*?)`;'));return m[1].replace(/\\\\/g,'\\').trimEnd();};
let shell=grab(sh,'CSS'),kit=grab(kt,'CSS'),print=grab(sh,'PRINT');
const P=shell.split(/\n(?=\/\* ── \d\. )/);   // 1 header, 2 left menu, 3 compact, 4 dashboard, 5 help
const part=n=>P.find(x=>x.startsWith('/* ── '+n+'.'));
const L1=part(1).split('\n');
// rules of part 1 that touch what is on the page today: they come with the markup of the header
const live=/^(\.page-header|\.page-actions|\.v5-hdr-btn|\.export-btns|\.hub-tabs|\.main\[data-w=xl\] \.page-header|\.main\[data-w=l\] \.page-header|\.main\{--wts-head|\.main\[data-w=m\] \.page-header|\.main \.page-header|\.main\[data-w=s\] \.page-header|\.main\[data-w=s\] \.hub-tabs|\/\* the text of these two)/;
const now=L1.slice(1).filter(l=>HEAD||!live.test(l));
const dashAndMore=HEAD;
const X=`/* 6.3: the shared page kit (docs/UI-PLAN.md section 3; behaviour in prism-build/29-ui-kit.js). Order: shell, kit, print. No size on an id, no !important but for a closed
   pane and the print, so the rules of the iPhone app win. Hover looks stand behind (hover:hover), touch sizes behind (pointer:coarse). */`;
const take=`/* ── take values of another page: a box in the middle of the window ── */
.wts-take-ov{position:fixed;inset:0;z-index:10040;overflow:auto;background:rgba(1,4,9,.6);padding:max(16px,calc(8px + var(--wts-it,0px))) 16px max(16px,calc(8px + var(--wts-ib,0px)))}
.wts-take{width:520px;max-width:100%;margin:max(0px,8vh) auto 0;box-sizing:border-box;padding:14px 16px;background:var(--bg2);border:1px solid var(--border);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.5);font-size:13px;color:var(--text)}
.wts-take-h{margin:0 0 8px;font-size:14px;font-weight:700;color:var(--accent)}.wts-take-l{max-height:56vh;overflow:auto;border-top:1px solid var(--border);border-bottom:1px solid var(--border)}
.wts-take-r{display:grid;grid-template-columns:20px minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:center;min-height:32px;cursor:pointer}.wts-take-r>s{color:var(--text2);text-decoration:none;text-align:right}.wts-take-r>b{font-weight:600;text-align:right}.wts-take-r>input{margin:0}
.wts-take-r.is-off{cursor:default;color:var(--text2)}.wts-take-r.is-off>b{font-weight:400}.wts-take-f{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
@media (pointer:coarse){.wts-take-r{min-height:40px}}`;
const short=`.page-header h2.is-short{font-size:0}.page-header h2.is-short::before{content:attr(data-short);font-size:18px}.main[data-w=l] .page-header h2.is-short::before{font-size:17px}.main[data-w=s] .page-header h2.is-short::before{font-size:16px}`;
const help=HEAD?part(5):'';
const css=[X,HEAD?part(1).split('\n')[0]:'/* ── 1. menus, buttons, reminder line; the rules of the header itself come with its markup ── */',now.join('\n'),HEAD?short:'',HEAD?part(2):'',part(3),dashAndMore?part(4):'',help,kit.trimStart(),take,print.trimStart()].filter(Boolean).join('\n');
if(/[`$]\{/.test(css))throw new Error('template');
let h=fs.readFileSync(R+'well-testing-app.html','utf8');h=h.replace(/\/\* UI63:START \*\/[\s\S]*?\/\* UI63:END \*\/\n/,'');
const i=h.indexOf('    </style>');if(i<0)throw new Error('style');h=h.slice(0,i)+'/* UI63:START */\n'+css+'\n/* UI63:END */\n'+h.slice(i);
fs.writeFileSync(R+'well-testing-app.html',h);console.log('css',css.length,'lines held back',L1.slice(1).filter(l=>live.test(l)).length);
