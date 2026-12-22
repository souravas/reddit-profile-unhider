"use strict";

const API_BASE = "https://arctic-shift.photon-reddit.com/api";
const REQUEST_TIMEOUT_MS = 20000;
const ALLOWED_PATHS = new Set(["/posts/search", "/comments/search", "/posts/ids", "/comments/ids"]);

async function doFetch(path, params) {
  const url = new URL(API_BASE + path);
  for (const [key, value] of Object.entries(params)) {
    if (value != null && value !== "") url.searchParams.set(key, value);
  }

  // Keep the deadline active through body consumption as well as connection.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (response.status === 429) throw new Error("Arctic Shift is busy. Try again in a few minutes.");
    if (response.status >= 500) throw new Error("Arctic Shift is unavailable. Try again later.");
    if (!response.ok) throw new Error(`Arctic Shift returned HTTP ${response.status}.`);
    const json = await response.json();
    if (!Array.isArray(json?.data) || json.error) {
      throw new Error("Arctic Shift returned an unexpected response.");
    }
    return json.data;
  } catch (error) {
    if (controller.signal.aborted) throw new Error("The archive request timed out.");
    if (error instanceof TypeError) throw new Error("Could not connect to Arctic Shift.");
    if (error instanceof SyntaxError) throw new Error("Arctic Shift returned an invalid response.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "arctic-shift") return false;
  if (!ALLOWED_PATHS.has(message.path)) {
    sendResponse({ error: "Unsupported archive request." });
    return false;
  }
  doFetch(message.path, message.params).then(
    (data) => sendResponse({ data }),
    (err) => sendResponse({ error: err.message })
  );
  return true;
});
