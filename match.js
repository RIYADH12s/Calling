import {
  db,
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  push,
  serverTimestamp
} from "./firebase-config.js";
import {
  requireAuth,
  renderBottomNav,
  watchCurrentUserData,
  coinBadgeHTML
} from "./app-helpers.js";

const matchBtn = document.getElementById("matchBtn");
const matchStatus = document.getElementById("matchStatus");
const bottomNav = document.getElementById("bottomNav");
const coinBadge = document.getElementById("coinBadge");
const lowCoinModal = document.getElementById("lowCoinModal");
const closeLowCoinModal = document.getElementById("closeLowCoinModal");

const MIN_COINS_TO_CALL = 2;

let myUid = null;
let myName = null;
let currentCoins = 0;
let searching = false;
let queueListenerUnsub = null;

requireAuth((user) => {
  myUid = user.uid;
  renderBottomNav(bottomNav, "match");

  // If user refreshes while still in queue from a previous session, clean it up
  remove(ref(db, "matchQueue/" + myUid));
});

watchCurrentUserData((data) => {
  currentCoins = data ? data.coins : 0;
  myName = data ? data.name : "User";
  coinBadge.innerHTML = coinBadgeHTML(currentCoins);
});

closeLowCoinModal.addEventListener("click", () => {
  lowCoinModal.style.display = "none";
});

matchBtn.addEventListener("click", async () => {
  if (searching) {
    cancelSearch();
    return;
  }

  if (currentCoins < MIN_COINS_TO_CALL) {
    lowCoinModal.style.display = "flex";
    return;
  }

  startSearch();
});

async function startSearch() {
  searching = true;
  matchBtn.textContent = "Cancel Search";
  matchStatus.textContent = "Searching for a match...";

  // 1. Check if someone is already waiting in the queue
  const queueSnap = await get(ref(db, "matchQueue"));
  const queue = queueSnap.val() || {};

  const waitingEntries = Object.entries(queue).filter(([uid]) => uid !== myUid);

  if (waitingEntries.length > 0) {
    // Pick the first waiting user and create a call with them
    const [otherUid, otherData] = waitingEntries[0];

    // Remove them from the queue (claim the match)
    await remove(ref(db, "matchQueue/" + otherUid));

    // Create the call (I am the caller)
    const callRef = push(ref(db, "calls"));
    const callId = callRef.key;

    await set(callRef, {
      callerId: myUid,
      callerName: myName,
      calleeId: otherUid,
      calleeName: otherData.name,
      status: "ringing",
      createdAt: serverTimestamp()
    });

    // Tell the other user (via their queue entry result) — instead, write to their "incomingCall" node
    await set(ref(db, "users/" + otherUid + "/incomingCall"), callId);

    goToCall(callId, "caller");
    return;
  }

  // 2. No one waiting — add myself to the queue and listen for being matched
  await set(ref(db, "matchQueue/" + myUid), {
    name: myName,
    joinedAt: serverTimestamp()
  });

  // Listen for an incoming call assignment
  const incomingRef = ref(db, "users/" + myUid + "/incomingCall");
  queueListenerUnsub = onValue(incomingRef, (snapshot) => {
    const callId = snapshot.val();
    if (callId) {
      // Clear the flag and go to call as callee
      remove(ref(db, "users/" + myUid + "/incomingCall"));
      if (queueListenerUnsub) queueListenerUnsub();
      goToCall(callId, "callee");
    }
  });
}

async function cancelSearch() {
  searching = false;
  matchBtn.textContent = "Find Match";
  matchStatus.textContent = "";
  if (queueListenerUnsub) {
    queueListenerUnsub();
    queueListenerUnsub = null;
  }
  await remove(ref(db, "matchQueue/" + myUid));
}

function goToCall(callId, role) {
  window.location.href = `call.html?callId=${callId}&role=${role}`;
}

// Clean up queue entry if user navigates away while searching
window.addEventListener("beforeunload", () => {
  if (searching && myUid) {
    remove(ref(db, "matchQueue/" + myUid));
  }
});
