# Safe Lock Check

Live website: [Safe Lock Check](https://peterkuo.github.io/safe-lock-check/) · [More apps by TaiOne](https://peterkuo.github.io/webApps/)

A calm, high-contrast offline checklist designed for seniors living alone or with mild forgetfulness before leaving home or going to bed. Confirm key safety items—gas stove, front door lock, rice cooker/kettle, and keys/transit card—with large tap targets, automatic confirmation timestamps, and optional local-only reassuring photos.

## Features

- **3–5 large safety cards**: Tap any item to confirm; it turns calm deep green and stamps the exact confirmation time (e.g., `Just now 08:42 confirmed`).
- **Local-only reassuring photos**: Tap **Photo** to take a quick snapshot using your device camera (`<input type="file" accept="image/*" capture="environment">`). Images are compressed to ≤ 800 px and stored **only inside this browser's IndexedDB**—never saved to your phone's photo album and never uploaded.
- **Automatic midnight reset**: Yesterday's checkmarks and temporary photos are cleared automatically after midnight so old records are never confused with today's.
- **Safe manual reset & family customization**: **Reset today** requires a two-step confirmation dialog. Open **?** to edit, add, or remove items (3–5 items).

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/safe-lock-check/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input, checklist items, and photos. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy; use **? → Check for updates and install** in the installed app to upgrade it. Both modes work offline using their last complete copy.

With the page focused, use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a standalone single-file copy (`offline.html`). That file keeps a fixed version and works even from `file://`.

For iPhone and iPad, use Safari's Share menu and **Add to Home Screen**. For Android phones and tablets, open Chrome's menu and choose **Install** or **Add to Home screen**.

Automatic uses the browser's primary language or English if unsupported. Choose from 18 languages in **?**.

## Version history

Open **?** and expand **Version history** while online to open or download older releases with isolated storage.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
