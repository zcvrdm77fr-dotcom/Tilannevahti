# Tilannevahti

[Avaa Suomen tapahtumakartta](https://zcvrdm77fr-dotcom.github.io/Tilannevahti/)

Kartalla voi selata poliisin tiedotteita, liikenteen häiriöitä ja aiempia droonitapauksia. Valitse paikkakunta tai käytä 50 kilometrin lähialuehakua. Sijainti käsitellään vain selaimessa. Kirjanmerkit tallennetaan laitteelle.

Palvelu on epävirallinen. Kaikkia tilanteita ei julkaista verkossa. Poliisin tiedotteiden merkit on sijoitettu kunnan keskustaan. Ajankohta kertoo yleensä tiedotteen julkaisu- tai päivitysajan. Droonien arkistossa näkyy havaintopäivä, jos se on tiedossa. Tarkista tiedot aina alkuperäisestä lähteestä.

## Julkaisu

- `main` sisältää lähdekoodin, kartta-aineiston ja testit.
- `gh-pages` sisältää valmiin sivuston. GitHub Pages julkaisee sen haaran juuresta.
- `data/current.json` tarkoittaa data-haaran juuressa olevaa tiedotetiedostoa. GitHub Actions hakee päivitykset 15 minuutin välein ja tallentaa muuttuneet tiedot. Jos tiedot pysyvät samoina, aikaleima päivitetään noin tunnin välein. Ajastetut ajot voivat viivästyä.
- Sivusto tarkistaa julkaistut tiedot viiden minuutin välein ollessaan avoinna. Fintrafficin ajantasaiset liikennetiedotteet voi hakea myös suoraan selaimesta. Jos aineisto vanhenee tai haku epäonnistuu, sivulla näkyy ilmoitus. Ensimmäinen aineisto sisältyy julkaisuun yhteyskatkojen varalta.

## Kehitys

Käytä Node.js 24 -versiota. Suorita komennot projektin juuressa.

```sh
npm ci
npm run check
npm run dev
```

Komento `npm run refresh` päivittää paikallisen varakopion. Komento `npm run build` kokoaa julkaisun kansioon `dist`. Julkaise sen sisältö gh-pages-haaran juureen yhdessä .nojekyll-tiedoston kanssa.

## Aineistot

- [Poliisin uutiset](https://poliisi.fi/rss-syotteet). Otsikoista tunnistetaan kunta ja aihe. Valikoidut päivätyt yhteenvedot ovat tiedostossa lib/reports.json.
- [Fintraffic / digitraffic.fi](https://www.digitraffic.fi/tieliikenne/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fi). Tiedot on ryhmitelty ja tieosuuksien sijainteja yleistetty.
- [OpenFreeMap](https://openfreemap.org/), © [OpenMapTiles](https://openmaptiles.org/), © [OpenStreetMapin tekijät](https://www.openstreetmap.org/copyright). Yleiskartan vektoriruudut ja niiden lisenssi kuvataan [aineistotiedoissa](public/aineisto.txt).
- Tilastokeskus 2025 ja GeoNames, CC BY 4.0. Kuntakeskusten tietoja on yhdistelty ja pyöristetty.
