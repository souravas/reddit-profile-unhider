import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch } from "./browser.mjs";

let context, page, visit, calls, popup;
before(async () => { ({ context, page, visit, calls, popup } = await launch(process.env.EXTENSION_DIR)); });
after(async () => context?.close());

test("hidden posts, overlap pagination, safe markdown and hide/show", async () => {
  const posts = Array.from({length: 100}, (_, i) => ({
    id: String(i), title: "Post " + i, created_utc: 1900 - i, subreddit: "demo",
    selftext: "**Hi** <img src=x> [ok](/r/demo) [bad](javascript:evil)", url: "javascript:evil",
  }));
  await visit("/user/tester/", "<main>u/tester likes to keep their posts hidden</main>", {
    "/api/posts/search": [{ data: posts }, { data: [posts[99], { id: "new", title: "Earlier" }] }],
  });
  await page.waitForSelector(".ru-item");
  assert.equal(await page.locator(".ru-item").count(), 100);
  assert.equal(await page.locator(".ru-item img, .ru-item a[href^='javascript']").count(), 0);
  assert.equal(await page.locator(".ru-item strong").first().textContent(), "Hi");
  await page.click(".ru-panel__toggle");
  assert.equal(await page.locator(".ru-list").isVisible(), false);
  await page.click(".ru-panel__toggle");
  await page.click(".ru-load-more");
  await page.getByText("Earlier", {exact:true}).waitFor();
  assert.equal(await page.locator(".ru-item").count(), 101);
  const requests = await calls();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].params.before, "1802");
  assert.equal(requests[0].params.author, "tester");
  assert.match(requests[0].params.fields, /selftext/);
  assert.equal(requests[0].credentials, "omit");
  assert.equal(requests[0].cache, "no-store");
});

test("SPA navigation ignores unrelated text, stale notices and private tabs", async () => {
  await visit("/user/first/", '<main><div class="md">likes to keep their posts hidden</div></main>', {
    "/api/comments/search": [{data: []}],
  }, "sh");
  await page.evaluate(() => {
    document.querySelector("main").textContent = "u/first likes to keep their posts hidden";
    history.pushState({}, "", "/user/second/comments/");
  });
  await page.waitForTimeout(600);
  assert.deepEqual(await calls(), []);
  await page.evaluate(() => document.querySelector("main").firstChild.data =
    "u/second likes to keep their comments hidden");
  await page.waitForSelector(".ru-empty");
  assert.equal((await calls())[0].params.author, "second");
  await page.evaluate(() => history.pushState({}, "", "/user/second/saved/"));
  await page.waitForSelector(".ru-panel", {state: "detached"});
  assert.equal((await calls()).length, 1);
});

test("archive outage and malformed data offer retry, empty success is distinct", async () => {
  await visit("/user/tester/comments/", '<div id="noresults">No results</div>', {
    "/api/comments/search": [{status:500}, {json:{data:null}}, {data:[]}],
  }, "old");
  await page.getByText(/unavailable/).waitFor();
  await page.getByText("Retry").click();
  await page.getByText(/unexpected response/).waitFor();
  await page.getByText("Retry").click();
  await page.getByText(/Archive has no comments/).waitFor();
  assert.equal((await calls()).length, 3);
});

test("nested and late replies, click only, cache reuse and thread exit", async () => {
  await visit("/r/demo/comments/abc/topic/", `
    <shreddit-comment thingid="t1_parent"><div class="md">[removed] is a placeholder</div>
      <shreddit-comment thingid="t1_reply"><div class="md">[removed]</div></shreddit-comment>
    </shreddit-comment>`, {
    "/api/comments/ids": [{data: [{id:"reply", author:"demo", body:"Original reply"}]}],
  });
  await page.waitForSelector(".ru-reveal");
  assert.equal(await page.locator(".ru-reveal").count(), 1);
  assert.deepEqual(await calls(), []);
  await page.click(".ru-reveal");
  await page.waitForSelector(".ru-restored__body");
  await page.evaluate(() => {
    document.querySelector("[thingid=t1_reply]").innerHTML = '<div class="md">[deleted]</div>';
  });
  await page.click(".ru-reveal");
  await page.waitForSelector(".ru-restored__body");
  assert.equal((await calls()).length, 1);
  assert.equal((await calls())[0].params.ids, "reply");
  await page.evaluate(() => {
    history.pushState({}, "", "/");
    document.body.innerHTML = '<shreddit-comment thingid="t1_other"><div class="md">[removed]</div></shreddit-comment>';
  });
  await page.waitForTimeout(400);
  assert.equal(await page.locator(".ru-reveal").count(), 0);
});

test("old Reddit thread supports link posts and deleted comments", async () => {
  const item = (type, id) => '<div class="thing ' + type + '" data-fullname="' + id +
    '"><div class="entry"><div class="usertext-body"><div class="md">[removed]</div></div></div></div>';
  await visit("/comments/abc/", '<div id="siteTable">' + item("link","t3_abc") +
    '</div><div class="commentarea">' + item("comment","t1_def") + '</div>', {
    "/api/posts/ids": [{data:[{url:"https://example.com/"}]}],
    "/api/comments/ids": [{data:[]}],
  }, "old");
  await page.click("#siteTable .ru-reveal");
  await page.click(".commentarea .ru-reveal");
  await page.getByText("Not in the archive.").waitFor();
  assert.equal(await page.getAttribute(".ru-restored__url", "href"), "https://example.com/");
});

test("profile reattaches to replaced notices without refetching", async () => {
  const notice = "<main><p>u/demo likes to keep their posts and comments hidden</p></main>";
  await visit("/user/demo/", notice, {
    "/api/posts/search": [{data:[]}], "/api/comments/search": [{data:[]}],
  });
  await page.locator(".ru-empty").nth(1).waitFor();
  await page.evaluate(html => { document.body.innerHTML = html; }, notice);
  await page.locator(".ru-empty").nth(1).waitFor();
  assert.equal((await calls()).length, 2);
  assert.equal(await page.locator(".ru-panel").count(), 1);
});

test("hydrated post, scripted clicks, rate limit and retry", async () => {
  await visit("/user/demo/comments/abc/", '<shreddit-post id="t3_abc"></shreddit-post>', {
    "/api/posts/ids": [{status:429}, {data:[{id:"abc", selftext:"A saved post"}]}],
  });
  await page.evaluate(() => {
    document.querySelector("shreddit-post").innerHTML = '<div slot="text-body"><div class="md">[removed]</div></div>';
  });
  await page.waitForSelector(".ru-reveal");
  await page.evaluate(() => document.querySelector(".ru-reveal").click());
  assert.deepEqual(await calls(), []);
  await page.click(".ru-reveal");
  await page.getByText(/busy/).waitFor();
  await page.click(".ru-reveal");
  await page.getByText("A saved post").waitFor();
  assert.equal(await page.locator(".ru-restored").count(), 1);
});

test("popup validates input and opens only a canonical Reddit URL", async () => {
  await page.goto(popup);
  await page.fill("input", "https://example.com/user/demo/");
  await page.click("button");
  await page.waitForSelector("#error");
  await page.fill("input", "https://old.reddit.com/user/demo-name/?share_id=example");
  const opened = context.waitForEvent("page");
  await page.click("button");
  const tab = await opened;
  await tab.waitForURL("https://www.reddit.com/user/demo-name/");
});
