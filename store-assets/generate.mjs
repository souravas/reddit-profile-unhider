import "../scripts/icons.mjs";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { launch } from "../tests/browser.mjs";

const data = (path, mime) => "data:" + mime + ";base64," + readFileSync(path).toString("base64");
const landscape = data("store-assets/landscape.png", "image/png");
const icon = data("icons/icon.svg", "image/svg+xml");
const font = name => data(`node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`, "font/woff2");
const css = `
  @font-face {font-family:dm;src:url(${font("dm-sans")});font-weight:100 900}
  @font-face {font-family:fr;src:url(${font("fraunces")});font-weight:100 900}
  body {margin:0;height:100vh;overflow:hidden;background:#281934;color:#281934;font:500 27px/1.4 dm}
  .sunset {background:url(${landscape}) 72% center/cover no-repeat}
  .cream {background:#fff2e3}
  .night {color:#fff2e3;background:#291833}
  .lilac {background:#e1d6ff}
  .brand {display:flex;align-items:center;gap:14px;font:760 25px dm;letter-spacing:-.9px}
  .brand img {width:46px}
  h1 {font:640 78px/.99 fr;letter-spacing:-3.6px;margin:0}
  p {margin:26px 0 0;max-width:410px;letter-spacing:-.6px}
  .copy {position:absolute;top:50%;left:74px;transform:translateY(-50%)}
  .copy .brand {margin-bottom:54px}
  .shot {position:absolute;display:block;box-shadow:0 22px 50px #24062e33,0 3px 7px #24062e14;border-radius:28px}
  .side {right:72px;top:50%;transform:translateY(-50%)}
  .center {left:50%;transform:translateX(-50%)}
  .strip {position:absolute;bottom:0;left:0;width:100%;height:200px;background:url(${landscape}) center bottom/cover}
  .sample {position:absolute;bottom:28px;right:55px;font:550 17px dm;opacity:.8}
  .promo {position:absolute;display:flex;align-items:center;gap:30px;left:85px;top:65px}
  .promo img {width:150px}
  .promo h1 {font-size:84px;letter-spacing:-4px}
  .small .promo {left:23px;top:30px;gap:11px}
  .small .promo img {width:56px}
  .small {background-position:57% center}
  .small h1 {font-size:31px;letter-spacing:-1.45px}
`;
const brand = `<div class="brand"><img src="${icon}">Reddit Profile Unhider</div>`;
const promo = `<div class="promo"><img src="${icon}"><h1>Reddit Profile<br>Unhider</h1></div>`;

const { context, page, visit, popup } = await launch();
const canvas = await context.newPage();

async function render(name, theme, content, width = 1280, height = 800) {
  await canvas.setViewportSize({width, height});
  await canvas.setContent(`<!doctype html><style>${css}</style><body class="${theme}">${content}</body>`);
  await canvas.evaluate(() => document.fonts.ready);
  const png = await canvas.screenshot();
  await sharp(png).resize(width, height).removeAlpha().png({compressionLevel:9})
    .toFile(`store-assets/${name}-${width}x${height}.png`);
}

async function capture(selector, width, style, position = "side") {
  const png = await page.locator(selector).screenshot({omitBackground:true});
  return `<img class="shot ${position}" style="width:${width}px;${style}" src="data:image/png;base64,${png.toString("base64")}">`;
}

const posts = [
  {title:"A quiet sunrise on the north ridge", subreddit:"hiking", score:87,
    selftext:"We made it to the lookout just as the fog lifted. For ten minutes, the whole valley turned gold."},
  {title:"What’s your favorite lens for a long hike?", subreddit:"photography", score:34,
    selftext:"I’m packing one camera and one lens for a week in the mountains."},
  {title:"My first roll of film from the trail", subreddit:"analog", score:19},
];
const comments = [
  {subreddit:"camping", score:26, body:"Try the little campsite by the river. You can hear the water from your tent."},
  {subreddit:"photography", score:18, body:"I used a 35mm prime for the whole trip. Small enough to keep in a jacket pocket."},
  {subreddit:"hiking", score:9, body:"The last mile is steep, but the view at the top is worth it."},
];

