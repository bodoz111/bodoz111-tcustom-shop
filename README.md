# tcustom.shop

Magazinul Tcustom: haine și accesorii făcute la comandă, cu designuri pentru comunitatea unei școli. Din prețul
fiecărui produs, 10% merg la școală sau la o cauză aleasă de cumpărător. Vânzător: MIBO TRADE IMPORT EXPORT SRL.

Site-ul rulează pe Cloudflare Workers, cu D1 (baza de date) și KV (pozele produselor), fără dependențe. Se publică
singur la fiecare push pe `main`.

## Reguli care nu se schimbă

- Cheile și tokenurile stau numai în Cloudflare, ca **Secret**. Nu se scriu în depozit, în chat sau în loguri.
- Numele partenerului de producție nu apare în nimic din ce vede clientul („partenerul nostru de producție”), iar
  prețul lui nu ajunge niciodată în browser.
- Site-ul nu cere date de la copii. Numele, vârsta și fotografia elevului care a desenat colecția nu apar.
- Despre școală se scrie doar ce se poate verifica din sursele ei oficiale. Deviza și numele școlii rămân neschimbate.
- Limba: engleză la prima deschidere; româna doar la alegerea vizitatorului, niciodată după țară sau browser.
- Până la deschidere, tot site-ul se vede doar cu utilizator și parolă (vezi „Ușa”).

## Construire, teste, verificări

```
node build.mjs                      # scrie dist/: cadrul paginilor, fișierele statice
node --test "test/*.test.mjs"       # testele (bază de date și loc de fișiere în memorie)
node tools/preview.mjs 8788         # site-ul pe calculatorul tău: Workerul, cu D1 și KV în memorie
python3 tools/pages_check.py http://localhost:8788 <cookie de admin>   # paginile la 320, 393 și 1280 px
python3 tools/door_check.py  http://localhost:8788 <cookie de admin>   # ușa și pagina „Acces”, într-un browser
```

Înainte de fiecare push: testele trec, `pages_check.py` nu găsește nimic mai lat decât ecranul, tăiat sau prea mic
pentru deget, și paginile schimbate au fost privite. `tools/preview.mjs` spune la pornire cookie-ul de admin; după o
schimbare în `src/` se repornește.

## Găzduire

| Setare în Cloudflare | Valoare |
|---|---|
| Numele proiectului | `tcustom-shop`, la fel ca `name` din `wrangler.jsonc` |
| Build command | `node build.mjs` |
| Deploy command | `npx wrangler deploy` |

`wrangler.jsonc` trimite orice adresă întâi prin Worker (`run_worker_first`), ca ușa să acopere și fișierele statice.
Versiunea de Node este cea din `.node-version`.

Variabile (în `wrangler.jsonc`, nu sunt secrete): `ADMIN_EMAIL` (unde ajung linkul de intrare și anunțurile),
`CONTACT_EMAIL` (adresa pe care o văd clienții), `SMARTBILL_CIF`, `SMARTBILL_SERIES` (seria facturilor magazinului).
`MAIL_FROM` („Tcustom <adresa@domeniu>”) se adaugă când există un domeniu verificat pentru trimis e-mailuri.

Secrete (numai în Cloudflare → proiect → Settings → Variables and Secrets, tipul **Secret**):

| Nume | Pentru ce |
|---|---|
| `ADMIN_SETUP_KEY` | prima intrare în admin, cât site-ul nu poate trimite e-mailuri; se șterge după ce îți alegi parola |
| `PRINTFUL_TOKEN` | partenerul de producție: token limitat la magazinul făcut pentru Tcustom |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | plata cu cardul; cheie de test cât magazinul e închis |
| `SMARTBILL_EMAIL`, `SMARTBILL_TOKEN` | facturile |
| `RESEND_API_KEY` | e-mailurile către clienți și către admin |
| `ANTHROPIC_API_KEY` | opțional: descrierile produselor |

## Cum e făcut

- `src/worker.js`: intrarea. Întâi adminul, apoi ușa, apoi magazinul și fișierele statice.
- `src/gate.js`, `src/door.js`: **ușa**. Cât magazinul e închis, orice adresă cere utilizator și parolă, în afara celor
  pe care le cheamă singure alte servicii (anunțul de plată, anunțurile partenerului de producție, fișierele de tipar,
  pozele produselor). Conturile se fac din admin, la „Acces”. Un magazin închis spune motoarelor de căutare să nu
  intre (`robots.txt`, `X-Robots-Tag`) și lucrează cu plăți de test. Deschiderea e un singur comutator, în
  Magazin → Setări.
- `src/admin/`: adminul. Intrare cu link pe e-mail sau cu utilizator și parolă (parola nu pleacă din browser: pleacă o
  cheie făcută din ea).
- `src/merch/`: magazinul. `range.js` (gama și regula de preț: prețul partenerului × 2, plus TVA 21%), `shop.js`
  (cine primește fiecare adresă și cadrul în care stă pagina), `cart.js` (coșul: prețurile vin mereu din baza de date),
  `stripe.js` și `orders.js` (plata, comanda către partener, factura, e-mailul), `notice.js` (stoc și expediere),
  `withdraw.js` (formularul de retragere), `personal.js` (numele pe produs), `words.js` (textele, în engleză și română).
