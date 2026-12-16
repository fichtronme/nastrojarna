# Nástrojárna

Bezplatné online nástroje v češtině, které běží celé v prohlížeči. Nepotřebují žádný server ani placenou službu. Web se dá hostovat zdarma na GitHub Pages a financovat z reklamy (Google AdSense).

| Stránka | Co umí |
|---|---|
| `pdf.html` | Spojení PDF (i s obrázky), rozdělení a výběr stránek, zmenšení, převod na JPG/PNG, podpis |
| `obrazky.html` | Zmenšení, oříznutí, převod formátů (HEIC → JPG, WebP → PNG…), komprese, odstranění EXIF |
| `pozadi.html` | Odstranění pozadí z fotky pomocí AI modelu přímo v prohlížeči |
| `zivotopis.html` | Životopis ve 3 šablonách, stažení do PDF, automatické ukládání |
| `faktura.html` | Faktura pro plátce i neplátce DPH, QR platba, doplnění firmy z ARES, historie faktur |
| `qr.html` | QR kódy: odkaz, Wi-Fi, vizitka, e-mail, SMS, QR platba; PNG i SVG |

## Jak to funguje

- Čisté HTML, CSS a JavaScript. Žádné sestavování ani `npm install`.
- Knihovny se načítají z veřejné sítě jsDelivr (pdf-lib, pdf.js, JSZip, heic2any, qrcode-generator, @imgly/background-removal).
- Soubory uživatelů se nikam neodesílají. Životopis, údaje dodavatele a faktury se ukládají do `localStorage` prohlížeče.
- PDF z životopisu a faktury vzniká přes tisk prohlížeče („Uložit jako PDF“). Výsledek je proto ostrý a s textem, který jde označit.

## Vyzkoušení na vlastním počítači

Stránky používají JavaScriptové moduly, takže je nejde otevřít dvojklikem (`file://`). Spusťte v této složce malý server:

```
python -m http.server 8000
```

Pak otevřete http://localhost:8000.

## Zveřejnění na GitHub Pages (zdarma)

1. Na https://github.com si založte účet a vytvořte nový **veřejný** repozitář, např. `nastrojarna`.
2. Nahrajte do něj obsah této složky. Buď přes web (**Add file → Upload files**, přetáhněte všechny soubory a složku `assets`), nebo přes git:
   ```
   git remote add origin https://github.com/VASE-JMENO/nastrojarna.git
   git push -u origin main
   ```
3. V repozitáři otevřete **Settings → Pages**. V části *Build and deployment* zvolte **Deploy from a branch**, větev `main` a složku `/ (root)`, a klikněte na **Save**.
4. Za minutu až dvě bude web na adrese `https://VASE-JMENO.github.io/nastrojarna/`.

### Vlastní doména (doporučeno kvůli reklamě)

AdSense schvaluje weby na vlastní doméně mnohem snáz než na adrese `github.io`. Doménu `.cz` koupíte zhruba za 200–300 Kč ročně.

1. V **Settings → Pages → Custom domain** zadejte doménu, např. `www.nastrojarna.cz`.
2. U registrátora domény nastavte DNS záznam `CNAME` pro `www`, který bude ukazovat na `VASE-JMENO.github.io`.
3. Po ověření zaškrtněte **Enforce HTTPS**.

## Zapnutí reklamy (Google AdSense)

1. Doplňte své údaje do `soukromi.html` (provozovatel a kontaktní e-mail). AdSense vyžaduje zásady ochrany soukromí.
2. Zaregistrujte se na https://adsense.google.com a přidejte svůj web.
3. Do `assets/js/common.js` vložte své ID vydavatele:
   ```js
   export const ADSENSE_CLIENT = 'ca-pub-1234567890123456';
   ```
   Šedé rámečky „Místo pro reklamu“ se tím změní na skutečné reklamy. Bez dalšího nastavení se použijí automatické reklamy. Pokud v AdSense vytvoříte reklamní jednotky, vložte jejich ID do `AD_SLOTS` ve stejném souboru.
4. Do kořene webu přidejte soubor `ads.txt` s řádkem, který vám AdSense ukáže, např.:
   ```
   google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0
   ```
5. **Souhlas s cookies (EU):** v AdSense otevřete **Soukromí a zprávy → Evropské předpisy** a zapněte Googlem certifikovanou lištu pro souhlas (CMP). Je zdarma a nemusíte kvůli ní měnit kód.

## Licence

Nástroj pro odstranění pozadí používá knihovnu `@imgly/background-removal`, která má licenci **AGPL-3.0**. Proto musí být zdrojový kód webu veřejně dostupný. Veřejný repozitář na GitHubu to splňuje. Do repozitáře přidejte licenci AGPL-3.0: na GitHubu klikněte na **Add file → Create new file**, soubor pojmenujte `LICENSE` a vyberte šablonu **GNU Affero General Public License v3.0**.

Pokud byste kód nechtěli zveřejnit, smažte stránku `pozadi.html`, soubor `assets/js/bg.js` a odkazy na ně (v `index.html` a v seznamu `TOOLS` v `assets/js/common.js`).

## Kde co najdete

```
index.html, pdf.html, …   stránky nástrojů (text pro vyhledávače je přímo v nich)
assets/style.css          společný vzhled
assets/doc.css            šablony životopisu a faktury
assets/js/common.js       hlavička, patička, reklama, pomocné funkce
assets/js/qrlib.js        QR kódy a česká QR platba (převod čísla účtu na IBAN)
assets/js/*.js            logika jednotlivých nástrojů
```
