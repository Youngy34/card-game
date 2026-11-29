// node deck-health/app/build.mjs -> deck-health/app/dist/guardbreakers-branch-b-playtest.html (one self-contained page)
import fs from 'node:fs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const core = fs.readFileSync(path.join(dir, 'core.js'), 'utf8').replace(/^export /gm, '');
const app = fs.readFileSync(path.join(dir, 'app.js'), 'utf8').replace(/^import .*\n/m, '');
const css = fs.readFileSync(path.join(dir, 'styles.css'), 'utf8');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Guardbreakers Playtest: Branch B</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Barlow+Semi+Condensed:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>
${css}
</style>
</head>
<body>
<div id="app"><p style="padding:24px;font-family:system-ui,sans-serif;color:#c9beb9">Setting up the table…</p></div>
<script type="module">
{
${core}
${app}
}
</script>
</body>
</html>
`;
fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
const out = path.join(dir, 'dist', 'guardbreakers-branch-b-playtest.html');
fs.writeFileSync(out, html);
console.log(out, html.length, 'bytes');
