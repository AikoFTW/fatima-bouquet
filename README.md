# A gift for Fatna

A wrapped gift box that opens in the browser. The lid flies off, golden words spell her name, and they turn into a 3D bouquet of roses with Arabic love words printed on every petal.

![Preview](public/img/preview.jpg)

- **Tap the box** to open it
- **Tap a rose** and the camera glides in to read its own message (16 roses, 16 messages)
- **Drag** to turn the bouquet, **pinch or scroll** to read the petals

## Run it

```bash
npm install
npm start               # http://localhost:3334
```

`npm run dev` restarts on changes, and `npm test` checks the server.
`npm run build` writes `dist/bouquet.html`, the whole gift in one file.

## Change the words

Everything she reads is in `config.js`: her name, the card, the message inside each rose, and the words on the petals. These can also be set as environment variables: `NAME`, `FROM`, `MESSAGE`, `WORDS` (separated by commas), `PORT` (3334) and `HOST`.

## How it's put together

- `server.js`, `config.js`: Express and the words
- `views/`: EJS templates
- `public/js/geometry.js`: the shapes of the roses, wrapping and gift box
- `public/js/shaders.js`: lighting and materials, in WebGL 2
- `public/js/main.js`: the opening sequence (a [GSAP](https://gsap.com) timeline), camera and touch

All the movement of petals and words is worked out on the graphics chip. If a phone falls behind, the page lowers its resolution slightly to keep the motion smooth.

No database. Fonts: El Messiri and Aref Ruqaa (SIL Open Font License, texts in `public/fonts`).
