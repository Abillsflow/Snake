/* =========================================================
   FIREBASE INITIALIZATION + FIRESTORE
========================================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
  increment
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDEUuzGdR1oOuCRQytxwZ_XBQvqvtQ0cXM",
  authDomain: "snakesol.firebaseapp.com",
  projectId: "snakesol",
  storageBucket: "snakesol.firebasestorage.app",
  messagingSenderId: "974054593805",
  appId: "1:974054593805:web:25ed100f159c1a36598c44",
  measurementId: "G-NJ0PR4K55N"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

console.log("🔥 Firebase & Firestore Loaded!");

/* =========================================================
   DOM ELEMENTS
========================================================= */

const loginBtn = document.getElementById("loginBtn");
const loginModal = document.getElementById("loginModal");
const closeModal = document.getElementById("closeModal");
const confirmLogin = document.getElementById("confirmLogin");
const usernameInput = document.getElementById("usernameInput");

const welcomeText = document.getElementById("welcomeText");
const connectWalletBtn = document.getElementById("connectWallet");
const walletAddressDisplay = document.getElementById("walletAddress");

const copyWalletBtn = document.getElementById("copyWalletBtn");
const depositBtn = document.getElementById("depositBtn");

const withdrawBtn = document.getElementById("withdrawBtn");
const withdrawModal = document.getElementById("withdrawModal");
const withdrawAmount = document.getElementById("withdrawAmount");
const withdrawCancel = document.getElementById("withdrawCancel");
const withdrawConfirm = document.getElementById("withdrawConfirm");

const totalDeposits = document.getElementById("totalDeposits");
const userBalanceEl = document.getElementById("userBalance");
const lastTransaction = document.getElementById("lastTransaction");

const leaderboardList = document.getElementById("leaderboard");
const loadingOverlay = document.getElementById("loadingOverlay");

/* =========================================================
   GLOBAL VALUES
========================================================= */

let currentUsername = localStorage.getItem("snakesol_username") || null;
let totalDepositsValue = 0;
let balanceValue = 0;

/* =========================================================
   HELPER FUNCTIONS
========================================================= */

const showLoading = (state) => {
  loadingOverlay.style.display = state ? "flex" : "none";
};

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerText = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add("show"), 50);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 2000);
}

/* =========================================================
   FIRESTORE LOGIC (USERS, WALLETS, DEPOSITS, WITHDRAWALS)
========================================================= */

async function upsertUser(username) {
  const ref = doc(db, "users", username);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    await updateDoc(ref, {
      lastLogin: serverTimestamp()
    });
  } else {
    await setDoc(ref, {
      username,
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp(),
      balance: 0
    });
  }
}

async function upsertWallet(username, address, amount = 0) {
  const ref = doc(db, "wallets", username);

  await setDoc(ref, {
    userId: username,
    address,
    totalDeposits: increment(amount),
    updatedAt: serverTimestamp()
  }, { merge: true });
}

async function recordDeposit(username, amount) {
  await addDoc(collection(db, "deposits"), {
    userId: username,
    amount,
    createdAt: serverTimestamp()
  });
}

async function recordWithdrawal(username, amount) {
  await addDoc(collection(db, "withdrawals"), {
    userId: username,
    amount,
    createdAt: serverTimestamp()
  });
}

async function loadUserStats(username) {
  const userRef = doc(db, "users", username);
  const walletRef = doc(db, "wallets", username);

  const userSnap = await getDoc(userRef);
  const walletSnap = await getDoc(walletRef);

  if (userSnap.exists()) {
    balanceValue = userSnap.data().balance || 0;
    userBalanceEl.innerText = `${balanceValue} SOL`;
  }

  if (walletSnap.exists()) {
    const data = walletSnap.data();
    totalDepositsValue = data.totalDeposits || 0;
    totalDeposits.innerText = `${totalDepositsValue} SOL`;
    lastTransaction.innerText = "Updated now";
  }
}

async function loadLeaderboard() {
  const q = query(
    collection(db, "wallets"),
    orderBy("totalDeposits", "desc"),
    limit(3)
  );

  const snap = await getDocs(q);
  leaderboardList.innerHTML = "";

  let rank = 1;
  snap.forEach((docSnap) => {
    const d = docSnap.data();

    const li = document.createElement("li");
    li.innerHTML = `${rank}. ${docSnap.id} — <span>${d.totalDeposits} SOL</span>`;
    leaderboardList.appendChild(li);

    rank++;
  });
}

/* =========================================================
   LOGIN SYSTEM
========================================================= */

loginBtn.addEventListener("click", () => loginModal.style.display = "flex");
closeModal.addEventListener("click", () => loginModal.style.display = "none");

confirmLogin.addEventListener("click", async () => {
  const username = usernameInput.value.trim();
  if (!username) return alert("Enter username");

  currentUsername = username;
  localStorage.setItem("snakesol_username", username);

  loginModal.style.display = "none";
  welcomeText.innerText = `👋 Welcome, ${username}!`;

  loginBtn.innerText = "Logout";
  loginBtn.onclick = logoutUser;

  await upsertUser(username);
  await loadUserStats(username);
});

