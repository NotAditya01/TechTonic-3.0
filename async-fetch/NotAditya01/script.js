const form = document.getElementById("search-form");
const input = document.getElementById("username-input");
const searchBtn = document.getElementById("search-btn");
const themeBtn = document.getElementById("theme-btn");
const chips = document.querySelectorAll(".chip");

const skeletonCard = document.getElementById("skeleton-card");
const errorBox = document.getElementById("error-box");
const errorTitle = document.getElementById("error-title");
const errorDetail = document.getElementById("error-detail");
const retryBtn = document.getElementById("retry-btn");
const profileCard = document.getElementById("profile-card");

const avatarImg = document.getElementById("avatar");
const avatarFallback = document.getElementById("avatar-fallback");
const joinedDate = document.getElementById("joined-date");
const displayName = document.getElementById("display-name");
const loginHandle = document.getElementById("login-handle");
const bioEl = document.getElementById("bio");
const metaList = document.getElementById("meta-list");
const statRepos = document.getElementById("stat-repos");
const statFollowers = document.getElementById("stat-followers");
const statFollowing = document.getElementById("stat-following");
const profileLink = document.getElementById("profile-link");
const copyBtn = document.getElementById("copy-btn");

let activeRequest = null;
let currentProfileUrl = "";
let lastUsername = "";
let copyTimer = null;

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark", isDark);
  themeBtn.textContent = isDark ? "Light mode" : "Dark mode";
  themeBtn.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
}

try {
  applyTheme(localStorage.getItem("gh-card-theme") === "dark" ? "dark" : "light");
} catch {
  applyTheme("light");
}

themeBtn.addEventListener("click", () => {
  const next = document.body.classList.contains("dark") ? "light" : "dark";
  applyTheme(next);
  try {
    localStorage.setItem("gh-card-theme", next);
  } catch {
    // Ignore storage errors in private browsing mode.
  }
});

function isSafeHttpsUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeBlogUrl(rawBlog) {
  if (!rawBlog || !rawBlog.trim()) return "";
  const trimmed = rawBlog.trim();
  const candidate = trimmed.startsWith("http://") || trimmed.startsWith("https://")
    ? trimmed
    : "https://" + trimmed;
  return isSafeHttpsUrl(candidate) ? candidate : "";
}

function formatJoinDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return "Joined " + date.toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

function setLoading(isLoading) {
  searchBtn.disabled = isLoading;
  searchBtn.textContent = isLoading ? "Loading..." : "Lookup";
  skeletonCard.hidden = !isLoading;
  if (isLoading) {
    errorBox.hidden = true;
    profileCard.hidden = true;
  }
}

function showError(title, detail, canRetry) {
  profileCard.hidden = true;
  skeletonCard.hidden = true;
  errorTitle.textContent = title;
  errorDetail.textContent = detail;
  retryBtn.hidden = !canRetry;
  errorBox.hidden = false;
}

