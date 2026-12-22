"use strict";

(function () {
  const { el, formatDate, renderMarkdown, safeHref } = window.RU_Dom;
  const Arctic = window.RU_ArcticShift;

  const REMOVED_RE = /^\s*(?:\[(?:removed|deleted)(?: by reddit)?\]|Comment (?:removed(?: by moderator)?|deleted(?: by user)?)\.?|Removed by Reddit|Sorry, this post was removed\b.*)\s*$/i;
  const BLANK_RE = /^\s*(\[removed\]|\[deleted\])\s*$/i;

  let activeObserver = null;
  const controls = new WeakMap();
  const ITEM = "shreddit-comment, shreddit-post, .commentarea .thing.comment, #siteTable .thing.link";

  function isThreadPath() {
    return /^\/(?:(?:r|user|u)\/[^/]+\/)?comments\/[a-z0-9]+(?:\/|$)/i.test(location.pathname);
  }

  function metaLine(author, createdUtc) {
    const parts = [
      author ? `u/${author}` : null,
      formatDate(createdUtc),
      "Arctic Shift archive",
    ].filter(Boolean);
    return el("div", { class: "ru-restored__meta" }, parts.join(" · "));
  }

  function bodyBlock(text) {
    const div = el("div", { class: "ru-restored__body" });
    if (!renderMarkdown(text, div)) div.textContent = text;
    return div;
  }

  function emptyBlock(message) {
    const block = el("div", { class: "ru-restored ru-restored--empty" });
    block.append(el("div", { class: "ru-restored__note" }, message));
    return block;
  }

  async function buildCommentBlock(id) {
    const data = await Arctic.getCommentsByIds([id], {
      fields: "id,author,body,created_utc",
    });
    const c = data && data[0];
    if (!c) return emptyBlock("Not in the archive.");
    const author = c.author && c.author !== "[deleted]" ? c.author : null;
    const block = el("div", { class: "ru-restored" }, metaLine(author, c.created_utc));
    if (!c.body || BLANK_RE.test(c.body)) {
      block.append(el("div", { class: "ru-restored__note" }, "Archive copy is also blank (saved after removal)."));
    } else {
      block.append(bodyBlock(c.body));
    }
    return block;
  }

  async function buildPostBlock(id) {
    const data = await Arctic.getPostsByIds([id], {
      fields: "id,author,selftext,url,created_utc",
    });
    const p = data && data[0];
    if (!p) return emptyBlock("Not in the archive.");
    const author = p.author && p.author !== "[deleted]" ? p.author : null;
    const block = el("div", { class: "ru-restored" }, metaLine(author, p.created_utc));
    if (p.selftext && !BLANK_RE.test(p.selftext)) {
      block.append(bodyBlock(p.selftext));
    } else {
      // Link posts have no selftext; surface the original external URL instead.
      const link = safeHref(p.url);
      if (link && !/^https?:\/\/(?:www\.|sh\.|old\.)?reddit\.com\//i.test(link)) {
        block.append(el("a", { class: "ru-restored__url", href: link, target: "_blank", rel: "noopener noreferrer" }, link));
      } else {
        block.append(el("div", { class: "ru-restored__note" }, "Archive copy is also blank (saved after removal)."));
      }
    }
    return block;
  }

  async function reveal(wrap, btn, kind, id) {
    // Drop any restored/error block left by a prior attempt before retrying.
    wrap.querySelectorAll(".ru-restored").forEach((n) => n.remove());
    btn.disabled = true;
    btn.textContent = "Restoring…";
    try {
      const block = kind === "post" ? await buildPostBlock(id) : await buildCommentBlock(id);
      btn.remove();
      wrap.append(block);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "Reveal archived";
      wrap.append(
        el("div", { class: "ru-restored ru-restored--error" },
          el("div", { class: "ru-restored__note" }, "Couldn't load from archive: " + (err && err.message ? err.message : String(err))))
      );
    }
  }

  function injectReveal(anchorEl, kind, id) {
    const wrap = el("div", { class: "ru-restore-wrap", "aria-live": "polite" });
    const btn = el(
      "button",
      { type: "button", class: "ru-reveal", onclick: (event) => event.isTrusted && reveal(wrap, btn, kind, id) },
      "Reveal archived"
    );
    wrap.append(btn);
    anchorEl.insertAdjacentElement("afterend", wrap);
    return wrap;
  }

  function scan(item) {
    if (!item.isConnected) return;
    const modern = item.matches("shreddit-comment, shreddit-post");
    const post = item.matches("shreddit-post, .link");
    const id = modern
      ? (post ? item.id : item.getAttribute("thingid"))
      : item.getAttribute("data-fullname");
    const previous = controls.get(item);
    let body;
    if (!modern) {
      body = item.querySelector(":scope > .entry .usertext-body .md");
    } else if (post) {
      body = document.getElementById(item.id + "-post-rtjson-content") ||
        item.querySelector('[slot="text-body"] .md');
    } else {
      // Stop at the first body belonging to this comment, never a reply.
      const first = item.querySelector(".md");
      if (first?.closest("shreddit-comment") === item) {
        body = first;
      } else if (first) {
        body = Array.from(item.querySelectorAll(".md")).find(md => md.closest("shreddit-comment") === item);
      }
    }
    const removed = body && (REMOVED_RE.test(body.textContent) ||
      (!post && (item.getAttribute("author") === "[deleted]" || item.classList.contains("deleted"))));
    if (removed && id && previous?.id === id && previous.wrap === body.nextElementSibling) return;
    previous?.wrap.remove();
    controls.delete(item);
    if (removed && id && /^(?:t[13]_)?[a-z0-9]+$/i.test(id)) {
      const wrap = injectReveal(body, post ? "post" : "comment", id);
      controls.set(item, { id, wrap });
    }
  }

  function run() {
    activeObserver?.disconnect();
    activeObserver = null;
    if (!isThreadPath()) return;
    document.querySelectorAll(ITEM).forEach(scan);

    // A new reply or a hydrated body only requires checking its own subtree
    // and its nearest owner. Don't revisit the rest of a long conversation.
    activeObserver = new MutationObserver((records) => {
      const changed = new Set();
      for (const record of records) {
        const target = record.target.nodeType === Node.TEXT_NODE
          ? record.target.parentElement : record.target;
        if (!target || target.closest(".ru-restore-wrap")) continue;
        const owner = target.closest(ITEM);
        if (owner) changed.add(owner);
        for (const node of record.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          if (node.matches(ITEM)) changed.add(node);
          node.querySelectorAll(ITEM).forEach((item) => changed.add(item));
        }
      }
      changed.forEach(scan);
    });
    activeObserver.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributeFilter: ["author", "thingid", "data-fullname", "id"],
    });
  }

  window.RU_Thread = { run };
})();
