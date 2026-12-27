// The look of the admin: one small stylesheet inside each page, and the Tcustom logo (src/brand.js).
import { logo } from '../brand.js';
import { day, esc, money, when } from './util.js';

const CSS = `
@font-face{font-family:Fraunces;src:url('/assets/fonts/fraunces.woff2') format('woff2');font-weight:100 900;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:Fraunces;src:url('/assets/fonts/fraunces-ext.woff2') format('woff2');font-weight:100 900;font-style:normal;font-display:swap;unicode-range:U+0100-02BA}
@font-face{font-family:Archivo;src:url('/assets/fonts/archivo.woff2') format('woff2');font-weight:100 900;font-stretch:62% 125%;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F,U+2212}
@font-face{font-family:Archivo;src:url('/assets/fonts/archivo-ext.woff2') format('woff2');font-weight:100 900;font-stretch:62% 125%;font-style:normal;font-display:swap;unicode-range:U+0100-02BA}
:root{--ink:#14213D;--paper:#fff;--lime:#E0BC62;--graphite:#4B546B;--mist:#D9D5CA;--pit:#F6F1E7;--r-sm:14px;--r-md:22px;--r-pill:999px;--card:var(--pit);--well:#fff}
*{box-sizing:border-box}
html{background:var(--paper)}
body{margin:0;min-height:100vh;background:var(--paper);color:var(--ink);font:16px/1.5 Archivo,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}
.bar{margin:8px 8px 0;border-radius:28px;background:var(--ink);color:#fff}
.in{max-width:820px;margin:0 auto;padding:0 20px}
.bar .in{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-top:14px;padding-bottom:14px}
.bar img{display:block;height:40px;width:auto}
.bar .who{font-size:14px;font-weight:700;color:var(--lime);text-align:right}
.bar form{margin:0}
.bar button{font:inherit;font-size:14px;font-weight:600;color:#fff;background:none;border:0;padding:12px 0 12px 10px;text-decoration:underline;cursor:pointer}
.menu{display:flex;align-items:center}
.menu{gap:2px}
.menu a{padding:9px 13px;border-radius:var(--r-pill);font-size:14px;font-weight:700;color:#fff;text-decoration:none}
.menu a:hover{background:rgba(255,255,255,.14)}
.menu a[aria-current]{color:var(--ink);background:var(--lime)}
.bar :focus-visible{outline-color:#fff;box-shadow:none}
/* The admin's menu sits in the bar on a wide screen; on a phone the bar keeps the logo and the menu is a dock at the
   bottom of the screen, always in reach. A number says what waits. */
.bar.adm .menu{margin-left:auto}
.menu a{display:inline-flex;align-items:center;gap:6px}
.menu .n,.dock .n{min-width:20px;padding:0 6px;border-radius:var(--r-pill);font:700 12px/20px Archivo,system-ui,sans-serif;text-align:center;color:var(--ink);background:var(--lime)}
.menu a[aria-current] .n,.dock a[aria-current] .n{color:#fff;background:var(--ink)}
.menu .sep{width:1px;height:22px;margin:0 8px;background:#44474a}
.menu .ref{font-weight:600;color:var(--mist)}
.bar.adm .tools{display:flex;align-items:center;gap:4px;padding-left:10px;box-shadow:-1px 0 0 #44474a}
.bar .tools a{padding:9px 10px;border-radius:var(--r-pill);font-size:14px;font-weight:600;color:#fff}.bar .tools a[aria-current]{color:var(--ink);background:var(--lime);text-decoration:none}
.bar .tools button{padding:12px 0 12px 6px}
.dock{display:none}
@media (max-width:1240px){.bar.adm .in{gap:10px}.bar.adm img{height:32px}.menu a{padding:8px 8px;font-size:13px;gap:4px}.menu .sep{margin:0 3px}.menu .n{min-width:18px;padding:0 5px;font-size:11px;line-height:18px}.bar .tools a{padding:8px 6px;font-size:13px}.bar .tools button{font-size:13px}.bar.adm .tools{padding-left:6px}}
@media (max-width:899px){
.bar.adm .menu{display:none}
.bar.adm .in{padding:12px 16px}.bar.adm img{height:34px}.bar.adm .tools{box-shadow:none;padding-left:0}
.dock{position:sticky;bottom:8px;z-index:5;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;margin:28px 8px 8px;padding:5px;border-radius:26px;background:var(--ink)}
.dock a{position:relative;display:flex;align-items:flex-end;justify-content:center;min-height:54px;padding-bottom:9px;border-radius:21px;font-size:13px;font-weight:700;line-height:1.2;color:#fff;text-decoration:none}
.dock a[aria-current]{color:var(--ink);background:var(--lime)}
.dock .n{position:absolute;top:5px;left:50%;margin-left:6px}
.dock :focus-visible{outline-color:#fff;box-shadow:none}
body.adm main{padding-bottom:8px}
}
@media (max-width:400px){.bar{margin:6px 6px 0;border-radius:22px}.dock{margin:28px 6px 6px}}
@media (max-width:340px){.dock a{font-size:12px}}
/* "Mai mult", on a phone: the rest of the menu, each entry with what it holds */
.more{list-style:none;margin:16px 0 0;padding:8px 18px;border-radius:var(--r-md);background:var(--ink);color:#fff}
.more li+li{border-top:1px solid #2b2e30}
.more a{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 0;text-decoration:none}
.more b{display:block;font-size:17px}.more span span{display:block;font-size:14px;line-height:1.35;color:var(--mist)}
.more a::after{content:"";flex:none;width:9px;height:9px;border-top:2.5px solid var(--lime);border-right:2.5px solid var(--lime);transform:rotate(45deg)}
.more :focus-visible{outline-color:#fff;box-shadow:none}
/* "Azi": the way of an order in seven steps, each with how many wait in it */
.road-h{display:none}
.road{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;counter-reset:pas}
.road li{counter-increment:pas;display:flex}
.road a{flex:1;display:grid;grid-template-columns:minmax(0,1fr) auto;align-content:start;gap:1px 8px;padding:10px 12px;border-radius:var(--r-sm);background:var(--pit);text-decoration:none}
.road .nm{font-size:14px;font-weight:700;line-height:1.25}
.road .nm::before{content:counter(pas) ". ";font-weight:400;color:var(--graphite)}
.road small{grid-column:1;font-size:12.5px;line-height:1.3;color:var(--graphite)}
.road .num{grid-column:2;grid-row:1/3;align-self:center;font:700 26px/1 Archivo,sans-serif}
.road .zero .num{color:var(--graphite)}
.road .hot a{background:var(--lime)}
.road .hot small,.road .hot .nm::before{color:var(--ink)}
.road li:last-child{grid-column:1/-1}
@media (min-width:900px){
.road-h{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin-bottom:6px;font-size:13px;font-weight:700;color:var(--graphite)}
.road-h span{padding:0 2px 5px;border-bottom:2px solid var(--ink)}
.road{grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.road a{display:flex;flex-direction:column;gap:3px;min-height:118px;padding:12px 14px}
.road .num{order:-1;align-self:flex-start;margin-bottom:4px;font-size:30px}
.road li:last-child{grid-column:auto}
}
/* what the importer has to do now: every kind in one list */
.pb.flush{padding:0}
.todo{list-style:none;margin:0;padding:0}
.todo>li{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:12px 16px;border-top:1px solid var(--mist)}
.todo>li:first-child{border-top:0}
.todo .main{flex:1 1 280px;min-width:0;text-decoration:none}
.todo .l1{display:block;font-weight:700;line-height:1.4}
.todo .l1 .tag{margin-right:8px}
.todo .sub{display:block;margin-top:3px;font-size:14px;line-height:1.4;color:var(--graphite);overflow-wrap:anywhere}
.todo form{margin:0}.todo .btn{margin-top:0}
.rest{margin:0;padding:12px 16px 14px;border-top:1px solid var(--mist);font-size:14px}
.rest a,.rest summary{font-weight:700}.rest summary{cursor:pointer}
details.rest{padding:0}details.rest summary{padding:12px 16px}details.rest .todo{border-top:1px solid var(--mist)}
.calm{margin:0;padding:16px;color:var(--graphite)}
@media (min-width:900px){.todo>li{padding:12px 18px}.rest{padding:12px 18px 16px}details.rest summary{padding:12px 18px}.calm{padding:16px 18px}}
@media (min-width:1000px){.cols.today{grid-template-columns:minmax(0,7fr) minmax(0,5fr)}}
.mx{width:100%;border-collapse:collapse;font-size:15px}
.mx th{padding:0 0 8px;font-size:13px;font-weight:600;color:var(--graphite);text-align:center}
.mx th:first-child,.mx td:first-child{text-align:left}
.mx td{padding:8px 0;border-top:1px solid var(--mist);text-align:center}
.mx td:first-child{font-weight:700}
.mx td small{display:block;font-size:12.5px;font-weight:400;color:var(--graphite)}
.mx td a{display:inline-block;min-width:46px;padding:5px 10px;border-radius:var(--r-pill);background:var(--pit);font-weight:700;text-decoration:none}
.mx .none{color:var(--graphite)}
.mx tfoot td{font-weight:700}
.line{margin:10px 0 0;font-size:14px;color:var(--graphite)}
.line a{font-weight:700;color:var(--ink)}
.find.big{display:flex;gap:8px;max-width:640px;margin-top:14px}
.find.big input{flex:1;min-width:0;min-height:50px;margin-top:0;padding:0 16px;font:inherit;font-size:16px;border:1.5px solid var(--mist);border-radius:14px;background:#fff}
.find.big .btn{min-height:50px;margin-top:0}
.panel.found{padding:0;overflow:hidden}.panel.found .rows{margin:0}
/* what of the order an invoice is: all of it, an advance, the rest */
.parts{margin:0 0 14px;padding:12px 14px 6px;border:1.5px solid var(--mist);border-radius:var(--r-sm)}
.parts legend{padding:0 6px;font-size:14px;font-weight:700}
.parts .check{margin-top:0;margin-bottom:8px}.parts>.check:first-of-type{margin-top:6px}
.parts .with{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:8px}.parts .with .check{margin-bottom:0}
.parts .with input[type=text]{width:72px;min-height:40px;margin-top:0;padding:0 10px;text-align:right}
.acts.reach{margin-top:10px}.acts.reach .btn{background:#fff}
/* what the customer was sent: one line a thing, with the way it went */
.got{list-style:none;margin:0;padding:0}
.got li{padding:9px 0;border-top:1px solid var(--mist);line-height:1.4}.got li:first-child{border-top:0;padding-top:2px}
.got b{display:block}.got .how{display:block;font-size:14px;color:var(--graphite);overflow-wrap:anywhere}
/* what kind of thing a row is: the same label in every list */
.tag{display:inline-block;padding:1px 8px;border:1.5px solid var(--ink);border-radius:7px;font-size:12px;font-weight:700;font-style:normal;line-height:1.5;white-space:nowrap;vertical-align:1px}
.tag.motociclete{color:#fff;background:var(--ink)}.tag.piese{color:var(--ink);background:#fff}.tag.magazin{color:var(--ink);background:var(--mist);border-color:var(--mist)}.tag.haine{color:var(--ink);background:var(--lime);border-color:var(--lime)}
/* the list of orders: each with its five steps, the same for every kind, and the one thing to do next */
.filters{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:12px}
.filters .tabs{margin-top:0;gap:5px}.tabs.types a{padding:7px 10px;font-size:13.5px}.types .lg{display:none}
.filters .find{display:flex;gap:8px;margin-top:0}
.filters .find input{flex:1;min-width:0;min-height:44px;margin-top:0;padding:0 14px;font:inherit;font-size:15px;border:1.5px solid var(--mist);border-radius:12px;background:#fff}
.filters .find .btn{min-height:44px;margin-top:0;padding:0 18px}
.key{display:flex;flex-wrap:wrap;gap:6px 12px;margin:14px 0 0;padding:0;list-style:none;font-size:13px;color:var(--graphite)}
.key li{display:flex;align-items:center;gap:6px}
.key i{flex:none;width:18px;height:18px;border-radius:6px;font:800 13px/18px Archivo,system-ui,sans-serif;font-style:normal;text-align:center;color:var(--ink)}
.key .done{background:var(--ink)}.key .now,.key .bad{background:var(--lime);box-shadow:inset 0 0 0 1.5px var(--ink)}.key .later{box-shadow:inset 0 0 0 1.5px var(--graphite)}
.panel.orders{padding:0;overflow:hidden}
.orders .cap{display:none}
.orders .split{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 16px;margin:0;padding:12px 14px 10px;font-size:13px;font-weight:700;color:var(--graphite);background:var(--pit);border-bottom:1px solid var(--mist)}
.orders .ords+.split{border-top:1px solid var(--mist)}
.ords{list-style:none;margin:0;padding:0}
.ord{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:14px;border-top:1px solid var(--mist)}
.ords>.ord:first-child{border-top:0}
.ord.over{background:#fafbf6}
.o-id{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;text-decoration:none}
.o-id .sum{margin-left:auto;font-weight:700;white-space:nowrap}
.o-who{font-size:14px;line-height:1.4}.o-who b{display:block;font-size:15px}.o-who span{color:var(--graphite)}
.track{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0;padding:0;list-style:none}
.track li{display:flex;flex-direction:column;justify-content:center;min-height:34px;padding:4px 3px;border-radius:9px;font-size:10.5px;line-height:1.25;text-align:center;overflow-wrap:anywhere}
.track b{font-weight:700}.track span{display:none}
.track .done{color:#fff;background:var(--ink)}
.track .now,.track .bad{color:var(--ink);background:var(--lime)}
.track .bad{box-shadow:inset 0 0 0 2px var(--ink)}.track .bad b::before{content:"! ";font-weight:800}
.track .later{color:var(--graphite);box-shadow:inset 0 0 0 1.5px var(--mist)}
.o-next{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px}
.o-next p{flex:1 1 180px;margin:0;font-size:14px;line-height:1.4}.o-next .still{color:var(--graphite)}
.o-next form{margin:0}.o-next .btn{margin-top:0}.o-next .open{font-size:14px;font-weight:700}
@media (min-width:900px){
.filters{grid-template-columns:auto minmax(240px,1fr);align-items:center;gap:10px 28px}
.filters .tabs{gap:6px}.tabs.types a{padding:9px 14px;font-size:14px}.types .lg{display:inline}.types .sm{display:none}
.filters .find{justify-self:end;width:min(100%,380px)}
}
/* between a phone and a wide screen an order keeps its stacked shape, with the word of each step under its name */
@media (min-width:600px) and (max-width:1099px){.track li{min-height:44px;font-size:12px}.track span{display:block;font-weight:400}}
@media (min-width:1100px){
.orders .cap,.ord{grid-template-columns:170px minmax(0,1fr) 540px 196px;gap:0 16px;align-items:center}
.orders .cap{display:grid;padding:12px 18px 10px;font-size:12.5px;font-weight:600;color:var(--graphite);border-bottom:1px solid var(--mist)}
.orders .cap .steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;text-align:center}
.orders .split{padding:10px 18px 9px}
.ord{padding:12px 18px}
.o-id{flex-direction:column;align-items:flex-start;gap:3px}.o-id .sum{margin-left:0;font-size:14px}
.track{gap:6px}
.track li{min-height:46px;padding:5px 6px;font-size:12.5px;line-height:1.3;border-radius:11px}
.track b{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.track .bad b::before{content:none}.track .bad span::before{content:"! ";font-weight:800}
.track span{display:block;font-weight:600}
.o-next{flex-direction:column;align-items:flex-start;gap:6px}.o-next p{flex:none;font-size:13.5px}
}
@media (min-width:1100px) and (max-width:1240px){.orders .cap,.ord{grid-template-columns:150px minmax(0,1fr) 440px 176px}.track li{font-size:11.5px}}
@media (max-width:340px){.in{padding:0 14px}.bar img{height:30px}}
main{padding-bottom:56px}
h1,h2{font-family:Fraunces,Georgia,serif;font-weight:600;letter-spacing:-.012em;margin:0}
h1{font-size:26px;line-height:1.12;margin-top:28px}
h2{font-size:18px;line-height:1.2;margin-top:32px}
p{margin:10px 0 0}
.lead{font-size:17px;color:var(--graphite)}
.chip{display:inline-block;padding:3px 11px;border-radius:var(--r-pill);font-size:13px;font-weight:700;line-height:1.4;background:var(--mist);white-space:nowrap}
.chip.trimisa{background:var(--ink);color:#fff}.chip.acceptata{background:var(--lime)}.chip.refuzata{background:#fff;box-shadow:inset 0 0 0 2px var(--ink)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;font:inherit;font-weight:700;color:#fff;background:var(--ink);border:2px solid transparent;border-radius:var(--r-pill);text-decoration:none;cursor:pointer}
.btn:hover{box-shadow:inset 0 0 0 2px var(--lime)}
.btn.lime{background:var(--lime);color:var(--ink)}
.btn.lime:hover,.btn.ghost:hover{box-shadow:inset 0 0 0 2px var(--ink)}
.btn.ghost{background:var(--card);color:var(--ink)}
.panel .btn.ghost,.box .btn.ghost{background:var(--well)}
.choice .btn.ghost{background:var(--pit)}
.panel.later .btn.ghost,.lane.none .btn.ghost{background:var(--card)}
.btn:disabled{opacity:.45;cursor:default}
:focus-visible{outline:3px solid var(--ink);outline-offset:2px;box-shadow:0 0 0 5px var(--lime)}
.acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.acts form{margin:0}
.list{list-style:none;margin:18px 0 0;padding:0;border-top:1px solid var(--mist)}
.list a{display:grid;grid-template-columns:1fr auto;gap:2px 16px;padding:14px 0;border-bottom:1px solid var(--mist);text-decoration:none}
.list .nr{font-weight:700}.list .sum{font-weight:700;text-align:right;white-space:nowrap}.list .sub{color:var(--graphite);font-size:14px}
.facts{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;margin:16px 0 0;font-size:15px}
.facts dt{color:var(--graphite)}.facts dd{margin:0;font-weight:700}
.pos{list-style:none;margin:16px 0 0;padding:0;border-top:1px solid var(--mist);counter-reset:pos}
.pos>li{padding:12px 0;border-bottom:1px solid var(--mist);counter-increment:pos}
.pos .head{display:grid;grid-template-columns:1fr auto;gap:0 16px;font-weight:700}
.pos .head span:first-child::before{content:counter(pos) ". ";color:var(--graphite);font-weight:400}
.pos .how{color:var(--graphite);font-size:14px}
.pos .val{white-space:nowrap;text-align:right}
.parts{list-style:none;margin:8px 0 0;padding:0;font-size:14px}
.parts li{display:grid;grid-template-columns:1fr auto;gap:0 12px;padding:3px 0;color:var(--graphite)}
.parts small{display:block;font-size:12px;color:var(--ink)}
.parts .val{font-size:13px}
.pos .std{margin-top:6px;font-size:14px}.pos .std b{font-weight:700}
.pos .more{margin-top:4px;font-size:14px;color:var(--graphite)}
.total{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:16px;padding:14px 20px;border-radius:var(--r-sm);background:var(--lime)}
.vat{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 16px;margin-top:6px;padding:12px 20px;border-radius:var(--r-sm);background:var(--card);font-size:15px}
.vat b{white-space:nowrap}.vat .w{flex:1 0 100%}
.panel .vat,.box .vat,.panel .tabs a,.box .tabs a,.panel .counts a.none,.panel .flow li,.panel .box{background:var(--well)}
.panel .tabs a[aria-current],.box .tabs a[aria-current]{background:var(--ink)}
.total b{display:block;font-size:16px}.total small{font-size:13px}
.total strong{font-family:Archivo,sans-serif;font-weight:650;font-size:26px;line-height:1.1;white-space:nowrap}
.cond{display:grid;grid-template-columns:1fr;gap:2px;margin:12px 0 0;font-size:15px}
.cond dt{font-weight:700;margin-top:8px}.cond dd{margin:0}
@media (min-width:640px){.cond{grid-template-columns:160px 1fr;gap:8px 16px}.cond dt{margin-top:0}}
.box{margin-top:32px;padding:20px 22px 22px;border-radius:var(--r-md);background:var(--card)}
.box h2{margin-top:0}
label,.label{display:block;margin-top:16px;font-size:14px;font-weight:700}
input[type=text],input[type=password]{display:block;width:100%;min-height:48px;margin-top:6px;padding:0 14px;font:inherit;border:1.5px solid var(--mist);border-radius:12px;background:#fff}
input:focus,select:focus,textarea:focus{outline:0;border-color:var(--ink);box-shadow:0 0 0 4px var(--lime)}
.narrow{max-width:420px}
textarea{display:block;width:100%;margin-top:6px;padding:12px 14px;font:inherit;line-height:1.45;border:1.5px solid var(--mist);border-radius:12px;background:#fff;resize:vertical}
.btn.small{min-height:40px;padding:0 14px;font-size:14px}
.count{display:inline-block;min-width:22px;padding:0 7px;border-radius:var(--r-pill);font:700 13px/22px Archivo,system-ui,sans-serif;font-style:normal;font-stretch:100%;letter-spacing:0;text-align:center;color:#fff;background:var(--ink);vertical-align:2px}
.counts{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:18px}
.counts a{padding:12px 12px;border-radius:var(--r-sm);background:var(--lime);font-size:13px;line-height:1.25;text-decoration:none}
.counts a.none{background:var(--card);color:var(--graphite)}
.counts b{display:block;font:700 24px/1.1 Archivo,sans-serif}
.group{margin-top:34px}.group h2{margin-top:0}.group .note{margin-top:4px}
.rows{list-style:none;margin:12px 0 0;padding:0;border-top:1px solid var(--mist)}
.rows>li{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;border-bottom:1px solid var(--mist)}
.rows .main{flex:1 1 260px;display:grid;grid-template-columns:1fr auto;gap:2px 16px;padding:12px 0;text-decoration:none}
.rows .nr{font-weight:700}.rows .who{font-weight:400}.rows .sum{font-weight:700;text-align:right;white-space:nowrap}.rows .sub{color:var(--graphite);font-size:14px}.rows .sub+.sub{text-align:right}
.rows .sub.wide{grid-column:1/-1;text-align:left;overflow-wrap:anywhere}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0}
.shots{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:12px;margin-top:12px}
.shots figure{margin:0}
.shots a{display:block}
.shots img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;border-radius:var(--r-sm);background:#fff;border:1px solid var(--mist)}
.shots figcaption{margin-top:4px;font-size:12px;line-height:1.3;color:var(--graphite)}
.panel h3{margin:18px 0 0;font-size:16px}
.chips .chip{margin-top:0;white-space:normal}
.rows .act{margin:0 0 12px}
.tabs{display:flex;flex-wrap:wrap;gap:6px;margin-top:18px}
.tabs a{padding:9px 15px;border-radius:var(--r-pill);background:var(--card);font-size:14px;font-weight:700;text-decoration:none}
.tabs a[aria-current]{background:var(--ink);color:#fff}.tabs a[aria-current] .count{background:var(--lime);color:var(--ink)}
.find{margin-top:8px}.find .row{display:flex;gap:8px;align-items:end;max-width:520px}.find .row input{flex:1}.find .row .btn{margin-top:6px}
.more{margin-top:10px}.more summary{cursor:pointer;font-size:14px;font-weight:700;text-decoration:underline}
select{display:block;width:100%;min-height:48px;margin-top:6px;padding:0 12px;font:inherit;color:var(--ink);border:1.5px solid var(--mist);border-radius:12px;background:#fff}
.scroll{margin-top:16px;overflow-x:auto;border-top:1px solid var(--mist)}
.lines{width:100%;border-collapse:collapse;font-size:14px}
.lines th{padding:8px 8px 8px 0;text-align:left;font-size:13px;color:var(--graphite);font-weight:600;white-space:nowrap}
.lines td{padding:6px 8px 6px 0;border-top:1px solid var(--mist);vertical-align:top}
.lines td:first-child{min-width:132px}
.lines .n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.lines th:last-child,.lines td:last-child{padding-right:0}
.sums{max-width:420px}.sums dd{text-align:right}
.flow{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin:18px 0 0;padding:0;list-style:none;counter-reset:step}
.flow li{counter-increment:step;padding:9px 10px;border-radius:12px;background:var(--card);font-size:13px;font-weight:700;line-height:1.3;overflow-wrap:anywhere}
.flow li::before{content:counter(step) ". ";font-weight:400;color:var(--graphite)}
.flow small{display:block;font-size:12px;font-weight:400;color:var(--graphite)}
.flow .done{background:var(--ink);color:#fff}.flow .done small,.flow .done::before{color:var(--mist)}
.flow .now{background:var(--lime)}.flow .now small,.flow .now::before{color:var(--ink)}
/* six steps do not fit one row of a phone: three and three */
@media (max-width:700px){.flow.six{grid-auto-flow:row;grid-template-columns:repeat(3,minmax(0,1fr))}}
.marks{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px}.top.tight .marks .chip{margin-top:0}
.arrive{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;margin-top:16px;padding-top:14px;border-top:1px solid var(--mist)}.arrive .btn{margin-top:0}
.box.arrived{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;margin-top:14px}.box.arrived p{margin:0}.box.arrived form{margin:0}.box.arrived .btn{margin-top:0}
.check{display:flex;align-items:center;gap:10px;font-weight:400}
.check input{width:22px;height:22px;margin:0;accent-color:var(--ink)}
input[type=date]{display:block;min-height:48px;margin-top:6px;padding:0 12px;font:inherit;border:1.5px solid var(--mist);border-radius:12px;background:#fff}
input[type=file]{display:block;width:100%;margin-top:6px;font:inherit;font-size:15px}
input[type=file]::file-selector-button{min-height:44px;margin-right:12px;padding:0 14px;font:inherit;font-weight:700;color:var(--ink);background:var(--pit);border:0;border-radius:var(--r-pill);cursor:pointer}
.pad{margin-top:6px;border:1.5px dashed var(--graphite);border-radius:var(--r-sm);background:#fff;overflow:hidden}
.pad canvas{display:block;width:100%;aspect-ratio:600/220;touch-action:none;cursor:crosshair}
.sig{display:block;width:100%;max-width:420px;aspect-ratio:600/220;margin-top:8px;border-bottom:1px solid var(--ink)}
.note{font-size:14px;color:var(--graphite)}
/* the print files of a buyer's text: white or black on a clear ground, so each is shown on the product's own shade */
.drawn{display:flex;flex-wrap:wrap;gap:14px;margin:10px 0 4px}.drawn a{display:flex;flex-direction:column;gap:6px;width:132px;font-size:13px;line-height:1.3}.drawn img{display:block;width:132px;height:auto;border-radius:12px;box-shadow:inset 0 0 0 1px var(--mist);border:1px solid var(--mist)}
.msg{margin-top:12px;font-weight:700}
.link{display:block;width:100%;min-height:48px;margin-top:6px;padding:0 12px;font:14px/1.4 ui-monospace,Menlo,Consolas,monospace;border:1.5px solid var(--mist);border-radius:12px;background:#fff}
.log{margin:12px 0 0;padding:0;list-style:none;font-size:14px;color:var(--graphite)}
.proof{font-size:13px;color:var(--graphite);overflow-wrap:anywhere}
/* ---- the admin: delimited panels on a tinted page, in the order of the work, with one main action in sight ---- */
body.adm,body.gate{background:var(--pit);--card:#fff;--well:var(--pit)}
.adm .in{max-width:1180px}
.gate main .in{max-width:540px}
.adm h1,.gate h1{font-size:28px}
.crumbs{display:flex;flex-wrap:wrap;gap:4px 8px;margin-top:22px;font-size:14px;color:var(--graphite)}
.crumbs a{font-weight:700;color:var(--ink)}
.crumbs+h1,.crumbs+.top h1{margin-top:6px}
.top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 20px}
.top h1{margin-top:28px}
.top .acts{margin-top:0}
.top.tight{justify-content:flex-start;align-items:center}
.top.tight .chip{margin-top:6px}
.adm .lead,.gate .lead{margin-top:6px;font-size:16px}
.strip{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;margin:16px 0 0;background:var(--mist);border:1px solid var(--mist);border-radius:var(--r-sm);overflow:hidden}
.strip div{padding:10px 14px;background:#fff}
.strip dt{font-size:13px;color:var(--graphite)}
.strip dd{margin:2px 0 0;font-weight:700;overflow-wrap:anywhere}
.strip dd small{display:block;font-size:13px;font-weight:400;color:var(--graphite)}
@media (min-width:760px){.strip{grid-template-columns:2fr 1fr 1fr 1fr}}
.panel{margin-top:16px;border-radius:var(--r-md);background:var(--card);overflow:hidden}
.ph{display:flex;align-items:center;gap:10px;padding:14px 18px 0}
.ph h2{flex:1;margin:0;font-size:17px}
.ph .aside{font-size:14px;color:var(--graphite);text-align:right}
.pb{padding:2px 18px 18px}
.pb>h2{margin-top:22px;font-size:16px}
.pb h3{margin:18px 0 0;font:700 15px/1.3 Archivo,system-ui,sans-serif}
.no{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;border-radius:50%;font:700 14px/1 Archivo,system-ui,sans-serif;color:#fff;background:var(--ink)}
.panel.later{background:none;box-shadow:inset 0 0 0 1.5px var(--mist)}
.panel.later .no{color:var(--graphite);background:none;box-shadow:inset 0 0 0 2px var(--mist)}
.panel.later .ph h2{color:var(--graphite)}
.panel.now .ph{padding-bottom:12px;background:var(--lime)}
.panel.now .ph .aside{color:var(--ink);font-weight:600}
.panel.now .pb{padding-top:6px}
.panel.done .no{font-size:0}
.panel.done .no::before{content:"";width:11px;height:6px;margin-top:-3px;border-left:2.5px solid #fff;border-bottom:2.5px solid #fff;transform:rotate(-45deg)}
.cols{display:grid;grid-template-columns:minmax(0,1fr);gap:0 20px;align-items:start}
@media (min-width:1000px){.cols{grid-template-columns:minmax(0,5fr) minmax(0,6fr)}.cols.even{grid-template-columns:repeat(2,minmax(0,1fr))}}
.fold{margin-top:16px;border-top:1px solid var(--mist)}
.fold summary{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-top:12px;font-size:15px;cursor:pointer;list-style:none}
.fold summary::-webkit-details-marker{display:none}
.fold summary>b{flex:none;font-size:14px;text-decoration:underline}
.fold[open] summary>b{display:none}
.fold[open] summary{font-weight:700}
.btn.quiet{min-height:44px;padding:0 4px;color:var(--ink);background:none;border-color:transparent;font-weight:600;text-decoration:underline}
.adm .msg,.gate .msg{margin-top:16px;padding:12px 18px;border-radius:var(--r-sm);background:var(--lime);font-weight:600}
.adm .msg.bad,.gate .msg.bad{background:var(--ink);color:#fff}
.msg:empty{display:none}
.adm .flow{margin-top:16px}
.k{margin-right:4px;font-size:13px;color:var(--graphite)}
#client{padding-bottom:14px;border-bottom:1px solid var(--mist)}
#client+p,#client+label{margin-top:14px}
.bill{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;margin-top:12px}
.bill p{margin:0}
.bill form{margin:0}
.after{margin-top:4px}
.after+.bill{margin-top:22px;padding-top:16px;border-top:1px solid var(--mist)}
.parcel+.parcel{margin-top:18px;padding-top:16px;border-top:1px solid var(--mist)}
.parcel>p:first-child{margin-top:0}
.big{margin-top:8px;font:700 30px/1.1 Archivo,sans-serif}
.awb{margin-top:2px;font:700 24px/1.2 Archivo,sans-serif;overflow-wrap:anywhere}
.lanes{display:grid;grid-template-columns:minmax(0,1fr);gap:0 12px;align-items:start}
@media (min-width:720px){.lanes{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:1080px){.lanes{grid-template-columns:repeat(5,minmax(0,1fr))}.lane .ph,.lane .hint{padding-left:14px;padding-right:14px}.lane .rows>li{padding:0 14px}.lane .ph h2{font-size:15px}}
.lane .ph{padding-bottom:12px}
.lane .hint{margin:0;padding:0 18px 12px;font-size:13px;line-height:1.35;color:var(--graphite)}
.lane.none{background:none;box-shadow:inset 0 0 0 1.5px var(--mist)}
.lane.none .ph h2{color:var(--graphite)}
.lane.none .count{color:var(--graphite);background:var(--mist)}
.panel .rows{margin-top:0;border-top:1px solid var(--mist)}
.panel .rows>li{padding:0 18px}
.panel .rows>li:last-child{border-bottom:0}
.lane .rows .main{grid-template-columns:minmax(0,1fr);gap:2px}
.lane .rows .sum,.lane .rows .sub+.sub{text-align:left}
.lane .rows .act{width:100%}
.lane .rows form.act .btn{width:100%}
.bar2{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 20px;margin-top:16px}
.bar2 .tabs,.bar2 .find{margin-top:0}
.bar2 .find label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.bar2 .find .row input,.bar2 .find .row .btn{margin-top:0}
.bar2 .find .row{width:min(100%,420px)}
.bar2 .find{flex:1 1 300px;display:flex;justify-content:flex-end}
.bar2.left .find{justify-content:flex-start}
.adm .tabs a{background:#fff}.adm .tabs a[aria-current]{background:var(--ink)}
.nums{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;margin-top:12px;background:var(--mist);border:1px solid var(--mist);border-radius:var(--r-sm);overflow:hidden}
.nums div{padding:12px 14px;background:#fff}
.nums dt{font-size:13px;color:var(--graphite)}
.nums dd{margin:2px 0 0;font:700 22px/1.15 Archivo,sans-serif}
.codes{list-style:none;margin:14px 0 0;padding:0;border-top:1px solid var(--mist)}
.codes li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;padding:12px 0;border-bottom:1px solid var(--mist)}
.codes li>div{flex:1 1 240px;min-width:0}.codes p{margin:0;overflow-wrap:anywhere}.codes small{display:block;margin-top:2px;font-size:14px;color:var(--graphite)}
.meter{height:10px;margin-top:12px;border-radius:var(--r-pill);background:var(--well);overflow:hidden}
.meter i{display:block;height:100%;border-radius:inherit;background:var(--ink)}
.split{display:block}
@media (min-width:1000px){.split{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);grid-template-rows:repeat(6,auto) 1fr;gap:0 20px;align-items:start}.split>*{grid-column:1}.split>.right{grid-column:2;grid-row:1/8}}
.fields{display:grid;grid-template-columns:minmax(0,1fr);gap:0 16px}
@media (min-width:700px){.fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
.fields .wide{grid-column:1/-1}
.choices{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:14px}
.choice{display:flex;flex-direction:column;padding:18px 20px 20px;border-radius:var(--r-md);background:#fff;box-shadow:inset 0 0 0 1.5px var(--mist)}
.choice.first{box-shadow:inset 0 0 0 2px var(--ink)}
.choice h3{margin-top:0}
.choice .acts{margin-top:auto;padding-top:16px}
.choice p{font-size:15px}
.panel .list{margin-top:0;border-top:1px solid var(--mist)}
.panel .list a{padding:12px 18px}
.panel .list li:last-child a{border-bottom:0}
.panel .log{margin-top:10px}
.panel .log li{padding:6px 0;border-top:1px solid var(--mist)}
.panel .log li:first-child{border-top:0;padding-top:0}
.panel .box{margin-top:14px}
@media (max-width:620px){.adm .in,.gate .in{padding-left:12px;padding-right:12px}.rows .sub{grid-column:1/-1}.rows .sub+.sub{text-align:left}.ph{padding:12px 14px 0}.pb{padding:2px 14px 16px}.panel .rows>li{padding:0 14px}.lane .hint{padding:0 14px 12px}.panel .list a{padding:12px 14px}.adm .pb .acts .btn:not(.quiet):not(.small),.gate .acts .btn{flex:1 1 100%}.adm .pb .acts form{flex:1 1 100%;display:flex}.adm .pb .acts form .btn.quiet{flex:0 0 auto}}
.top>div:first-child .note{margin:2px 0 0}
.quote{margin-top:10px;padding:14px 16px;border-radius:var(--r-sm);white-space:pre-wrap;overflow-wrap:anywhere;background:var(--well)}
.plain{margin:10px 0 0;padding-left:20px}
.plain li{margin-top:4px}
.parts-t small{display:block;font-size:12px;color:var(--graphite)}
.parts-t td:first-child,.parts-t th:first-child{min-width:0}
.parts-t td b{white-space:nowrap}
.parts-t th.n:first-child,.parts-t td.n:first-child{width:36px}
.parts-t input[type=checkbox]{width:22px;height:22px;accent-color:var(--ink);vertical-align:middle}
.parts-t input.qty{display:inline-block;width:54px;min-height:36px;margin:0 8px 0 0;padding:0 6px;font-size:14px;border-width:1px;vertical-align:middle;text-align:right}
.ed{margin-top:12px;border-top:1px solid var(--mist)}
.edh,.edl{display:grid;grid-template-columns:minmax(0,1.2fr) 108px minmax(0,2.6fr) 58px 84px 70px 88px 82px 50px;gap:0 8px;align-items:start}
.edh{padding:6px 0;font-size:12px;font-weight:600;color:var(--graphite)}
.edl{padding:8px 0;border-top:1px solid var(--mist)}
.edl input[type=text],.edl select{min-height:40px;margin-top:0;padding:0 8px;font-size:14px;border-width:1px}
.edl .code{padding-top:10px;font-size:13px;font-weight:700;overflow-wrap:anywhere}
.edl .n,.edh .n{text-align:right;font-variant-numeric:tabular-nums}
.edl .n{padding-top:10px;font-size:14px}
.edl small{display:block;margin-top:3px;font-size:12px;line-height:1.3;color:var(--graphite)}
.edl small.todo{color:var(--ink);font-weight:600}
.edl input[type=checkbox]{width:22px;height:22px;margin:0;accent-color:var(--ink)}
@media (max-width:980px){.edh{display:none}.edl{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:14px 0}.edl>div{grid-column:span 2}.edl>.w4{grid-column:1/-1}.edl>div::before{content:attr(data-l);display:block;margin-bottom:3px;font-size:12px;color:var(--graphite)}.edl .n{text-align:left;padding-top:0}.edl .code{padding-top:0}}
@media (max-width:980px){.edl>.hide-s{display:none}}
.edl .txt{padding-top:10px;font-size:14px}
.edl.gone{opacity:.45}
.mailview{margin-top:16px;border:1px solid var(--mist);border-radius:var(--r-md);overflow-x:auto}.mailview table{border-collapse:collapse}.mailview p{max-width:none}
.bl{padding:16px 0;border-top:1px solid var(--mist)}.bl-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px}.bl-h b{font-size:17px}.bl-h span{color:var(--graphite);font-size:14px}
.opts{display:flex;flex-wrap:wrap;gap:10px 24px;min-width:0;margin:16px 0 0;padding:0;border:0}.opts legend{margin-bottom:8px;padding:0;font-weight:700;font-size:15px}.opts .check{flex:1 1 210px}.bl .drop{margin-top:14px}.bl input[readonly]{border-color:var(--mist);color:var(--graphite)}
.so-t{min-width:600px}.so-t input[type=text]{min-height:38px;width:100%;margin:0;padding:0 8px;font-size:14px;border-width:1px}
.so-t td:nth-child(3){width:70px}.so-t td:nth-child(4){width:26%}.so-t td{vertical-align:middle}
@media (max-width:700px){.so-t{min-width:0;display:block}.so-t thead{display:none}.so-t tbody{display:block}.so-t tr{display:grid;grid-template-columns:76px minmax(0,1fr) 56px;gap:8px;padding:12px 0;border-top:1px solid var(--mist)}
.so-t td,.so-t td:nth-child(3),.so-t td:nth-child(4){width:auto;padding:0;border:0;text-align:left}.so-t td:nth-child(1),.so-t td:nth-child(2){grid-column:1/-1}
.so-t td[data-l]::before{content:attr(data-l);display:block;margin-bottom:3px;font-size:12px;color:var(--graphite)}}
.prod-t a.pick{display:inline-block;margin-top:8px;font-size:14px;font-weight:650}.pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:14px;margin:10px 0 18px;padding:0;list-style:none}.pics li{display:flex;flex-direction:column;align-items:flex-start;gap:8px}.pics img{display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:cover;border-radius:14px;background:var(--well)}
.prod-t form.redo{margin:8px 0 0}.prod-t form.redo .btn{white-space:nowrap}.prod-t td.pic{width:72px}.prod-t td.pic img{display:block;width:56px;height:56px;object-fit:cover;background:var(--pit)}
@media (max-width:700px){.merch-t.prod-t tr{padding-left:68px;min-height:80px}.merch-t.prod-t td.pic{position:absolute;left:0;top:12px;width:56px}.prod-t td:nth-child(2){flex:1 1 100%}}
textarea.mono{font:13px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:pre;overflow:auto}
.merch-t{min-width:640px}.merch-t td{vertical-align:middle}.merch-t .nw{white-space:nowrap}.merch-t input.qty{margin:0;width:58px}.merch-t h3{margin-top:22px}
@media (max-width:700px){.merch-t{min-width:0;display:block}.merch-t thead{display:none}.merch-t tbody{display:block}
.merch-t tr{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:12px 0 12px 40px;border-top:1px solid var(--mist)}
.merch-t td,.merch-t td.n,.merch-t td.n:first-child{width:auto;padding:0;border:0;text-align:left}.merch-t td:nth-child(1){position:absolute;left:0;top:12px}
.merch-t td:nth-child(2),.merch-t td:nth-child(3),.merch-t td:nth-child(5){flex:1 1 100%}.merch-t td:nth-child(5){order:2}
.merch-t td[data-l]::before{content:attr(data-l) ' ';font-size:12px;color:var(--graphite)}.merch-t td:nth-child(6)::before{content:none}}
.sec{display:none!important}body.cifre .sec{display:revert!important}body.cifre .edl small.sec,body.cifre .lines small.sec{display:block!important}
@media print{.sec{display:none!important}}
.nums.sums{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0;background:none;border:0;padding:1px 0 0 1px}
.nums.sums div{margin:-1px 0 0 -1px;border:1px solid var(--mist)}
.nums.sums div[hidden]{display:none}
[data-alt]{margin-top:8px}[data-alt][hidden]{display:none}
@media (max-width:980px){.edl .txt{padding-top:0}}
.tabs.kinds a{padding:10px 16px;font-size:15px}
.bar2 .find.calc label{position:static;width:auto;height:auto;overflow:visible;clip-path:none;margin:0 0 3px;font-size:12px;color:var(--graphite)}
.bar2 .find.calc .row{width:auto;align-items:flex-end;flex-wrap:wrap}.find.calc .row>div{width:72px}.bar2 .find.calc .row input{flex:none;width:100%}
.bikes-t td:first-child{min-width:150px}.bikes-t small{margin-top:2px;line-height:1.35}
.plain.small{font-size:14px;color:var(--graphite)}
@page{margin:14mm}
@media print{html{background:#fff}.bar{-webkit-print-color-adjust:exact;print-color-adjust:exact}.noprint{display:none!important}.total,.vat{-webkit-print-color-adjust:exact;print-color-adjust:exact}.pos>li,.total,.vat,.box{break-inside:avoid}h2{break-after:avoid}}
`;