function logoutUser() {
  currentUsername = null;
  localStorage.removeItem("snakesol_username");

  welcomeText.innerText = "👋 Welcome, guest!";
  loginBtn.innerText = "Login";
  loginBtn.onclick = () => (loginModal.style.display = "flex");

  userBalanceEl.innerText = "0 SOL";
  totalDeposits.innerText = "0 SOL";
  lastTransaction.innerText = "None";
}

window.addEventListener("click", (e) => {
  if (e.target === loginModal) loginModal.style.display = "none";
});

/* =========================================================
   RESTORE SESSION ON RELOAD
========================================================= */

(async function restore() {
  if (currentUsername) {
    welcomeText.innerText = `👋 Welcome, ${currentUsername}!`;
    loginBtn.innerText = "Logout";
    loginBtn.onclick = logoutUser;
    await loadUserStats(currentUsername);
  }
  await loadLeaderboard();
})();

/* =========================================================
   PHANTOM WALLET CONNECTION
========================================================= */

function getProvider() {
  if ("phantom" in window) {
    const provider = window.phantom?.solana;
    if (provider?.isPhantom) return provider;
  }
  return null;
}

connectWalletBtn.addEventListener("click", async () => {
  const provider = getProvider();

  if (!provider) {
    alert("Install Phantom Wallet");
    return window.open("https://phantom.app/", "_blank");
  }

  try {
    const res = await provider.connect();
    const address = res.publicKey.toString();

    walletAddressDisplay.innerText = address;
    connectWalletBtn.innerText = "Connected ✅";
    connectWalletBtn.disabled = true;
    copyWalletBtn.style.display = "inline-block";

    if (currentUsername) {
      await upsertWallet(currentUsername, address, 0);
    }

    showToast("Wallet Connected!");
  } catch (e) {
    alert("Wallet connection failed");
  }
});

/* COPY WALLET */
copyWalletBtn.addEventListener("click", () => {
  navigator.clipboard.writeText(walletAddressDisplay.innerText);
  showToast("Copied!");
});

/* =========================================================
   DEPOSIT (DEMO ONLY)
========================================================= */

depositBtn.addEventListener("click", async () => {
  if (!currentUsername) return alert("Login first");
  if (walletAddressDisplay.innerText === "Not Connected") return alert("Connect wallet");

  const amount = 1;

  showLoading(true);

  await recordDeposit(currentUsername, amount);
  await upsertWallet(currentUsername, walletAddressDisplay.innerText, amount);

  const userRef = doc(db, "users", currentUsername);
  await updateDoc(userRef, {
    balance: increment(amount)
  });

  balanceValue += amount;
  totalDepositsValue += amount;

  userBalanceEl.innerText = `${balanceValue} SOL`;
  totalDeposits.innerText = `${totalDepositsValue} SOL`;
  lastTransaction.innerText = `Deposited ${amount} SOL`;

  await loadLeaderboard();
  showToast("Deposit Successful (Demo)");

  showLoading(false);
});

/* =========================================================
   WITHDRAW SYSTEM
========================================================= */

withdrawBtn.addEventListener("click", () => {
  if (!currentUsername) return alert("Login first");
  withdrawModal.style.display = "flex";
});

withdrawCancel.addEventListener("click", () => {
  withdrawModal.style.display = "none";
});

withdrawConfirm.addEventListener("click", async () => {
  const amount = parseFloat(withdrawAmount.value);

  if (isNaN(amount) || amount < 1) return alert("Minimum withdrawal is 1 SOL");
  if (amount > balanceValue) return alert("Insufficient balance");

  withdrawModal.style.display = "none";
  showLoading(true);

  await recordWithdrawal(currentUsername, amount);

  const userRef = doc(db, "users", currentUsername);
  await updateDoc(userRef, {
    balance: increment(-amount)
  });

  balanceValue -= amount;
  userBalanceEl.innerText = `${balanceValue} SOL`;

  showToast("Withdrawal Requested");
  showLoading(false);
});

/* =========================================================
   PARTICLE BACKGROUND
========================================================= */

const canvas = document.getElementById("particleCanvas");
const ctx = canvas.getContext("2d");

let particlesArray = [];
canvas.width = innerWidth;
canvas.height = innerHeight;

const colors = ["#00ffa3", "#9945ff", "#14f195", "#512da8"];

class Particle {
  constructor() {
    this.x = Math.random() * canvas.width;
    this.y = Math.random() * canvas.height;
    this.size = Math.random() * 3 + 1;
    this.color = colors[Math.floor(Math.random() * colors.length)];
    this.speedX = (Math.random() - 0.5) * 0.6;
    this.speedY = (Math.random() - 0.5) * 0.6;
  }
  update() {
    this.x += this.speedX;
    this.y += this.speedY;

    if (this.x < 0 || this.x > canvas.width) this.x = Math.random() * canvas.width;
    if (this.y < 0 || this.y > canvas.height) this.y = Math.random() * canvas.height;
  }
  draw() {
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 15;
    ctx.shadowColor = this.color;
    ctx.fill();
  }
}

function initParticles() {
  particlesArray = [];
  for (let i = 0; i < 120; i++) {
    particlesArray.push(new Particle());
  }
}

function animateParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particlesArray.forEach((p) => {
    p.update();
    p.draw();
  });
  requestAnimationFrame(animateParticles);
}

initParticles();
animateParticles();

window.addEventListener("resize", () => {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  initParticles();
});
