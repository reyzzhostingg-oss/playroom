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
  let mode = "login";
  let client = null;

  const config = window.PLAYROOM_CONFIG || {};
  if (config.SUPABASE_URL && config.SUPABASE_ANON_KEY && window.supabase) {
    client = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
  }

  function setMode(next) {
    mode = next;
    const registering = mode === "register";
    title.textContent = registering ? "Create your account." : "Welcome back.";
    subtitle.textContent = registering ? "Buat akun dan mulai kumpulkan momen seru." : "Masuk dan lanjutkan keseruanmu.";
    nameField.classList.toggle("hidden", !registering);
    nameInput.required = registering;
    submit.innerHTML = registering ? 'Buat akun <span>↗</span>' : 'Masuk ke PLAYROOM <span>↗</span>';
    document.querySelectorAll("[data-auth-tab]").forEach(b => b.classList.toggle("active", b.dataset.authTab === mode));
    message.textContent = client ? "Akun akan disimpan dengan aman melalui Supabase Auth." : "Demo tampilan. Hubungkan Supabase untuk mengaktifkan akun sungguhan.";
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
  document.querySelectorAll("[data-open-auth]").forEach(b => b.addEventListener("click", () => open(b.dataset.openAuth)));
  document.querySelectorAll("[data-close-auth]").forEach(b => b.addEventListener("click", close));
  document.querySelectorAll("[data-auth-tab]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.authTab)));
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!client) {
      message.textContent = "Login belum aktif. Isi konfigurasi Supabase di frontend/js/config.js terlebih dahulu.";
      return;
    }
    submit.disabled = true;
    submit.textContent = "Memproses...";
    try {
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      let result;
      if (mode === "register") {
        result = await client.auth.signUp({
          email, password,
          options: {
            data: { username: nameInput.value.trim() },
            emailRedirectTo: "https://playroom-eta.vercel.app/"
          }
        });
      } else {
        result = await client.auth.signInWithPassword({ email, password });
      }
      if (result.error) throw result.error;
      message.textContent = mode === "register"
        ? "Pendaftaran berhasil. Cek email untuk verifikasi jika diminta."
        : "Berhasil masuk! Sistem dashboard pemain akan diaktifkan pada tahap berikutnya.";
    } catch (err) {
      message.textContent = err.message || "Tidak dapat memproses akun.";
    } finally {
      submit.disabled = false;
      setMode(mode);
    }
  });
  window.PLAYROOM_AUTH = { open, close };
})();
