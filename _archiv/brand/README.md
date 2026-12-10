# Brand čtvrtečka.

Stránka `brand/index.html` je veřejný brand manuál (ctvrtecka.com/brand/). Tady je postup, jak z šablon udělat nové obrázky.

## Struktura

- `files/` hotové soubory ke stažení (loga, PDF vizitky, PNG na sítě)
- `vizitka/` šablona vizitky. `?mode=screen` je náhled, `?mode=print` tisková data se šedou tečkou, `?mode=foil` maska fólie
- `social/` šablony příspěvků. Každá je jedna HTML stránka s pevnou velikostí
- `../tools/export.mjs` vyrenderuje šablony do `files/`

## Nový příspěvek

1. Zkopírujte třeba `social/post-hmyz.html` jako `social/post-neco.html` a přepište text a obrázek.
2. Přidejte řádek do pole `SOCIAL` v `tools/export.mjs`:
   `['post-neco.html', 1080, 1350, 'post-neco.png'],`
3. Spusťte export (níže). PNG se uloží do `files/`, zmenšený JPG do `files/nahledy/`.

Šablonu si můžete prohlédnout i v prohlížeči. Stačí spustit lokální server v kořeni repozitáře (`python3 -m http.server`) a otevřít `http://localhost:8000/brand/social/post-neco.html`.

Chromová kapka je ve WebGL. Atribut `data-time` na `<canvas>` vybírá okamžik animace, tedy tvar kapky (hezké jsou třeba 3.6 a 6.6).

## Export

Potřebujete Node.js 18 nebo novější.

```sh
npm install
npx playwright install chromium
npm run export            # všechno
node tools/export.mjs vizitka
node tools/export.mjs social
```

## Vizitka do tisku

- `vizitka-tisk.pdf`: 2 strany 94 × 54 mm (90 × 50 mm + 2 mm spadávka), tečka a velký kruh jsou šedé #8B8E9B.
- `vizitka-folie.pdf`: stejný formát, černá místa jsou holografická fólie.
- PDF je v RGB. Převod do CMYK nechte na tiskárně, nebo ho udělejte v Illustratoru.
