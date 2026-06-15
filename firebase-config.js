// Firebase configuration and initialization (shared across all pages)
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js";
import {
  getDatabase,
  ref,
  set,
  get,
  update,
  push,
  onValue,
  onDisconnect,
  serverTimestamp,
  remove,
  child
} from "https://www.gstatic.com/firebasejs/12.14.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDQ6bQQr_SrSx950oSEO6FnXscLXUlqIxs",
  authDomain: "callingapp-e8a8a.firebaseapp.com",
  databaseURL: "https://callingapp-e8a8a-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "callingapp-e8a8a",
  storageBucket: "callingapp-e8a8a.firebasestorage.app",
  messagingSenderId: "157798349343",
  appId: "1:157798349343:web:dc5e07ddb21d7b7e96332a",
  measurementId: "G-0R61XCRZ7B"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

export {
  app,
  auth,
  db,
  // auth functions
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  // database functions
  ref,
  set,
  get,
  update,
  push,
  onValue,
  onDisconnect,
  serverTimestamp,
  remove,
  child
};
