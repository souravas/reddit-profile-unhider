# Reddit Profile Unhider privacy policy

Updated December 22, 2026

Reddit Profile Unhider displays publicly archived Reddit content. The extension developer runs no collection server and receives no lookup history. The extension talks directly to Reddit and the independent Arctic Shift archive.

## What happens on Reddit

- The extension runs on www.reddit.com, sh.reddit.com and old.reddit.com. It checks the current page path and relevant page text and markup locally to find hidden profile notices or missing thread items.
- On a hidden profile, the extension automatically sends the viewed username to [Arctic Shift](https://arctic-shift.photon-reddit.com/) over HTTPS. On old Reddit an empty profile listing can also trigger this lookup, even for a user with no activity.
- In a thread, clicking **Reveal archived** sends the selected post or comment ID to Arctic Shift. Simply reading a thread does not request archived items.
- Requests include query options such as the requested fields, page size, sort order and, for older results, a timestamp. The extension does not send the full page, browsing history, authentication details or cookies to Arctic Shift. A username or item ID can reveal which profile or discussion you are viewing. As with other web requests, the service can see network information such as your IP address.
- The toolbar form extracts a username locally and opens the corresponding Reddit profile in a new tab. Reddit receives that visit as usual. A profile lookup can then occur as described above.

## Use and retention

The extension uses the returned authors, text, dates, scores, links and community names to display the archive in the Reddit page. Like other page content, inserted results are visible to scripts on that page. Archive text is rendered locally. Following a link visits its destination.

The extension uses a limited in-memory cache per page. In version 0.6.0 it holds up to 20 requests, reuses results for up to five minutes and drops expired entries on access or eviction. Displayed results can remain until the page changes. Closing the tab clears its in-memory data. The extension does not maintain a persistent history or save popup entries to extension storage. Browser history and the external services' own records are outside the extension's control.

There are no analytics, advertising, data sales or unrelated uses. Data is used only to provide the features above. The developer cannot delete records held by Reddit or Arctic Shift. Contact the relevant service about its records.

## Access and contact

The only additional host permission is for Arctic Shift. The extension requests no cookies, tabs, history or storage permissions. You can manage site access or disable the extension in Chrome.

For questions, contact souravas007@gmail.com. Changes to these practices will be reflected here and in the store listing.
