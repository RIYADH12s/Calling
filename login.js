import {
  auth,
  db,
  signInWithEmailAndPassword,
  ref,
  update,
  serverTimestamp,
  onAuthStateChanged
} from "./firebase-config.js";

window.__loginModuleLoaded = true;
console.log("login.js loaded successfully");

const errorMsg = document.getElementById("errorMsg");
const loginBtn = document.getElementById("loginBtn");

// If already logged in, redirect to home
onAuthStateChanged(auth, (user) => {
  if (user) {
    window.location.href = "home.html";
  }
});

loginBtn.addEventListener("click", async () => {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  errorMsg.textContent = "";

  if (!email || !password) {
    errorMsg.textContent = "Please fill in all fields.";
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "Logging in...";

  try {
    const userCred = await signInWithEmailAndPassword(auth, email, password);
    const uid = userCred.user.uid;

    // Mark user online
    await update(ref(db, "users/" + uid), {
      status: "online",
      lastSeen: serverTimestamp()
    });

    window.location.href = "home.html";
  } catch (err) {
    console.error("Login error:", err);
    errorMsg.textContent = mapError(err.code);
    loginBtn.disabled = false;
    loginBtn.textContent = "Login";
  }
});

function mapError(code) {
  switch (code) {
    case "auth/invalid-email":
      return "Invalid email address.";
    case "auth/user-not-found":
      return "No account found with this email.";
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in Firebase Console.";
    case "auth/network-request-failed":
      return "Network error. Check your internet connection.";
    case "PERMISSION_DENIED":
      return "Database permission denied. Check Firebase Realtime Database rules.";
    default:
      return code ? `Login failed: ${code}` : "Login failed. Please try again.";
  }
}
