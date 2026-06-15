import { db, ref, onValue } from "./firebase-config.js";
import {
  requireAuth,
  renderBottomNav,
  watchCurrentUserData,
  coinBadgeHTML,
  getInitials
} from "./app-helpers.js";

const userListEl = document.getElementById("userList");
const bottomNav = document.getElementById("bottomNav");
const coinBadge = document.getElementById("coinBadge");

let myUid = null;

requireAuth((user) => {
  myUid = user.uid;
  renderBottomNav(bottomNav, "users");
  loadUsers();
});

watchCurrentUserData((data) => {
  coinBadge.innerHTML = coinBadgeHTML(data ? data.coins : 0);
});

function loadUsers() {
  const usersRef = ref(db, "users");
  onValue(usersRef, (snapshot) => {
    const users = snapshot.val() || {};
    const entries = Object.entries(users).filter(([uid]) => uid !== myUid);

    if (entries.length === 0) {
      userListEl.innerHTML = `<p class="empty-state">No other users yet. Invite friends to join!</p>`;
      return;
    }

    // Sort: online users first
    entries.sort((a, b) => {
      const aOnline = a[1].status === "online" ? 1 : 0;
      const bOnline = b[1].status === "online" ? 1 : 0;
      return bOnline - aOnline;
    });

    userListEl.innerHTML = entries.map(([uid, u]) => {
      const isOnline = u.status === "online";
      const avatar = u.profilePic
        ? `<img src="${u.profilePic}" class="user-avatar" alt="${u.name}" />`
        : `<div class="user-avatar">${getInitials(u.name)}</div>`;

      return `
        <div class="user-card">
          ${avatar}
          <div class="user-info">
            <h4>${escapeHTML(u.name || "Unknown")}</h4>
            <span class="status-text">
              <span class="status-dot ${isOnline ? 'status-online' : 'status-offline'}"></span>
              ${isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>
      `;
    }).join("");
  });
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