function renderProfile(user) {
  const safeAvatar = isSafeHttpsUrl(user.avatar_url) ? user.avatar_url : "";
  const safeUrl = isSafeHttpsUrl(user.html_url) ? user.html_url : "https://github.com";

  avatarFallback.textContent = (user.login || "?").charAt(0).toUpperCase();
  if (safeAvatar) {
    avatarImg.hidden = false;
    avatarFallback.hidden = true;
    avatarImg.src = safeAvatar;
    avatarImg.alt = user.login + "'s GitHub avatar";
  } else {
    avatarImg.hidden = true;
    avatarFallback.hidden = false;
  }

  const joined = formatJoinDate(user.created_at);
  joinedDate.textContent = joined;
  joinedDate.hidden = !joined;

  displayName.textContent = user.name || user.login;
  loginHandle.textContent = "@" + user.login;

  if (user.bio && user.bio.trim()) {
    bioEl.textContent = user.bio.trim();
    bioEl.classList.remove("is-empty");
  } else {
    bioEl.textContent = "No bio added yet.";
    bioEl.classList.add("is-empty");
  }

  // Only show optional fields when GitHub sends them back.
  metaList.replaceChildren();
  const extras = [];
  if (user.company && user.company.trim()) extras.push({ text: user.company.trim() });
  if (user.location && user.location.trim()) extras.push({ text: user.location.trim() });
  const safeBlog = normalizeBlogUrl(user.blog);
  if (safeBlog) {
    const label = safeBlog.replace(/^https:\/\//, "").replace(/\/$/, "");
    extras.push({ text: label, href: safeBlog });
  }
  for (let i = 0; i < extras.length; i++) {
    const item = document.createElement("li");
    if (extras[i].href) {
      const link = document.createElement("a");
      link.href = extras[i].href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = extras[i].text;
      item.appendChild(link);
    } else {
      item.textContent = extras[i].text;
    }
    metaList.appendChild(item);
  }
  metaList.hidden = extras.length === 0;

  statRepos.textContent = Number(user.public_repos || 0).toLocaleString();
  statFollowers.textContent = Number(user.followers || 0).toLocaleString();
  statFollowing.textContent = Number(user.following || 0).toLocaleString();

  currentProfileUrl = safeUrl;
  profileLink.href = safeUrl;
  copyBtn.textContent = "Copy link";

  errorBox.hidden = true;
  skeletonCard.hidden = true;
  profileCard.hidden = false;
}

avatarImg.addEventListener("error", () => {
  avatarImg.hidden = true;
  avatarFallback.hidden = false;
});

function buildRateLimitMessage(response) {
  // GitHub sends X-RateLimit-Reset as a Unix timestamp in seconds.
  const resetHeader = response.headers.get("X-RateLimit-Reset");
  if (!resetHeader) {
    return "GitHub's public API limit was hit. Wait a few minutes and try again.";
  }
  const resetTime = new Date(Number(resetHeader) * 1000);
  if (Number.isNaN(resetTime.getTime())) {
    return "GitHub's public API limit was hit. Wait a few minutes and try again.";
  }
  const formatted = resetTime.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return "GitHub's public API limit was hit. Try again after " + formatted + ".";
}

async function fetchProfile(rawValue) {
  const username = rawValue.trim().replace(/^@+/, "").trim();
  if (!username) {
    showError("Enter a username first", "Try something like NotAditya01 or octocat.", false);
    input.focus();
    return;
  }

  lastUsername = username;

  // Cancel any earlier request still running so stale results never overwrite new ones.
  if (activeRequest) {
    activeRequest.abort();
  }
  const controller = new AbortController();
  activeRequest = controller;
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 10000);

  setLoading(true);

  try {
    const response = await fetch("https://api.github.com/users/" + encodeURIComponent(username), {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal
    });

    // fetch() only rejects on network failures, so check response.ok explicitly.
    if (!response.ok) {
      if (response.status === 404) {
        showError("User not found", 'No GitHub account matched "' + username + '". Check the spelling and try again.', false);
        return;
      }
      if (response.status === 403 || response.status === 429) {
        showError("Rate limit reached", buildRateLimitMessage(response), false);
        return;
      }
      showError("GitHub returned an error", "Request failed with status " + response.status + ". Please try again.", true);
      return;
    }

    const user = await response.json();
    renderProfile(user);
  } catch (err) {
    if (err.name === "AbortError") {
      if (timedOut) {
        showError("Request timed out", "GitHub took too long to respond. Try again in a moment.", true);
      }
      return;
    }
    showError("Could not reach GitHub", "Check your internet connection and try again.", true);
  } finally {
    clearTimeout(timeoutId);
    if (activeRequest === controller) {
      activeRequest = null;
      setLoading(false);
    }
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  fetchProfile(input.value);
});

retryBtn.addEventListener("click", () => {
  if (lastUsername) {
    fetchProfile(lastUsername);
  }
});

for (let i = 0; i < chips.length; i++) {
  chips[i].addEventListener("click", () => {
    const handle = chips[i].dataset.user;
    input.value = handle;
    fetchProfile(handle);
  });
}

copyBtn.addEventListener("click", async () => {
  if (!currentProfileUrl) return;
  try {
    await navigator.clipboard.writeText(currentProfileUrl);
    copyBtn.textContent = "Copied!";
  } catch {
    copyBtn.textContent = "Copy failed";
  }
  if (copyTimer) clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copyBtn.textContent = "Copy link";
  }, 1800);
});

input.value = "NotAditya01";
fetchProfile("NotAditya01");
