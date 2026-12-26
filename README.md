# A rose for Fatna

A rose made only of small Arabic words, glowing on black. The words stream in, form a bud, and the bud opens. Each outer petal is written with one sentence: tap it, it leaves the rose, and she reads it. After the last petal there is a message in the heart of the rose.

![Preview](public/img/preview.jpg)

## Run it

```bash
npm install
npm start               # http://localhost:3334
```

`npm run dev` restarts on changes, `npm test` checks the server, and `npm run build` writes `dist/rose.html`, the whole page in one file.

## Change the words

Everything is in `config.js`: her name, the sentence on each petal, the message in the heart, and the words in the middle of the rose.

## How it's put together

- `server.js`: Express. Every script and style gets a fingerprint in its address, so a phone never mixes an old file with a new page
- `views/`: EJS templates
- `public/js/rose.js`: the shape of the rose, and the words laid along each petal
- `public/js/main.js`: drawing (WebGL 2), picking, and the [GSAP](https://gsap.com) animations

No database. `PORT` (3334) and `HOST` can be set in the environment. Font: Amiri (SIL Open Font License, `public/fonts/OFL-Amiri.txt`).
