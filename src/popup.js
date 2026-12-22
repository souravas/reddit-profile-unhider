"use strict";

const input = document.getElementById("username");
const error = document.getElementById("error");

function showError(message) {
  error.textContent = message;
  error.hidden = false;
  input.focus();
}

input.addEventListener("input", () => { error.hidden = true; });

document.getElementById("lookup").addEventListener("submit", async (event) => {
  event.preventDefault();
  const raw = input.value.trim();
  const profile = raw.match(/^(?:https?:\/\/)?(?:(?:www|sh|old)\.)?reddit\.com\/(?:u|user)\/([\w-]{1,32})\/?(?:[?#].*)?$/i);
  const name = profile ? profile[1] : raw.replace(/^(?:\/?(?:u|user)\/|@)/i, "").replace(/\/$/, "");
  if (!/^[\w-]{1,32}$/.test(name)) {
    showError("Enter a username like u/example or a Reddit profile URL.");
    return;
  }
  try {
    await chrome.tabs.create({ url: "https://www.reddit.com/user/" + name + "/" });
    window.close();
  } catch {
    showError("Could not open the profile. Please try again.");
  }
});