const STATUS = { ciorna: 'Ciornă', trimisa: 'Trimisă', acceptata: 'Acceptată', inlocuita: 'Înlocuită', arhiva: 'Arhivă', anulata: 'Anulată' };
export const chip = (status) => `<span class="chip ${esc(status)}">${esc(STATUS[status] || status)}</span>`;

// "script" names the one static script a page needs: true or 'semnatura' (the signature field), 'intrare' (password).
// "at" is the part of the admin the page belongs to (azi, cereri, oferte, clienti, catalog, cont), marked in the menu.
// "Catalog" is what the importer sells: the motorcycles of the price lists and the spare parts.
// The admin's menu: [the key a page names itself by, its address, its name]. The first row is what moves through the
// importer's hands; the second is what he looks things up in. "<!--nr:key-->" is where routes.js writes how many wait.
const MENU = [['merch', '/admin/merch', 'Magazin'], ['acces', '/admin/acces', 'Acces'], ['statistici', '/admin/statistici', 'Statistici'], ['cont', '/admin/cont', 'Cont']];
const MENU_ABOUT = { merch: 'Comenzile, produsele, gama cu prețurile, codurile de reducere și setările magazinului', acces: 'Cine poate vedea site-ul cât e închis', statistici: 'Vizite, de unde vin și ce se deschide', cont: 'Utilizatorul și parola ta' };
const COUNTED = [];
const entry = ([key, to, label], at, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${to}"${key === at ? ' aria-current="page"' : ''}>${label}${COUNTED.includes(key) ? `<!--nr:${key}-->` : ''}</a>`;
// "Mai mult", the dock's last entry on a phone: the rest of the menu
export const morePage = () => `<div class="top"><h1>Mai mult</h1></div>
<ul class="more">
${MENU.map(([key, to, label]) => `<li><a href="${to}"><span><b>${label}</b><span>${MENU_ABOUT[key]}</span></span></a></li>`).join('\n')}
</ul>
<form method="post" action="/admin/iesire" class="acts"><button class="btn ghost">Ieși din admin</button></form>`;
// A delimited block of an admin page: a title line (with a step number and a note on the right, when given) and its
// content. "state" is done, now or later for the steps of an offer.
export const panel = (title, body, { id = '', aside = '', state = '', no = '', kind = 'panel' } = {}) => `<section class="${kind === 'panel' ? 'panel' : `panel ${kind}`}${state ? ` ${state}` : ''}"${id ? ` id="${id}"` : ''}>
<div class="ph">${no ? `<span class="no">${no}</span>` : ''}<h2>${title}</h2>${aside ? `<span class="aside">${aside}</span>` : ''}</div>
<div class="pb">
${body}
</div></section>`;
// where the owner is: [[label, address], ..., [label]]
export const crumbs = (...items) => `<nav class="crumbs" aria-label="Unde ești">${items.map(([label, to]) => (to ? `<a href="${esc(to)}">${esc(label)}</a>` : `<span>${esc(label)}</span>`)).join('<span aria-hidden="true">›</span>')}</nav>`;
// what the admin says after something was done, or could not be done ("bad")
export const told = (text, bad = false) => (text ? `<p class="msg${bad ? ' bad' : ''}" role="status">${esc(text)}</p>` : '');

// "gate" is for the pages before sign-in: the same tinted page, one narrow panel
// "og" gives a customer's page the title, the words and the logo a chat shows when its link is sent: { title, text }
export function page(title, body, { admin = false, script = false, at = '', gate = false } = {}) {
  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#14213D">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body${admin ? ' class="adm"' : gate ? ' class="gate"' : ''}>
<header class="bar${admin ? ' adm' : ''}"><div class="in">
${admin ? '<a href="/admin" aria-label="Magazin">' : ''}${logo('#F6F1E7', '#14213D', 0.9)}${admin ? '</a>' : ''}
${admin ? `<nav class="menu" aria-label="Admin">${MENU.map((e) => entry(e, at)).join('')}</nav>
<div class="tools"><form method="post" action="/admin/iesire"><button>Ieși</button></form></div>` : '<span class="who">Admin</span>'}
</div></header>
<main><div class="in">
${body}
</div></main>${admin ? `
<nav class="dock" aria-label="Admin, pe telefon">${MENU.slice(0, 3).map((e) => entry(e, at)).join('')}<a href="/admin/mai-mult"${MENU.slice(0, 3).some(([key]) => key === at) ? '' : ' aria-current="page"'}>Mai mult</a></nav>` : ''}
${script ? `<script src="/assets/${script}.js" defer></script>` : ''}
</body>
</html>
`;
}

// ---- the offer itself, the same for the importer and for the customer
// "afterFacts" is put between the offer's number and dates and its positions (the button that opens the PDF)
