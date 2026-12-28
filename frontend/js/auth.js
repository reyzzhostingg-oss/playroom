import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

(() => {
  const modal = document.getElementById("authModal");
  const title = document.getElementById("authTitle");
  const subtitle = document.getElementById("authSubtitle");
  const form = document.getElementById("authForm");
  const nameField = document.getElementById("nameField");
  const nameInput = document.getElementById("authName");
  const emailInput = document.getElementById("authEmail");
  const passwordInput = document.getElementById("authPassword");
  const submit = document.getElementById("authSubmit");
  const message = document.getElementById("authMessage");
  if (!modal || !form) return;

  const firebaseConfig = {
    apiKey: "AIzaSyCmvC4AuhylS7aZPkUwY0iIPa2oX0y1OC8",
    authDomain: "playroom-55682.firebaseapp.com",
    projectId: "playroom-55682",
    storageBucket: "playroom-55682.firebasestorage.app",
    messagingSenderId: "139937948369",
    appId: "1:139937948369:web:3ecd45cb443f6d5527dbf0",
    measurementId: "G-HR95YQZ1YL"
  };

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  let mode = "login";

  function setMode(next) {
    mode = next;
    const registering = mode === "register";
    title.textContent = registering ? "Create your account." : "Welcome back.";
    subtitle.textContent = registering
      ? "Buat akun dan mulai kumpulkan momen seru."
      : "Masuk dan lanjutkan keseruanmu.";
    nameField.classList.toggle("hidden", !registering);
    nameInput.required = registering;
    passwordInput.autocomplete = registering ? "new-password" : "current-password";
    submit.innerHTML = registering
      ? 'Buat akun <span>↗</span>'
      : 'Masuk ke PLAYROOM <span>↗</span>';
    document.querySelectorAll("[data-auth-tab]").forEach(button => {
      button.classList.toggle("active", button.dataset.authTab === mode);
    });
    message.textContent = "Login dan pendaftaran menggunakan Firebase Authentication.";
  }

  function open(next) {
    setMode(next || "login");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function close() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  document.querySelectorAll("[data-open-auth]").forEach(button =>
    button.addEventListener("click", () => open(button.dataset.openAuth))
  );
  document.querySelectorAll("[data-close-auth]").forEach(button =>
    button.addEventListener("click", close)
  );
  document.querySelectorAll("[data-auth-tab]").forEach(button =>
    button.addEventListener("click", () => setMode(button.dataset.authTab))
  );
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") close();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    submit.disabled = true;
    submit.textContent = "Memproses...";
    message.textContent = "Menghubungkan ke Firebase...";

    try {
      const email = emailInput.value.trim();
      const password = passwordInput.value;

      if (mode === "register") {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        const username = nameInput.value.trim();
        if (username) await updateProfile(credential.user, { displayName: username });
        await sendEmailVerification(credential.user, {
          url: "https://playroom-eta.vercel.app/",
          handleCodeInApp: false
        });
        message.textContent = "Akun berhasil dibuat. Silakan cek email untuk verifikasi sebelum masuk.";
      } else {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        if (!credential.user.emailVerified) {
          message.textContent = "Email belum diverifikasi. Cek kotak masuk atau folder spam, lalu klik tautan verifikasi.";
          return;
        }
        message.textContent = "Berhasil masuk ke PLAYROOM!";
        close();
      }
    } catch (error) {
      const messages = {
        "auth/email-already-in-use": "Email ini sudah terdaftar. Coba masuk.",
        "auth/invalid-email": "Format email tidak valid.",
        "auth/weak-password": "Password terlalu lemah. Gunakan minimal 8 karakter.",
        "auth/invalid-credential": "Email atau password salah.",
        "auth/user-not-found": "Akun tidak ditemukan. Silakan daftar terlebih dahulu.",
        "auth/wrong-password": "Password salah.",
        "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi nanti.",
        "auth/unauthorized-domain": "Domain website belum diizinkan di Firebase Authentication.",
        "auth/operation-not-allowed": "Metode Email/Password belum diaktifkan di Firebase Console."
      };
      message.textContent = messages[error.code] || error.message || "Tidak dapat memproses akun.";
    } finally {
      submit.disabled = false;
      submit.innerHTML = mode === "register"
        ? 'Buat akun <span>↗</span>'
        : 'Masuk ke PLAYROOM <span>↗</span>';
    }
  });

  window.PLAYROOM_AUTH = { open, close };
})();
