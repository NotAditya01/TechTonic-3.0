const form = document.getElementById("search-form");
const input = document.getElementById("username");
const button = document.getElementById("search-button");
const statusText = document.getElementById("status");
const card = document.getElementById("card");

function showStatus(message, type = "") {
  statusText.textContent = message;
  statusText.className = type;
}

// fetch() only rejects on network failure, so HTTP errors are checked here.
async function getUser(username) {
  let response;
  try {
    response = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`);
  } catch {
    throw new Error("Network error. Check your internet connection and try again.");
  }

  if (response.status === 404) {
    throw new Error(`No GitHub user called "${username}" was found.`);
  }
  if (response.status === 403 || response.status === 429) {
    throw new Error("GitHub rate limit reached. Please try again later.");
  }
  if (!response.ok) {
    throw new Error(`GitHub returned an error (${response.status}).`);
  }
  return response.json();
}

// textContent keeps text from the API from being read as HTML.
function showUser(user) {
  const avatar = document.getElementById("avatar");
  avatar.src = user.avatar_url;
  avatar.alt = `Avatar of ${user.login}`;

  document.getElementById("name").textContent = user.name || user.login;
  document.getElementById("bio").textContent = user.bio || "No bio yet.";
  document.getElementById("repos").textContent = user.public_repos;
  document.getElementById("followers").textContent = user.followers;
  document.getElementById("profile-link").href = user.html_url;
  card.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = input.value.trim();
  card.hidden = true;

  if (!username) {
    showStatus("Please enter a username.", "error");
    return;
  }

  showStatus("Loading…", "loading");
  button.disabled = true;

  try {
    showUser(await getUser(username));
    showStatus("");
  } catch (error) {
    showStatus(error.message, "error");
  } finally {
    button.disabled = false;
  }
});
