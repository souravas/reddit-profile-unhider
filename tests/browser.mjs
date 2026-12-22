import { chromium } from "playwright";
import { resolve } from "node:path";

// Run the unpacked extension in a disposable Chrome profile. Serve synthetic
// Reddit pages locally and replace fetch only in the extension service worker.
export async function launch(root = ".") {
  const folder = resolve(root);
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium", headless: true, deviceScaleFactor: 2, locale: "en-US", timezoneId: "UTC",
    args: ["--disable-extensions-except=" + folder, "--load-extension=" + folder],
  });
  context.setDefaultTimeout(5000);
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const popup = new URL("popup.html", worker.url()).href;
  await worker.evaluate(() => {
    self.fetch = async (url, options) => {
      const { pathname, searchParams } = new URL(url);
      self.calls.push({ pathname, params: Object.fromEntries(searchParams),
        credentials: options.credentials, cache: options.cache });
      const response = self.replies[pathname]?.shift();
      if (!response) throw new Error("Unexpected request: " + pathname);
      return Response.json(response.json ?? { data: response.data }, { status: response.status || 200 });
    };
  });
  const page = context.pages()[0];
  let html = "";
  await context.route("https://**/*", route =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><meta charset=utf-8>" + html }));
  async function visit(path, markup, replies = {}, host = "www") {
    html = markup;
    await worker.evaluate(data => { self.calls = []; self.replies = data; }, replies);
    await page.goto("https://" + host + ".reddit.com" + path);
  }
  return { context, page, popup, visit, calls: () => worker.evaluate(() => self.calls) };
}
