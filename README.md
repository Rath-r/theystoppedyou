# TheyStoppedYou

Súkromný denník policajných zastavení s mapou, poznámkami, štatistikami a feedom „Rádio z ciest“. Aplikácia používa Next.js, PostgreSQL, Auth.js a Leaflet.

## Lokálny štart

Potrebuješ Node.js 20.9 alebo novší, npm, PostgreSQL s klientom `psql` a prihlasovacie údaje pre Google OAuth.

1. Nainštaluj závislosti.

   ```bash
   npm ci
   ```

2. Vytvor prázdnu lokálnu PostgreSQL databázu a načítaj [schému](db/schema.sql). Príklad predpokladá lokálny PostgreSQL a používateľa s oprávnením vytvárať databázy.

   ```bash
   createdb theystoppedyou
   psql -d theystoppedyou -v ON_ERROR_STOP=1 -f db/schema.sql
   ```

   Schéma je určená na prvotné vytvorenie prázdnej databázy. Pri existujúcej databáze tento krok vynechaj.

3. V koreňovom priečinku vytvor `.env.local` a doplň vlastné hodnoty.

   ```dotenv
   DATABASE_URL=postgresql://localhost:5432/theystoppedyou
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   AUTH_SECRET=
   ```

   Adresu databázy prispôsob svojmu lokálnemu používateľovi a spôsobu overovania. Hodnotu `AUTH_SECRET` si môžeš vygenerovať príkazom `openssl rand -base64 32`. Google OAuth klientovi pridaj povolenú návratovú adresu `http://localhost:3000/api/auth/callback/google`.

4. Spusti vývojový server a otvor [localhost:3000](http://localhost:3000).

   ```bash
   npm run dev
   ```

   Odhlásený návštevník vidí prihlasovaciu stránku. Mapa a „Rádio z ciest“ vyžadujú prihlásenie. V Rádiu uvidíš vlastné hlášky a hlášky vodičov, s ktorými sa navzájom sledujete. Ak má byť registrácia obmedzená na konkrétne Google účty, obmedzenie spravuj v nastavení Google OAuth.

## Kontrola kódu

```bash
npm run lint
npx next typegen
npx tsc --noEmit
```

## Prehliadačové testy

Po `npm ci` spusti testy cez `npm test`. Playwright použije vlastný Chromium, ak je nainštalovaný. Inak použije systémový Google Chrome. Ak nemáš ani jeden, doinštaluj Chromium:

```bash
npx playwright install chromium
```

Testy potrebujú `initdb`, `pg_ctl` a `psql` v PATH. Spúšťajú vlastný Next.js server a dočasnú PostgreSQL databázu s testovacími údajmi. Nepotrebujú lokálny `.env.local` ani Google účet. Ak máš prehliadač na neštandardnej ceste, zadaj ju cez `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. Diagnostika neúspešných testov sa ukladá do `test-results/`.
