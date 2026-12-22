"use strict";

(function () {
  const { el, formatDate, renderMarkdown, safeHref } = window.RU_Dom;
  const Arctic = window.RU_ArcticShift;

  const PANEL_ID = "ru-profile-panel";
  const NOTICE = /likes? to keep (?:their|her|his) (posts?(?: and comments?)?|comments?) hidden/i;
  const WAIT_FOR_MESSAGE_MS = 10000;
  const STABILITY_MS = 350;
  let activeAbort = null;

  function parseProfileUsername() {
    // Profile-hosted threads and private tabs (saved, history, etc.) are
    // not profile listings, even when they contain an empty result marker.
    const match = location.pathname.match(/^\/(?:user|u)\/([\w-]{1,32})(?:\/(?:submitted|posts|comments|overview))?\/?$/i);
    return match && !/^me$/i.test(match[1]) ? match[1] : null;
  }

  // Walk once at startup, then inspect only new or changed text. Keep the
  // candidate nodes so the stability check can reject outgoing SPA content.
  function waitForHiddenMessage(signal, username) {
    return new Promise((resolve) => {
      const candidates = new Set();
      let stabilityTimer;
      function consider(node) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (NOTICE.test(node.data)) candidates.add(node);
          return;
        }
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) consider(walker.currentNode);
      }

      function state() {
        let postsEl = null;
        let commentsEl = null;
        for (const node of candidates) {
          const parent = node.parentElement;
          const match = node.data.match(NOTICE);
          if (!node.isConnected || !parent || !match) {
            candidates.delete(node);
            continue;
          }
          if (parent.closest("script,style,textarea,template,[hidden],.md,shreddit-post,shreddit-comment,.ru-panel")) continue;
          const named = parent.textContent.match(/u\/([\w-]+)\s+likes? to keep/i);
          if (named && named[1].toLowerCase() !== username.toLowerCase()) continue;
          if (/post/i.test(match[1])) postsEl = parent;
          if (/comment/i.test(match[1])) commentsEl = parent;
        }
        return { postsEl, commentsEl };
      }

      let pending = {};
      function check() {
        const next = state();
        if (next.postsEl === pending.postsEl && next.commentsEl === pending.commentsEl) return;
        pending = next;
        clearTimeout(stabilityTimer);
        if (next.postsEl || next.commentsEl) {
          stabilityTimer = setTimeout(() => finish(state()), STABILITY_MS);
        }
      }

      const observer = new MutationObserver((records) => {
        for (const record of records) {
          if (record.type === "characterData") consider(record.target);
          for (const node of record.addedNodes) consider(node);
        }
        if (candidates.size) check();
      });
      function finish(result) {
        clearTimeout(stabilityTimer);
        clearTimeout(timeout);
        observer.disconnect();
        signal.removeEventListener("abort", cancel);
        resolve(result);
      }
      const cancel = () => finish({});
      const timeout = setTimeout(cancel, WAIT_FOR_MESSAGE_MS);
      signal.addEventListener("abort", cancel);
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      consider(document.body);
      check();
    });
  }

  // Climb from the message element through wrappers that exist solely for it,
  // stopping before an ancestor that holds other meaningful content — so the
  // panel lands right below the notice block, not below unrelated siblings.
  // (A fixed-depth climb breaks whenever Reddit changes its wrapper nesting.)
  function findInsertionAnchor(messageEl) {
    let node = messageEl;
    const msgLen = (messageEl.textContent || "").trim().length;
    for (let i = 0; i < 6; i++) {
      const parent = node.parentElement;
      if (!parent || parent === document.body || parent === document.documentElement) break;
      const tag = parent.tagName;
      if (tag === "MAIN" || tag === "ARTICLE" || tag === "SHREDDIT-APP") break;
      // The slack covers small decorations like the "Welcome!" heading; a
      // parent with substantially more text has real siblings — stop short.
      if ((parent.textContent || "").trim().length > msgLen + 120) break;
      node = parent;
    }
    return node;
  }

  function postLink(p) {
    if (!p) return "#";
    if (p.id) {
      return p.subreddit
        ? `https://www.reddit.com/r/${encodeURIComponent(p.subreddit)}/comments/${encodeURIComponent(p.id)}/`
        : `https://www.reddit.com/comments/${encodeURIComponent(p.id)}/`;
    }
    return "#";
  }

  function commentLink(c) {
    if (!c) return "#";
    const linkId = (c.link_id || "").replace(/^t3_/, "");
    if (linkId && c.id && c.subreddit) {
      return `https://www.reddit.com/r/${encodeURIComponent(c.subreddit)}/comments/${encodeURIComponent(linkId)}/_/${encodeURIComponent(c.id)}/`;
    }
    return "#";
  }

  function renderPostItem(p) {
    const subreddit = p.subreddit ? `r/${p.subreddit}` : "";
    const title = p.title || "(no title)";
    const meta = [subreddit, formatDate(p.created_utc), typeof p.score === "number" ? `${p.score} pts` : null].filter(Boolean).join(" · ");
    const permalink = postLink(p);
    const li = el(
      "li",
      { class: "ru-item" },
      el(
        "div",
        { class: "ru-item__head" },
        el("a", { class: "ru-item__title", href: permalink, target: "_blank", rel: "noopener noreferrer" }, title),
        el("span", { class: "ru-item__meta" }, meta)
      )
    );
    if (p.selftext) {
      const body = el("div", { class: "ru-item__body" });
      if (renderMarkdown(p.selftext, body)) li.append(body);
    }
    const extUrl = safeHref(p.url);
    const isSelfLink = extUrl && /^https?:\/\/(?:www\.|old\.|sh\.)?reddit\.com\//i.test(extUrl)
      && new URL(extUrl).pathname.includes("/comments/" + p.id + "/");
    if (extUrl && !isSelfLink && extUrl !== permalink) {
      li.append(el("a", { class: "ru-item__url", href: extUrl, target: "_blank", rel: "noopener noreferrer" }, extUrl));
    }
    return li;
  }

  function renderCommentItem(c) {
    const subreddit = c.subreddit ? `r/${c.subreddit}` : "";
    const meta = [formatDate(c.created_utc), typeof c.score === "number" ? `${c.score} pts` : null].filter(Boolean).join(" · ");
    const li = el(
      "li",
      { class: "ru-item" },
      el(
        "div",
        { class: "ru-item__head" },
        el("a", { class: "ru-item__title ru-item__title--muted", href: commentLink(c), target: "_blank", rel: "noopener noreferrer" }, subreddit || "View comment"),
        el("span", { class: "ru-item__meta" }, meta)
      )
    );
    if (c.body) {
      const body = el("div", { class: "ru-item__body" });
      if (renderMarkdown(c.body, body)) li.append(body);
    }
    return li;
  }

  function buildPanel(username) {
    const panel = el(
      "section",
      { id: PANEL_ID, class: "ru-panel", "data-username": username },
      el(
        "header",
        { class: "ru-panel__header" },
        el("span", { class: "ru-panel__badge", "aria-hidden": "true" }),
        el(
          "div",
          { class: "ru-panel__title-wrap" },
          el("h2", { class: "ru-panel__title" }, `Archive for u/${username}`),
          el("p", { class: "ru-panel__sub" }, "Public copies from Arctic Shift")
        ),
        el(
          "button",
          {
            type: "button",
            class: "ru-panel__toggle",
            "aria-expanded": "true",
            onclick: (e) => {
              const expanded = e.currentTarget.getAttribute("aria-expanded") === "true";
              e.currentTarget.setAttribute("aria-expanded", expanded ? "false" : "true");
              panel.querySelector(".ru-panel__body").classList.toggle("ru-hidden", expanded);
              e.currentTarget.textContent = expanded ? "Show" : "Hide";
            },
          },
          "Hide"
        )
      ),
      el("div", { class: "ru-panel__body" })
    );
    return panel;
  }

  const PAGE_SIZE = 100;

  const SECTIONS = {
    posts: {
      noun: "posts",
      label: "Posts",
      fetchPage: (username, before) =>
        Arctic.searchPostsByAuthor(username, { limit: PAGE_SIZE, before }),
      renderItem: renderPostItem,
    },
    comments: {
      noun: "comments",
      label: "Comments",
      fetchPage: (username, before) =>
        Arctic.searchCommentsByAuthor(username, { limit: PAGE_SIZE, before }),
      renderItem: renderCommentItem,
    },
  };

  async function fillSection(slot, username, kind) {
    const { noun, label, fetchPage, renderItem } = SECTIONS[kind];
    slot.replaceChildren(el("p", { class: "ru-slot--loading", role: "status" }, `Loading ${noun} from archive…`));

    const seen = new Set();
    let total = 0;
    let oldestUtc = Infinity;

    const appendBatch = (list, items) => {
      let added = 0;
      const fragment = document.createDocumentFragment();
      for (const item of items) {
        if (item.id) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
        }
        if (typeof item.created_utc === "number" && item.created_utc < oldestUtc) {
          oldestUtc = item.created_utc;
        }
        fragment.append(renderItem(item));
        added++;
      }
      list.append(fragment);
      total += added;
      return added;
    };

    try {
      const first = await fetchPage(username, undefined);
      if (!slot.isConnected) return;
      slot.replaceChildren();
      const heading = el("h3", { class: "ru-section-h" }, label);
      slot.append(heading);
      if (first.length === 0) {
        slot.append(el("p", { class: "ru-empty" }, `Archive has no ${noun} for this user.`));
        return;
      }
      const list = el("ul", { class: "ru-list" });
      slot.append(list);
      appendBatch(list, first);

      let hasMore = first.length >= PAGE_SIZE && oldestUtc !== Infinity;
      const updateHeading = () => {
        heading.textContent = `${label} (${total}${hasMore ? "+" : ""})`;
      };
      updateHeading();
      if (!hasMore) return;

      const moreBtn = el("button", { type: "button", class: "ru-load-more" }, `Load older ${noun}`);
      slot.append(moreBtn);
      moreBtn.addEventListener("click", async (event) => {
        if (!event.isTrusted) return;
        slot.querySelectorAll(".ru-more-error").forEach((n) => n.remove());
        moreBtn.disabled = true;
        moreBtn.textContent = "Loading…";
        try {
          // before is exclusive; +1 re-includes items sharing the boundary
          // second. Advance past a full second of ties to avoid a stalled cursor.
          const boundary = Math.floor(oldestUtc);
          let batch = await fetchPage(username, boundary + 1);
          if (batch.length >= PAGE_SIZE && batch.every(item => seen.has(item.id))) {
            batch = await fetchPage(username, boundary);
          }
          if (!slot.isConnected) return;
          const added = appendBatch(list, batch);
          hasMore = batch.length >= PAGE_SIZE && added > 0;
          updateHeading();
          if (hasMore) {
            moreBtn.disabled = false;
            moreBtn.textContent = `Load older ${noun}`;
          } else {
            moreBtn.remove();
          }
        } catch (err) {
          moreBtn.disabled = false;
          moreBtn.textContent = `Load older ${noun}`;
          moreBtn.insertAdjacentElement(
            "beforebegin",
            el("p", { class: "ru-empty ru-empty--error ru-more-error" },
              `Couldn't load more: ` + (err.message || err))
          );
        }
      });
    } catch (err) {
      slot.replaceChildren();
      slot.append(el("h3", { class: "ru-section-h" }, label));
      slot.append(
        el("p", { class: "ru-empty ru-empty--error", role: "alert" }, err.message),
        el("button", { type: "button", class: "ru-load-more", onclick: (event) => event.isTrusted && fillSection(slot, username, kind) }, "Retry")
      );
    }
  }

  function insertPanel(username, postsEl, commentsEl) {
    const existing = document.getElementById(PANEL_ID);
    if (existing) return existing;

    const panel = buildPanel(username);
    const body = panel.querySelector(".ru-panel__body");

    const postsSlot = postsEl ? el("div", { class: "ru-section" }) : null;
    const commentsSlot = commentsEl ? el("div", { class: "ru-section" }) : null;
    if (postsSlot) body.append(postsSlot);
    if (commentsSlot) body.append(commentsSlot);

    const anchorEl = postsEl || commentsEl;
    findInsertionAnchor(anchorEl).insertAdjacentElement("afterend", panel);

    if (postsSlot) fillSection(postsSlot, username, "posts");
    if (commentsSlot) fillSection(commentsSlot, username, "comments");
    return panel;
  }

  // Resolves when the panel is no longer in the document (Reddit swapped out
  // the content region it was anchored in) or the run is superseded. Each
  // mutation batch costs one isConnected check — no tree walk.
  function waitForPanelRemoval(panel, signal) {
    return new Promise((resolve) => {
      if (signal.aborted || !panel.isConnected) {
        resolve();
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        observer.disconnect();
        signal.removeEventListener("abort", finish);
        resolve();
      };
      const observer = new MutationObserver(() => {
        if (!panel.isConnected) finish();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      signal.addEventListener("abort", finish);
    });
  }

  // When the user switches profile tabs, Reddit swaps the content in
  // asynchronously — a scan can match the outgoing tab's notice, anchoring the
  // panel to a node the pending swap then destroys. Capped so a pathological
  // page that keeps churning the DOM can't make us refetch from the archive
  // forever.
  const MAX_PANEL_INSERTS = 5;

  async function run() {
    // Supersede any wait still running from a previous navigation.
    if (activeAbort) activeAbort.abort();
    activeAbort = null;

    const username = parseProfileUsername();
    document.getElementById(PANEL_ID)?.remove();
    if (!username) return;

    // old.reddit.com (or www served in legacy mode) has no "keeps their posts
    // hidden" notice — a hidden profile just renders the empty-listing marker.
    // The page is server-rendered and static, so one synchronous pass is enough.
    const oldRedditMarker = document.getElementById("noresults");
    if (oldRedditMarker) {
      const onlyComments = /\/comments\/?$/i.test(location.pathname);
      const onlyPosts = /\/(submitted|posts)\/?$/i.test(location.pathname);
      insertPanel(username, !onlyComments && oldRedditMarker, !onlyPosts && oldRedditMarker);
      return;
    }

    const ac = new AbortController();
    activeAbort = ac;
    const { signal } = ac;
    const startPath = location.pathname;

    // Reconcile until the DOM settles: find the notice, insert the panel, and
    // if a late content swap sweeps the panel away while we're still on the
    // same path, scan again and re-anchor it in the new content.
    for (let attempt = 0; attempt < MAX_PANEL_INSERTS; attempt++) {
      const { postsEl, commentsEl } = await waitForHiddenMessage(signal, username);
      if (signal.aborted || location.pathname !== startPath) return;
      if (!postsEl && !commentsEl) return;

      const panel = insertPanel(username, postsEl, commentsEl);
      if (panel) await waitForPanelRemoval(panel, signal);
      if (signal.aborted || location.pathname !== startPath) return;
    }
  }

  window.RU_Profile = { run };
})();
