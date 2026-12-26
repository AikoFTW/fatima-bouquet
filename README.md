# Fatna's bouquet

A 3D bouquet of roses where every petal, leaf and ribbon is woven out of tiny Arabic love words. The words drift in, spell her name in English and Arabic, then fly together and bloom.

![Preview](public/img/preview.jpg)

- **Drag** to turn it, **pinch or scroll** to get close enough to read the petals
- **Tap a rose** and its words scatter, then gather themselves again
- **Four colours**, and a button that turns the roses back into her name

## Run it

```bash
npm install
cp .env.example .env    # optional: the defaults already work
npm start               # http://localhost:3334
```

`npm run dev` restarts on changes, and `npm test` checks the server.
`npm run build` writes `dist/bouquet.html`, the whole page in one file.

## Make it yours

| Variable | Default | |
|---|---|---|
| `PORT` | `3334` | Port to listen on |
| `HOST` | `0.0.0.0` | Use `127.0.0.1` behind a reverse proxy |
| `NAME` | `Fatna` | Shown when the words spell the name |
| `NAME_ALT` | `فاطنة` | Her name in Arabic, woven through the petals |
| `FROM` | `آدم` | Signature under the message |
| `MESSAGE` | `قلبي بقى معاك فالمغرب. قربي وشوفي، كل وردة فيها حبي ليك.` | |
| `WORDS` | `حبيبتي,كنبغيك,أحبك,روحي,قلبي,حياتي,عمري,نور عيني,قمري,وردتي,أميرتي,ملكتي,جميلتي,غزالتي,عسل,حنونة,زوينة,الغالية,ابتسامتك,ضحكتك الحلوة,أجمل عيون,أحلى زوجة,أنت سعادتي,توحشتك,قلبي معاك,معك دائما` | Love words on the petals, separated by commas |
| `COLOR` | `red` | `red`, `pink`, `white` or `peach` |

## How it's put together

- `server.js`, `config.js`: Express and the settings from `.env`
- `views/`: EJS templates
- `public/js/geometry.js`: the shapes, and the lines of words laid along them
- `public/js/shaders.js`: lighting and movement, in WebGL 2
- `public/js/main.js`: camera, touch, colours and the timeline

No database and no front-end libraries. The font is [Aref Ruqaa](https://github.com/aliftype/aref-ruqaa) (SIL Open Font License, in `public/fonts/OFL.txt`).
