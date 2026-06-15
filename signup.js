import {
  auth,
  db,
  createUserWithEmailAndPassword,
  ref,
  set,
  serverTimestamp,
  onAuthStateChanged
} from "./firebase-config.js";

window.__signupModuleLoaded = true;
console.log("signup.js loaded successfully");

const errorMsg = document.getElementById("errorMsg");
const signupBtn = document.getElementById("signupBtn");

const STARTING_COINS = 50; // default coin balance for new users

// If already logged in, redirect to home
onAuthStateChanged(auth, (user) => {
  if (user) {
    window.location.href = "home.html";
  }
});

signupBtn.addEventListener("click", async () => {
  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  errorMsg.textContent = "";

  if (!name || !email || !password) {
    errorMsg.textContent = "Please fill in all fields.";
    return;
  }

  if (password.length < 6) {
    errorMsg.textContent = "Password must be at least 6 characters.";
    return;
  }

  signupBtn.disabled = true;
  signupBtn.textContent = "Creating account...";

  try {
    const userCred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = userCred.user.uid;

    // Create user profile in Realtime Database
    await set(ref(db, "users/" + uid), {
      name,
      email,
      coins: STARTING_COINS,
      status: "online",
      profilePic: "",
      createdAt: serverTimestamp(),
      lastSeen: serverTimestamp()
    });

    window.location.href = "home.html";
  } catch (err) {
    console.error("Signup error:", err);
    errorMsg.textContent = mapError(err.code);
    signupBtn.disabled = false;
    signupBtn.textContent = "Sign Up";
  }
});

function mapError(code) {
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/invalid-email":
      return "Invalid email address.";
    case "auth/weak-password":
      return "Password is too weak.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in Firebase Console.";
    case "auth/network-request-failed":
      return "Network error. Check your internet connection.";
    case "PERMISSION_DENIED":
      return "Database permission denied. Check Firebase Realtime Database rules.";
    default:
      return code ? `Sign up failed: ${code}` : "Sign up failed. Please try again.";
  }
}
