// Shared helpers used across authenticated pages:
// - auth guard (redirect to login if not authenticated)
// - presence management (online/offline status + onDisconnect)
// - coin balance live listener
// - bottom navigation injection

import {
  auth,
  db,
  onAuthStateChanged,
  signOut,
  ref,
  update,
  onValue,
  onDisconnect,
  serverTimestamp
} from "./firebase-config.js";

let currentUser = null;
let currentUserData = null;

/**
 * Guards a page: redirects to login if not authenticated.
 * Calls onReady(user) once authenticated, and sets up presence.
 */
export function requireAuth(onReady) {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      window.location.href = "index.html";
      return;
    }
    currentUser = user;
    setupPresence(user.uid);
    if (onReady) onReady(user);
  });
}

/**
 * Sets up real-time presence: marks user online,
 * and configures onDisconnect to mark them offline.
 */
function setupPresence(uid) {
  const userStatusRef = ref(db, "users/" + uid);

  update(userStatusRef, {
    status: "online",
    lastSeen: serverTimestamp()
  });

  // When the client disconnects (closes tab, loses connection), mark offline
  onDisconnect(userStatusRef).update({
    status: "offline",
    lastSeen: serverTimestamp()
  });
}

/**
 * Logs the user out, marking them offline first.
 */
export async function logoutUser() {
  if (currentUser) {
    await update(ref(db, "users/" + currentUser.uid), {
      status: "offline",
      lastSeen: serverTimestamp()
    });
  }
  await signOut(auth);
  window.location.href = "index.html";
}

/**
 * Subscribes to the current user's profile data (including coins) live.
 * callback receives the user data object.
 */
export function watchCurrentUserData(callback) {
  onAuthStateChanged(auth, (user) => {
    if (!user) return;
    const userRef = ref(db, "users/" + user.uid);
    onValue(userRef, (snapshot) => {
      currentUserData = snapshot.val();
      callback(currentUserData, user.uid);
    });
  });
}

export function getCurrentUser() {
  return currentUser;
}

/**
 * Renders the bottom navigation bar into the given container element.
 * activePage should be one of: "users", "match", "profile"
 */
export function renderBottomNav(container, activePage) {
  container.innerHTML = `
    <a class="nav-item ${activePage === 'users' ? 'active' : ''}" href="home.html">
      <span class="nav-icon">👥</span>
      <span>All Users</span>
    </a>
    <a class="nav-item ${activePage === 'match' ? 'active' : ''}" href="match.html">
      <span class="nav-icon">🎯</span>
      <span>Match</span>
    </a>
    <a class="nav-item ${activePage === 'profile' ? 'active' : ''}" href="profile.html">
      <span class="nav-icon">👤</span>
      <span>Profile</span>
    </a>
  `;
}

/**
 * Renders the coin balance badge HTML.
 */
export function coinBadgeHTML(coins) {
  return `<div class="coin-badge"><span class="icon">🪙</span><span id="coinValue">${coins ?? 0}</span></div>`;
}

/**
 * Returns initials from a name for avatar display.
 */
export function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}
