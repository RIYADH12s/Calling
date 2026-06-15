import {
  db,
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  push,
  child,
  serverTimestamp
} from "./firebase-config.js";
import { requireAuth, getInitials } from "./app-helpers.js";

// ---------- DOM ELEMENTS ----------
const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");
const callTimer = document.getElementById("callTimer");
const coinPill = document.getElementById("coinPill");
const statusPill = document.getElementById("statusPill");
const muteBtn = document.getElementById("muteBtn");
const endCallBtn = document.getElementById("endCallBtn");
const chatToggleBtn = document.getElementById("chatToggleBtn");
const closeChatBtn = document.getElementById("closeChatBtn");
const chatOverlay = document.getElementById("chatOverlay");
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const sendChatBtn = document.getElementById("sendChatBtn");
const outOfCoinsModal = document.getElementById("outOfCoinsModal");
const goHomeFromModal = document.getElementById("goHomeFromModal");

// ---------- STATE ----------
const COINS_PER_MINUTE = 2;
const DEDUCT_INTERVAL_SECONDS = 60; // deduct every 60 seconds

const urlParams = new URLSearchParams(window.location.search);
const callId = urlParams.get("callId");
const role = urlParams.get("role"); // "caller" or "callee"

let myUid = null;
let myName = null;
let otherUid = null;
let otherName = null;
let currentCoins = 0;

let localStream = null;
let pc = null;
let callTimerInterval = null;
let coinDeductInterval = null;
let elapsedSeconds = 0;
let isMuted = false;
let callEnded = false;

const rtcConfig = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ]
};

// ---------- INIT ----------
requireAuth(async (user) => {
  myUid = user.uid;

  if (!callId || !role) {
    alert("Invalid call session.");
    window.location.href = "home.html";
    return;
  }

  // Load my profile data (for name + coins)
  const mySnap = await get(ref(db, "users/" + myUid));
  const myData = mySnap.val() || {};
  myName = myData.name || "User";
  currentCoins = myData.coins || 0;
  coinPill.textContent = `🪙 ${currentCoins}`;

  if (currentCoins < COINS_PER_MINUTE) {
    alert("You don't have enough coins to start a call.");
    window.location.href = "home.html";
    return;
  }

  // Load call info to determine the other participant
  const callSnap = await get(ref(db, "calls/" + callId));
  const callData = callSnap.val();
  if (!callData) {
    alert("Call session not found.");
    window.location.href = "home.html";
    return;
  }

  if (role === "caller") {
    otherUid = callData.calleeId;
    otherName = callData.calleeName;
  } else {
    otherUid = callData.callerId;
    otherName = callData.callerName;
  }

  await startCall();
});

// ---------- WEBRTC SETUP ----------
async function startCall() {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    localVideo.srcObject = localStream;
  } catch (err) {
    statusPill.textContent = "Camera/Mic access denied";
    alert("Camera and microphone access is required for video calls.");
    return;
  }

  pc = new RTCPeerConnection(rtcConfig);

  // Add local tracks
  localStream.getTracks().forEach((track) => {
    pc.addTrack(track, localStream);
  });

  // Remote stream
  const remoteStream = new MediaStream();
  remoteVideo.srcObject = remoteStream;

  pc.ontrack = (event) => {
    event.streams[0].getTracks().forEach((track) => {
      remoteStream.addTrack(track);
    });
    statusPill.textContent = "Connected";
    startCallTimer();
    startCoinDeduction();
  };

  // ICE candidates
  const candidatesPath = role === "caller" ? "callerCandidates" : "calleeCandidates";
  const remoteCandidatesPath = role === "caller" ? "calleeCandidates" : "callerCandidates";

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      const candidateRef = push(ref(db, `calls/${callId}/${candidatesPath}`));
      set(candidateRef, event.candidate.toJSON());
    }
  };

  pc.onconnectionstatechange = () => {
    if (["disconnected", "failed", "closed"].includes(pc.connectionState)) {
      if (!callEnded) {
        endCall(false);
      }
    }
  };

  if (role === "caller") {
    // Create offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await update(ref(db, `calls/${callId}`), {
      offer: { type: offer.type, sdp: offer.sdp },
      status: "ringing"
    });

    // Listen for answer
    onValue(ref(db, `calls/${callId}/answer`), async (snapshot) => {
      const answer = snapshot.val();
      if (answer && pc.signalingState !== "stable" && !pc.currentRemoteDescription) {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
      }
    });
  } else {
    // Callee: listen for offer, then create answer
    onValue(ref(db, `calls/${callId}/offer`), async (snapshot) => {
      const offer = snapshot.val();
      if (offer && !pc.currentRemoteDescription) {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await update(ref(db, `calls/${callId}`), {
          answer: { type: answer.type, sdp: answer.sdp },
          status: "active"
        });
      }
    });
  }

  // Listen for remote ICE candidates
  onValue(ref(db, `calls/${callId}/${remoteCandidatesPath}`), (snapshot) => {
    const candidates = snapshot.val();
    if (!candidates) return;
    Object.values(candidates).forEach((candidateData) => {
      if (pc.remoteDescription) {
        pc.addIceCandidate(new RTCIceCandidate(candidateData)).catch(() => {});
      }
    });
  });

  // Listen for call status changes (e.g. other party ended the call)
  onValue(ref(db, `calls/${callId}/status`), (snapshot) => {
    const status = snapshot.val();
    if (status === "ended" && !callEnded) {
      endCall(false);
    }
  });

  // Listen for in-call chat messages
  listenForChat();
}

