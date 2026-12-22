# Reddit Profile Unhider

[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/reddit-profile-unhider/apcnakinkkhopllilmienljcgmaaigld) · [Privacy](PRIVACY.md) · [Report an issue](https://github.com/souravas/reddit-profile-unhider/issues)

Read available public archive copies of Reddit posts and comments on profiles and in threads. This independent Chrome extension relies on [Arctic Shift](https://arctic-shift.photon-reddit.com/). Coverage and availability vary.

![Example of the profile archive panel](store-assets/screenshot-1-hero-1280x800.png)

## Using the extension

- On an English profile that says posts or comments are hidden, the extension automatically sends the username to Arctic Shift and displays available results below the notice. On old Reddit an empty listing triggers the lookup. This includes genuinely empty profiles.
- Select **Load older** for another batch of up to 100 results. Select a post title or a comment's community name to open its thread.
- In a thread, select **Reveal archived** next to a deleted or removed item to look it up by ID. The extension does not fetch thread content in bulk.
- In the toolbar popup, enter a username, `u/name` or a Reddit profile URL to open it in a new tab.

An archived copy may be outdated, blank or missing. While Arctic Shift is offline no new lookups can succeed. Retry later if the panel reports an outage.

## How it works

[The router](src/main.js) handles navigation on www, sh and old Reddit. [Profile detection](src/profile.js) watches for English notices during page hydration and reattaches the panel after content replacement. [Thread detection](src/thread.js) scans existing items once and checks changed items as replies load.

[The client](src/arctic-shift.js) shares concurrent requests and reuses up to 20 results per page for five minutes. [The service worker](src/background.js) calls the [Arctic Shift API](https://github.com/ArthurHeitmann/arctic_shift/blob/master/api/README.md) over HTTPS with credentials omitted. The only additional host permission is for that service. [DOM helpers](src/dom.js) render a limited Markdown subset without parsing archive HTML.

## Develop and test

Load this folder via **Developer mode → Load unpacked** in `chrome://extensions`. Refresh existing Reddit tabs after reloading the extension. No build step is required to use the checked-in files.

For development use Node.js 22.12+ and npm. All dependencies are for tests, artwork or packaging only.

```sh
npm ci
npx playwright install chromium --no-shell
npm test
npm run assets
npm run package
```

The Chromium tests run the unpacked extension in a temporary profile with synthetic Reddit pages and mocked archive responses. The image generator uses the same setup for screenshots. See [artwork sources](store-assets/ARTWORK.md).

Run `npm run check:archive` separately for a live check. It requests one public AutoModerator post and comment and checks their IDs without printing content. This step requires the archive to be online.

The package command creates a versioned ZIP under `dist/` from the current working files, with the manifest at its root. Only the runtime files and PNG icons are included. See the [publishing checklist and store copy](store-assets/LISTING.md).

Licensed under [GPLv3](LICENSE).
