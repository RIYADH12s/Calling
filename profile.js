import {
  requireAuth,
  renderBottomNav,
  watchCurrentUserData,
  coinBadgeHTML,
  getInitials,
  logoutUser
} from "./app-helpers.js";

const bottomNav = document.getElementById("bottomNav");
const coinBadge = document.getElementById("coinBadge");
const profileAvatar = document.getElementById("profileAvatar");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const profileCoins = document.getElementById("profileCoins");
const logoutBtn = document.getElementById("logoutBtn");

requireAuth(() => {
  renderBottomNav(bottomNav, "profile");
});

watchCurrentUserData((data) => {
  if (!data) return;
  coinBadge.innerHTML = coinBadgeHTML(data.coins);
  profileAvatar.textContent = getInitials(data.name);
  profileName.textContent = data.name || "User";
  profileEmail.textContent = data.email || "";
  profileCoins.textContent = `🪙 ${data.coins ?? 0} Coins`;
});

logoutBtn.addEventListener("click", async () => {
  await logoutUser();
});