- **Paginile magazinului**: `parts.js` (ce au în comun: cartonașul de produs, eticheta designului, miniatura
  designului, drumul paginii), `page-home.js` (prima pagină), `page-list.js` (listele cu filtrele lor și adresa
  „curată” a fiecărei liste), `page-product.js` și `product-words.js` (pagina de produs și textele ei).
- `build.mjs`: cadrul paginilor (`dist/shell/<limbă>.txt`, completat de Worker): bara cu logo, colecții, căutare și
  coș, rândul de categorii, meniul de pe telefon, subsolul; și fișierele statice.
- `src/css/*.css`: stilurile, pe bucăți unite de `build.mjs` în ordinea numelor (`00-base` culori, litere, butoane;
  `10-frame` cadrul; `20-shop` ce au paginile în comun; apoi câte un fișier pe fel de pagină). Fundal alb, ca pozele
  partenerului să stea în pagină; bleumarin, auriu și culorile caselor; o singură familie de litere, Archivo, îngustă
  și groasă la titluri, ca pe designuri. `src/brand.js`: logoul.
- `src/site.js` (meniul de pe telefon, căutarea, filtrele listelor, punctele de culoare de pe cartonașe) și
  `src/shop.js` (coșul și pagina de produs) sunt scripturile din browser. Fără ele paginile merg: filtrele sunt un
  formular obișnuit, iar magazinul răspunde cu adresa curată a listei.
- `assets/img/d-<design>.webp` (și `-s`, mică) sunt miniaturile designurilor, făcute din fișierele de tipar;
  `c-<colecție>.webp` sunt stemele mici de lângă nume.

## Gama

Magazinul vinde **tot ce face partenerul de producție în Europa și primește un design într-o zonă de tipar**, cu
oricare dintre cele 19 designuri pe el. Produsele brodate și cele croite din material tipărit integral vin mai târziu.

- `catalog.js`: citește catalogul întreg al partenerului (Magazin → Catalog): ce se face în Europa, la ce preț, cu ce
  locuri de tipar.
- `wares.js`: ce intră în magazin și în ce raion; locurile de tipar ale fiecărui produs (față, spate, mâneci), într-o
  singură tehnică. Rămân pe dinafară, până hotărăște proprietarul altfel: paharele de vin și de bere, cărțile de vizită,
  posterele măsurate în inci acolo unde există aceleași în centimetri.
- `designs.js`: fișierele de tipar. Un singur fișier-mamă pe design, în variantă pentru produse deschise și pentru
  produse închise (`assets/merch/<design>-l-1.png`, `-d-1.png`); site-ul îl așază în fiecare zonă de tipar și îi spune
  partenerului unde. **Un fișier trimis o dată nu se reface sub același nume**: arta nouă primește alt număr (`ART`).
  Cât școala nu a dat stema în format vectorial, stema din fișiere e cea mică de pe site-ul ei: bună pentru poze, nu
  pentru tipar.
- `looks.js`: fiecare produs cu fiecare design („look”), în culoarea pe care designul arată cel mai bine și în încă
  două. Pozele sunt machetele partenerului pentru exact acel tipar. Partenerul face puține pe minut, așa că se fac în
  fundal, de către sarcina de la fiecare minut (`wrangler.jsonc`, `triggers`), pornită și oprită din Magazin → Poze.

- `sold.js`: ce vede cumpărătorul. Fiecare look gata e un produs (cheia lui: `<produsul partenerului>-<design>`, de
  pildă `71-varsity`). Nimic nu se ține de două ori: produsul se alcătuiește când e cerut, din look (design, culori,
  poze), din raion și din produsul partenerului așa cum a fost citit ultima oară (variante, prețuri, ghid de mărimi).
  Listele pornesc de la un index cu tot ce e de vânzare, câteva cuvinte de produs, citit cel mult o dată pe minut
  (`soldIndex`): din el se iau pagina cerută (24 de produse ușoare) și numerele din dreptul fiecărui filtru (raion,
  colecție, design, culoare, mărime), fiecare numărat cu celelalte filtre păstrate. Produsul întreg se face pentru
  pagina lui, pentru coș și pentru comandă (fișierul de tipar al variantei comandate: `lookFiles`). Mărimile se
  așază în ordinea în care le citește omul (`bySize`): partenerul le dă în ordine alfabetică.
  În liste, produsele și designurile înaintează împreună (designurile școlii împletite cu ale caselor), ca primele
  cartonașe să arate cât de larg e magazinul, nu același design de douăsprezece ori. Căutarea ia cuvintele pe rând:
  fiecare trebuie să înceapă un cuvânt al produsului, al raionului, al designului sau al colecției, în română ori
  în engleză; numele unei culori filtrează după culoare. Un design de casă își spune casa oriunde îi stă numele
  singur („Settings (Muntenia)”): trei case au câte un „Settings” și un „The Excuse”.

Intrările vechi din `range.js` (33 de produse alese de mână) nu mai sunt gama; modulele care le folosesc (`make.js`,
fluxul vechi din `shop.js` pentru nume și adaosuri) rămân doar pentru produsele făcute din ele, care nu mai există.

## Ce urmează

Tipăriturile adăugate de cumpărător pe pagina de produs (spate, mâneci, nume), numele produselor în română, paginile
legale, cauzele și raportul lor, comanda de probă cap-coadă.
