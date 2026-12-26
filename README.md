# Fatna's bouquet

A 3D bouquet of roses where every petal, leaf and ribbon is woven out of tiny words. The words drift in, spell her name in English and Arabic, then fly together and bloom.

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
| `NAME` | `Fatna` | The main word the roses are made of |
| `NAME_ALT` | `فاطنة` | The same name in another script |
| `FROM` | `Adam` | Signature under the message |
| `MESSAGE` | `My heart stayed in Morocco with you. Look closely, every petal is you.` | |
| `WORDS` | `حبيبتي,كنبغيك,توحشتك,قلبي معاك,my love,habibti,I miss you,Morocco,my heart stayed with you,until I see you again` | Extra words, separated by commas |
| `COLOR` | `red` | `red`, `pink`, `white` or `peach` |

## How it's put together

- `server.js`, `config.js`: Express and the settings from `.env`
- `views/`: EJS templates
- `public/js/geometry.js`: the shapes, and the lines of words laid along them
- `public/js/shaders.js`: lighting and movement, in WebGL 2
- `public/js/main.js`: camera, touch, colours and the timeline

No database and no front-end libraries. The font is [Aref Ruqaa](https://github.com/aliftype/aref-ruqaa) (SIL Open Font License, in `public/fonts/OFL.txt`).