// ---------- CALL TIMER ----------
function startCallTimer() {
  if (callTimerInterval) return;
  callTimerInterval = setInterval(() => {
    elapsedSeconds++;
    const mins = Math.floor(elapsedSeconds / 60).toString().padStart(2, "0");
    const secs = (elapsedSeconds % 60).toString().padStart(2, "0");
    callTimer.textContent = `${mins}:${secs}`;
  }, 1000);
}

// ---------- COIN DEDUCTION ----------
function startCoinDeduction() {
  if (coinDeductInterval) return;
  coinDeductInterval = setInterval(async () => {
    currentCoins -= COINS_PER_MINUTE;

    if (currentCoins <= 0) {
      currentCoins = 0;
      coinPill.textContent = `🪙 0`;
      await update(ref(db, "users/" + myUid), { coins: 0 });
      showOutOfCoinsModal();
      endCall(true);
      return;
    }

    coinPill.textContent = `🪙 ${currentCoins}`;
    await update(ref(db, "users/" + myUid), { coins: currentCoins });
  }, DEDUCT_INTERVAL_SECONDS * 1000);
}

function showOutOfCoinsModal() {
  outOfCoinsModal.style.display = "flex";
}

goHomeFromModal.addEventListener("click", () => {
  window.location.href = "home.html";
});

// ---------- CHAT ----------
function listenForChat() {
  const chatRef = ref(db, `calls/${callId}/messages`);
  onValue(chatRef, (snapshot) => {
    const messages = snapshot.val() || {};
    const sorted = Object.values(messages).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    chatMessages.innerHTML = sorted.map((msg) => {
      const isMe = msg.senderId === myUid;
      return `<div class="chat-bubble ${isMe ? 'me' : 'other'}">${escapeHTML(msg.text)}</div>`;
    }).join("");

    chatMessages.scrollTop = chatMessages.scrollHeight;
  });
}

sendChatBtn.addEventListener("click", sendChatMessage);
chatInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendChatMessage();
});

async function sendChatMessage() {
  const text = chatInput.value.trim();
  if (!text) return;

  const msgRef = push(ref(db, `calls/${callId}/messages`));
  await set(msgRef, {
    senderId: myUid,
    senderName: myName,
    text,
    timestamp: Date.now()
  });

  chatInput.value = "";
}

chatToggleBtn.addEventListener("click", () => {
  chatOverlay.classList.toggle("open");
});

closeChatBtn.addEventListener("click", () => {
  chatOverlay.classList.remove("open");
});

// ---------- CONTROLS ----------
muteBtn.addEventListener("click", () => {
  if (!localStream) return;
  isMuted = !isMuted;
  localStream.getAudioTracks().forEach((track) => {
    track.enabled = !isMuted;
  });
  muteBtn.textContent = isMuted ? "🔇" : "🎤";
  muteBtn.classList.toggle("active-toggle", isMuted);
});

endCallBtn.addEventListener("click", () => {
  endCall(true);
});

// ---------- END CALL / CLEANUP ----------
async function endCall(notifyOther) {
  if (callEnded) return;
  callEnded = true;

  if (callTimerInterval) clearInterval(callTimerInterval);
  if (coinDeductInterval) clearInterval(coinDeductInterval);

  if (localStream) {
    localStream.getTracks().forEach((track) => track.stop());
  }
  if (pc) {
    pc.close();
  }

  if (notifyOther) {
    try {
      await update(ref(db, `calls/${callId}`), { status: "ended", endedAt: serverTimestamp() });
    } catch (e) {
      // ignore
    }
  }

  // Clean up call data after a short delay (lets both sides read "ended" status)
  setTimeout(() => {
    remove(ref(db, `calls/${callId}`)).catch(() => {});
  }, 3000);

  if (!outOfCoinsModal.style.display || outOfCoinsModal.style.display === "none") {
    window.location.href = "home.html";
  }
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// Clean up on page close
window.addEventListener("beforeunload", () => {
  if (!callEnded) {
    if (localStream) localStream.getTracks().forEach((t) => t.stop());
    if (pc) pc.close();
    update(ref(db, `calls/${callId}`), { status: "ended" }).catch(() => {});
  }
});
