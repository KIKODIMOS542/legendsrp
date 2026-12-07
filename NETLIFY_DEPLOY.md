# Balkan Legends Website v5.1 — Netlify deployment

Ovaj paket sadrži dvije odvojene stvari:
- `bl_website/` — FiveM ESX resurs; ostaje na FiveM hostu.
- `netlify-site/` + `netlify/functions/api.js` — javni website i HTTPS API proxy za Netlify.

## 1) Objavi na Netlify

1. Raspakuj ZIP na računaru.
2. Otvori Netlify i izaberi **Add new site → Deploy manually** ili poveži Git repozitorij.
3. Ako koristiš Git, postavi ovaj folder kao repo root. `netlify.toml` je već u root-u.
4. Ako radiš ručni deploy, prevuci samo folder `netlify-site` na Netlify Drop. Važno: ručni drag-and-drop sam po sebi ne objavljuje Netlify Function. Za API funkciju koristi Git deploy ili Netlify CLI.
5. Za Git deploy Netlify automatski čita `netlify.toml`, objavljuje `netlify-site` i učitava `netlify/functions/api.js`.

## 2) Podesi IP adresu FiveM API-ja

U Netlify dashboardu otvori:
**Site configuration → Environment variables → Add a variable**

Dodaj:

- Key: `FIVEM_API_BASE`
- Value: `http://TVOJ_JAVNI_IP:PORT/bl_website/api/`

Primjer formata (zamijeni stvarnim podacima):

`http://203.0.113.10:30120/bl_website/api/`

Nemoj koristiti primjer IP iz dokumentacije. Unesi javni IP i HTTP port koji stvarno vode do FiveM `SetHttpHandler` API-ja. Ako tvoj hosting koristi drugi port, koristi njega.

Nakon dodavanja/promjene varijable pokreni novi deploy (Deploys → Trigger deploy → Clear cache and deploy site).

## 3) Podesi FiveM resurs

Na FiveM hostu zamijeni postojeći `bl_website` folder verzijom iz ZIP-a ili zadrži svoj identičan resurs. Ne postavljaj `config.lua`, `server.lua`, SQL ili druge server fajlove na Netlify.

U `bl_website/config.lua` promijeni:

`Config.AllowedOrigin = 'https://TVOJ-NAZIV.netlify.app'`

Primjer: `Config.AllowedOrigin = 'https://balkan-legends-rp.netlify.app'`

Ovo je origin sajta, bez putanje i bez završne kose crte. Netlify proxy poziva FiveM server server-to-server, tako da browser više ne poziva FiveM IP direktno.

Provjeri da su u `server.cfg` redoslijed i zavisnosti ispravni:

```cfg
ensure oxmysql
ensure es_extended
ensure bl_pausemenu
ensure bl_phone
ensure bl_website
```

Restartuj resurs:

`restart bl_website`

## 4) Testiranje

Zamijeni `TVOJ-NAZIV` stvarnim Netlify nazivom:

1. Otvori `https://TVOJ-NAZIV.netlify.app/` — treba se prikazati website.
2. Otvori `https://TVOJ-NAZIV.netlify.app/.netlify/functions/api/status` — treba vratiti JSON sa `online`, `players`, `max`, `registered` i ostalim status podacima.
3. Ako dobiješ `FiveM API nije dostupan`, provjeri javni IP, port, firewall i da li `bl_website` radi.
4. Ako dobiješ `FIVEM_API_BASE nije konfigurisan`, dodaj Environment Variable i pokreni novi deploy.
5. Testiraj prijavu: uđi na server, ukucaj `/weblink`, pa kod unesi na websiteu.
6. Testiraj admin panel, prijave, Battle Pass, poslove i voice. Mikrofon traži HTTPS — Netlify domen već koristi HTTPS.

## 5) Važno za IP hosting

- Netlify funkcija mora moći da pristupi javnom IP-u i portu FiveM API-ja.
- Ako hosting blokira HTTP pristup tom portu ili ne izlaže `SetHttpHandler` port javno, ovaj direktni IP način neće raditi. Tada je potreban HTTPS reverse proxy ili Cloudflare Tunnel.
- Ne otvaraj MySQL port prema internetu. Website pristupa bazi isključivo preko FiveM `oxmysql` resursa.
- Ne stavljaj DB lozinku, founder licence, API tajne ili druge serverske tajne u `netlify-site`, JavaScript ili HTML.
- Netlify funkcija je proxy, nije zamjena za FiveM server. Kada je FiveM host ugašen ili nedostupan, dinamički podaci i prijava neće raditi.
- FiveM `SetHttpHandler` API je javno dostupan na svojoj adresi. Zaštiti server firewallom gdje je moguće i ne dijeli pristupne podatke. Admin radnje i dalje moraju prolaziti postojeću serversku provjeru sesije/prava.

## Sadržaj foldera

- `netlify-site/` — objavljeni frontend (kopija `bl_website/web/`) sa podešenim API URL-om.
- `netlify/functions/api.js` — server-side proxy do FiveM API-ja.
- `netlify.toml` — Netlify build/publish/functions konfiguracija.
- `bl_website/` — kompletan originalni FiveM resurs.
