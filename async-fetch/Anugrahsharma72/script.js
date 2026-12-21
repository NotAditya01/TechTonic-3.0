'use strict';

const form = document.getElementById('searchForm');
const usernameInput = document.getElementById('usernameInput');
const searchBtn = document.getElementById('searchBtn');
const loadingState = document.getElementById('loadingState');
const errorState = document.getElementById('errorState');
const errorTitle = document.getElementById('errorTitle');
const errorMessage = document.getElementById('errorMessage');
const profileCard = document.getElementById('profileCard');

const avatarImg = document.getElementById('avatarImg');
const displayName = document.getElementById('displayName');
const userLogin = document.getElementById('userLogin');
const userBio = document.getElementById('userBio');
const reposCount = document.getElementById('reposCount');
const followersCount = document.getElementById('followersCount');
const profileLink = document.getElementById('profileLink');

function isSafeHttpsUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch (_err) {
    return false;
  }
}

function showView(view) {
  loadingState.classList.toggle('hidden', view !== 'loading');
  errorState.classList.toggle('hidden', view !== 'error');
  profileCard.classList.toggle('hidden', view !== 'card');
  searchBtn.disabled = view === 'loading';
}

function showError(title, message) {
  errorTitle.textContent = title;
  errorMessage.textContent = message;
  showView('error');
}

function renderProfile(data) {
  const login = typeof data.login === 'string' ? data.login : 'unknown';
  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : login;
  const bio = typeof data.bio === 'string' && data.bio.trim() ? data.bio.trim() : null;
  const repos = Number.isFinite(Number(data.public_repos)) ? Number(data.public_repos) : 0;
  const followers = Number.isFinite(Number(data.followers)) ? Number(data.followers) : 0;

  displayName.textContent = name;
  userLogin.textContent = `@${login}`;

  if (bio) {
    userBio.textContent = bio;
    userBio.classList.remove('is-empty');
  } else {
    userBio.textContent = 'No bio provided.';
    userBio.classList.add('is-empty');
  }

  reposCount.textContent = repos.toLocaleString();
  followersCount.textContent = followers.toLocaleString();

  if (isSafeHttpsUrl(data.avatar_url)) {
    avatarImg.src = data.avatar_url;
    avatarImg.alt = `${name}'s GitHub avatar`;
    avatarImg.classList.remove('hidden');
  } else {
    avatarImg.removeAttribute('src');
    avatarImg.alt = '';
    avatarImg.classList.add('hidden');
  }

  const safeProfileUrl = isSafeHttpsUrl(data.html_url)
    ? data.html_url
    : `https://github.com/${encodeURIComponent(login)}`;
  profileLink.href = safeProfileUrl;

  showView('card');
}

async function fetchGitHubProfile(username) {
  showView('loading');
  const url = `https://api.github.com/users/${encodeURIComponent(username)}`;

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
    });

    if (!response.ok) {
      if (response.status === 404) {
        showError(
          'User Not Found (404)',
          `No GitHub account matches "@${username}". Check the spelling and try again.`
        );
        return;
      }

      if (response.status === 403) {
        const remaining = response.headers.get('X-RateLimit-Remaining');
        if (remaining === '0') {
          showError(
            'Rate Limit Exceeded (403)',
            'GitHub API hourly request limit reached. Please wait a little while and retry.'
          );
          return;
        }
        showError(
          'Access Forbidden (403)',
          'GitHub denied this request. Please try again later.'
        );
        return;
      }

      showError(
        `Request Failed (${response.status})`,
        'Could not load this GitHub profile right now. Please try again.'
      );
      return;
    }

    const data = await response.json();
    renderProfile(data);
  } catch (_err) {
    showError(
      'Network Error',
      'Unable to reach the GitHub API. Check your internet connection and try again.'
    );
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();

  if (!username) {
    showError('Empty Username', 'Please enter a GitHub username before searching.');
    usernameInput.focus();
    return;
  }

  await fetchGitHubProfile(username);
});
