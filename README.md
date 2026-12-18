# Islamic Center of Aubrey website

Mobile-first site for aubreymasjid.org, built with Astro and served by a Cloudflare Worker.

- `src/content/` page content exported from the old WordPress site (edit these Markdown files)
- `src/data/site.json` contact details, Jumuah times, social links
- `src/data/prayer-times.sample.json` sample prayer times until the Masjidal feed is connected

```
npm install
npm run build      # outputs dist/
npx wrangler deploy
```
