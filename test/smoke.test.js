'use strict';
const assert = require('assert');
process.env.NAME = 'A</script><b>';
const app = require('../server');
const server = app.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const page = await fetch(base + '/');
    const html = await page.text();
    assert.strictEqual(page.status, 200);
    assert(!html.includes('A</script>'), 'the name is escaped');
    const data = JSON.parse(html.match(/id="gift">(.*?)<\/script>/s)[1]);
    assert.strictEqual(data.name, 'A</script><b>');
    for (const f of ['css/style.css', 'js/main.js', 'js/geometry.js', 'js/shaders.js', 'vendor/gsap.min.js', 'fonts/el-messiri-arabic-700-normal.woff2', 'img/preview.jpg'])
      assert.strictEqual((await fetch(`${base}/${f}`)).status, 200, f);
    assert.strictEqual((await fetch(base + '/health')).status, 200);
    assert.strictEqual((await fetch(base + '/nope')).status, 404);
    console.log('All good.');
  } catch (e) { console.error(e); process.exitCode = 1; } finally { server.close(); }
});