async function profile(kind, items, width, dark = false) {
  await page.emulateMedia({colorScheme:dark ? "dark" : "light"});
  const data = items.map((item,i) => ({...item, id:String(i), created_utc:1780473600 - 95040*i, link_id:"t3_abc"}));
  await visit("/user/cedartrail/", `<style>body{margin:0;width:${width}px;background:transparent}</style>
    <main>u/cedartrail likes to keep their ${kind} hidden</main>`, {
    ["/api/" + kind + "/search"]: [{data}],
  });
  await page.waitForSelector(".ru-item");
}

try {
  await render("promo-small", "sunset small", promo, 440, 280);
  await render("promo-marquee", "sunset", promo, 1400, 560);

  await profile("posts", posts, 630);
  await render("screenshot-1-hero", "sunset", `
    <div style="position:absolute;left:72px;top:48px">${brand}
      <h1 style="margin-top:24px;font-size:71px">Read hidden posts</h1>
    </div>
    ${await capture(".ru-panel", 936, "top:225px", "center")}
    <div class="sample" style="color:white">Example profile</div>`);

  await visit("/r/hiking/comments/abc/", `<style>
    body{margin:0;width:400px;font:14px system-ui;color:#302634}
    main{padding:22px;background:white;border-radius:18px}
    h2{font-size:19px;letter-spacing:-.5px;margin:7px 0 18px}
    shreddit-comment{display:block;border-top:1px solid #e7dfe6;padding:14px 0 2px}
    small{color:#675c6c;font-size:12px}
    .md{color:#756a77;margin:6px 0}
  </style><main><b>r/hiking</b><h2>Where did you stop for sunrise?</h2>
  <shreddit-comment thingid="t1_abc"><small>u/[deleted] · 2 days ago</small><div class="md">[deleted]</div></shreddit-comment>
  <shreddit-comment thingid="t1_def"><small>u/[deleted] · 1 day ago</small><div class="md">[removed]</div></shreddit-comment></main>`, {
    "/api/comments/ids": [{data:[{body:"We took the east trail to the first bend. There’s a small clearing with a perfect view of the ridge.", author:"cedartrail", created_utc:1780473600}]}],
  });
  await page.locator(".ru-reveal").first().click();
  await page.waitForSelector(".ru-restored");
  await render("screenshot-2-thread", "night", `
    <div class="copy">${brand}<h1>Find the<br>missing<br><span style="color:#ffad89">reply.</span></h1>
    <p>Click <b>Reveal archived</b> to check for a saved copy of a deleted or removed comment.</p></div>
    ${await capture("main", 632, "")}<div class="sample">Example thread</div>`);

  await profile("comments", comments, 540, true);
  await render("screenshot-3-comments", "lilac", `
    <div class="copy">${brand}<h1 style="font-size:70px">Hidden<br>comments,<br>in place.</h1>
    <p>Read archived comments right on the profile. Select a community name to open the original thread.</p></div>
    ${await capture(".ru-panel", 680, "right:54px")}<div class="sample">Example profile</div>`);

  await page.emulateMedia({colorScheme:"light"});
  await page.goto(popup);
  await page.fill("input", "u/cedartrail");
  await page.locator("input").blur();
  await render("screenshot-4-popup", "cream", `
    <div class="strip"></div>
    <div class="copy" style="top:40%">${brand}<h1>Jump to<br>a profile.</h1>
    <p>Enter a username or paste a Reddit profile link in the toolbar popup.</p></div>
    ${await capture("body", 560, "top:50%;right:95px")}`);

  await profile("posts", Array.from({length:100}, (_,i) => posts[(i+2)%3]), 500);
  // Stabilize the height of off-screen rows before cropping the end of the list.
  await page.addStyleTag({content: ".ru-panel .ru-item {content-visibility:visible}"});
  await page.locator(".ru-load-more").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const start = await page.locator(".ru-item").nth(97).boundingBox();
  const end = await page.locator(".ru-panel").boundingBox();
  const viewport = await page.screenshot({omitBackground:true});
  const png = await sharp(viewport).extract({
    left: 0, top: Math.round(start.y * 2), width: Math.round(end.width * 2),
    height: Math.round((end.y + end.height - start.y) * 2),
  }).png().toBuffer();
  await render("screenshot-5-pagination", "night", `
    <div class="strip" style="height:255px"></div>
    <div class="copy" style="top:36%">${brand}<h1>Go further<br>back.</h1>
    <p>Load older posts or comments in batches of up to 100 items.</p></div>
    <img class="shot side" style="width:636px;top:45%" src="data:image/png;base64,${png.toString("base64")}">
    <div class="sample">Example profile</div>`);
} finally {
  await context.close();
}
