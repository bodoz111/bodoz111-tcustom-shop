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
  (paginile), `cart.js` (coșul: prețurile vin mereu din baza de date), `stripe.js` și `orders.js` (plata, comanda către
  partener, factura, e-mailul), `notice.js` (stoc și expediere), `withdraw.js` (formularul de retragere), `personal.js`
  (numele pe produs), `words.js` (textele, în engleză și română).
- `build.mjs`: cadrul paginilor (`dist/shell/<limbă>.txt`, completat de Worker) și fișierele statice.
- `src/site.css`: toate stilurile site-ului, în direcția de design „Campus” din brandbook. `src/brand.js`: logoul.

## Gama

Un produs al magazinului este un design pus pe un produs simplu din catalogul partenerului de producție. Până când
datele de tipar ale unui produs simplu sunt citite de la partener și fișierele lui de tipar sunt desenate la acele
măsuri, intrarea lui din `range.js` nu are `art`: adminul îl citește, Magazin → Tipar arată unde și cât de mare se
tipărește, dar nu se face și nu se vinde nimic din el. Un fișier de tipar trimis o dată nu se reface sub același nume.

## Ce urmează

Paginile legale, gama cu cele 19 designuri și fișierele de tipar, cauzele și raportul lor, testele magazinului,
comanda de probă cap-coadă.
