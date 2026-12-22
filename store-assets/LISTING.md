# Chrome Web Store update · 0.6.0

Use the [existing dashboard item](https://chrome.google.com/webstore/devconsole) for [Reddit Profile Unhider](https://chromewebstore.google.com/detail/reddit-profile-unhider/apcnakinkkhopllilmienljcgmaaigld). Its ID is `apcnakinkkhopllilmienljcgmaaigld`.

## Before submitting

On December 22, 2026, Arctic Shift reported an outage and its endpoints returned HTTP 500. Hold submission until `npm run check:archive` passes for both posts and comments. Verify the packaged extension on a current English hidden profile, a thread with a removed item, and old Reddit. Check that a successful lookup renders content, not just a button. Check the [service homepage](https://arctic-shift.photon-reddit.com/) if errors persist.

## Package and listing

| Dashboard field | Value |
| --- | --- |
| Package | `dist/reddit-profile-unhider-0.6.0.zip` from `npm run package` |
| Name | Reddit Profile Unhider |
| Summary | View archived Reddit posts and comments on hidden profiles. Check removed or deleted items in threads with one click. |
| Detailed description | Paste [description.txt](description.txt) |
| Language | English |
| Category | Social Networking |
| Homepage | https://github.com/souravas/reddit-profile-unhider |
| Support | https://github.com/souravas/reddit-profile-unhider/issues |
| Privacy policy | https://github.com/souravas/reddit-profile-unhider/blob/main/PRIVACY.md |

### What's new

Profile and thread updates now process less page content. Archive requests fetch fewer fields. The refreshed popup accepts profile links, and the new panel distinguishes empty results from service outages. Retry failed requests without reloading Reddit. No new permissions.

## Upload images separately

Use [icon128.png](../icons/icon128.png) for the store icon. The [small tile](promo-small-440x280.png) and [marquee](promo-marquee-1400x560.png) are promotional images. Replace the old screenshots in this order. Each is a 1280 × 800 RGB PNG.

1. [Hidden profile posts](screenshot-1-hero-1280x800.png)
2. [Deleted and removed replies](screenshot-2-thread-1280x800.png)
3. [Archived comments in dark mode](screenshot-3-comments-1280x800.png)
4. [Toolbar lookup](screenshot-4-popup-1280x800.png)
5. [Older results](screenshot-5-pagination-1280x800.png)

Screenshots use the unpacked extension with fictional Reddit fixtures and simulated API responses. The landscape is source artwork, not an upload. See [Chrome's image guidance](https://developer.chrome.com/docs/webstore/images).

## Privacy practices

**Single purpose**

Display available public archive copies of Reddit posts and comments in their original profile or thread context.

**Host access justification**

The content scripts run on www.reddit.com, sh.reddit.com and old.reddit.com to identify hidden profile notices, empty legacy listings and removed items, and to display results inline. The service worker needs https://arctic-shift.photon-reddit.com/* to request archived posts and comments by public username or item ID. No other sites are queried for archive data.

**Remote code**

No. All executable code is packaged with the extension. Arctic Shift provides JSON data only. The extension creates DOM nodes locally and does not execute response content.

**Data use review**

Review the existing declaration before certifying it. The developer receives no telemetry. The extension does handle information to perform its lookups. Using [Chrome's user data guidance](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) and [dashboard instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), review these categories against the current form.

- **Personally identifiable information** covers public Reddit usernames, including a username entered in the popup or viewed on a profile.
- **Web history** covers the current profile or item identified by the lookup. The extension does not read the browser's history database.
- **Website content** covers the notices and IDs read locally and the archived content displayed on Reddit.
- The extension has no analytics, advertising, sale of user data, credit decisions or use outside its stated purpose. The publisher must confirm the dashboard certifications.

**Reviewer instructions**

No separate sign-in is required. Open the toolbar popup and enter a public username. On an English profile with a hidden posts or comments notice, look for an archive panel below it. On old Reddit use an empty profile listing. In a thread click Reveal archived next to a deleted or removed item. Coverage varies by item. The extension reports empty, rate-limited and unavailable results separately.
