import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist', 'app');

const requiredFiles = ['robots.txt', 'sitemap.xml', 'og-image.png', 'favicon.ico', 'icon-512.png', 'site.webmanifest', 'index.html'];
const missing = requiredFiles.filter((name) => !existsSync(join(dist, name)));
if (missing.length) {
  console.error(`seo-static-smoke: missing in dist/app: ${missing.join(', ')}`);
  console.error('Run `npm run build` first.');
  process.exit(1);
}

const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
if (!robots.includes('Sitemap: https://lardermind.com/sitemap.xml')) {
  console.error('seo-static-smoke: robots.txt missing sitemap directive');
  process.exit(1);
}

const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const requiredLocs = [
  'https://lardermind.com/',
  'https://lardermind.com/legal/privacy-policy.html',
  'https://lardermind.com/legal/terms-of-service.html',
  'https://lardermind.com/leftovers/chicken-black-bean-rice',
];
for (const loc of requiredLocs) {
  if (!sitemap.includes(`<loc>${loc}</loc>`)) {
    console.error(`seo-static-smoke: sitemap missing ${loc}`);
    process.exit(1);
  }
}

const indexHtml = readFileSync(join(dist, 'index.html'), 'utf8');
const headNeedles = [
  'name="description"',
  'rel="canonical"',
  'property="og:image"',
  'name="twitter:card"',
  'application/ld+json',
  'https://lardermind.com/og-image.png',
];
for (const needle of headNeedles) {
  if (!indexHtml.includes(needle)) {
    console.error(`seo-static-smoke: index.html missing ${needle}`);
    process.exit(1);
  }
}

// Static SEO recipe page: served as a real file (Pages Pretty URLs map
// /leftovers/chicken-black-bean-rice -> .html), never the SPA fallback.
const recipePath = join(dist, 'leftovers', 'chicken-black-bean-rice.html');
if (!existsSync(recipePath)) {
  console.error('seo-static-smoke: missing leftovers/chicken-black-bean-rice.html');
  process.exit(1);
}
const recipe = readFileSync(recipePath, 'utf8');
for (const needle of [
  '<link rel="canonical" href="https://lardermind.com/leftovers/chicken-black-bean-rice"',
  '"@type": "Recipe"',
  'href="https://lardermind.com/app/"',
  '<h2>Ingredients</h2>',
  '<h2>Instructions</h2>',
]) {
  if (!recipe.includes(needle)) {
    console.error(`seo-static-smoke: recipe page missing ${needle}`);
    process.exit(1);
  }
}
for (const m of recipe.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
if (!indexHtml.includes('href="/leftovers/chicken-black-bean-rice"')) {
  console.error('seo-static-smoke: index.html missing link to recipe page');
  process.exit(1);
}

console.log('seo-static-smoke: ok');
