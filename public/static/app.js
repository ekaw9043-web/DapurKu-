"use strict";

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "dapurku.resep-tersimpan.v1";
const esc = (value) => String(value ?? "").replace(/[&<>"]/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
}[c]));

const SARAN = ["ayam", "telur", "tahu", "tempe", "bayam", "wortel", "kentang", "ikan", "tomat", "jamur", "kol", "udang"];
const SARAN_BUMBU = ["garam", "gula", "merica", "kaldu bubuk", "bawang merah", "bawang putih", "cabai", "minyak goreng", "kecap manis", "kecap asin", "saus tiram", "saus sambal", "saus tomat", "terasi", "minyak wijen"];
const METODE = [
  ["tumis", "🥘", "Tumis"],
  ["goreng", "🍳", "Goreng"],
  ["kukus", "♨️", "Kukus"],
  ["berkuah", "🍲", "Berkuah"],
  ["panggang", "🔥", "Panggang"],
  ["rebus", "🫕", "Rebus"],
  ["bakar", "🍢", "Bakar"],
];
const PREFERENSI = ["vegetarian", "rendah kalori", "tidak pedas", "tinggi protein"];
const state = { bahan: [], bumbuTersedia: [], metode: "tumis", pref: [], lastGenerated: null, saved: [], chatHistory: [] };

function muatSimpanan() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    if (error instanceof DOMException && error.name === "SecurityError") {
      throw new Error("Browser tidak mengizinkan penyimpanan lokal.");
    }
    throw error;
  }

  let recipes;
  try {
    recipes = JSON.parse(raw || "[]");
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("Data simpanan browser rusak dan tidak bisa dibaca.");
    }
    throw error;
  }
  if (!Array.isArray(recipes)) throw new Error("Format simpanan browser tidak valid.");

  state.saved = recipes;
  $("saved-count").textContent = String(recipes.length);
  return recipes;
}

function simpanSimpanan() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.saved));
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      throw new Error("Penyimpanan browser penuh. Hapus beberapa resep tersimpan.");
    }
    if (error instanceof DOMException && error.name === "SecurityError") {
      throw new Error("Browser tidak mengizinkan penyimpanan lokal.");
    }
    throw error;
  }
}

function renderBahan() {
  $("tags").innerHTML = state.bahan.length
    ? state.bahan.map((item, index) =>
      `<button class="ingredient-tag" type="button" data-hapus="${index}" aria-label="Hapus ${esc(item)}">${esc(item)} <span aria-hidden="true">×</span></button>`
    ).join("")
    : '<span class="muted tag-empty">Belum ada bahan dipilih.</span>';
}

function renderBumbuTersedia() {
  $("bumbu-tags").innerHTML = state.bumbuTersedia.length
    ? state.bumbuTersedia.map((item, index) =>
      `<button class="ingredient-tag available-tag" type="button" data-hapus-bumbu="${index}" aria-label="Hapus ${esc(item)} dari daftar bumbu tersedia">${esc(item)} <span aria-hidden="true">×</span></button>`
    ).join("")
    : '<span class="muted tag-empty">Belum ada bumbu dipilih. Pilih dari daftar di bawah.</span>';
}

function renderPilihan() {
  $("sug").innerHTML = SARAN.map((item) =>
    `<button class="suggestion" type="button" data-saran="${item}" ${state.bahan.includes(item) ? "disabled" : ""}>+ ${item}</button>`
  ).join("");
  $("bumbu-sug").innerHTML = SARAN_BUMBU.map((item) => {
    const selected = state.bumbuTersedia.includes(item);
    return `<button class="suggestion ${selected ? "selected" : ""}" type="button" data-bumbu="${item}" aria-pressed="${selected}">${selected ? "✓" : "+"} ${item}</button>`;
  }).join("");
  $("meth").innerHTML = METODE.map(([id, icon, name]) =>
    `<button class="method-card ${state.metode === id ? "selected" : ""}" type="button" data-metode="${id}" aria-pressed="${state.metode === id}"><span class="method-icon">${icon}</span><span>${name}</span></button>`
  ).join("");
  $("pref").innerHTML = PREFERENSI.map((item) =>
    `<button class="preference ${state.pref.includes(item) ? "selected" : ""}" type="button" data-pref="${item}" aria-pressed="${state.pref.includes(item)}">${item}</button>`
  ).join("");
}

function renderHasil(data, sudahTersimpan = false) {
  const recipes = data.resep || [];
  const isPackage = recipes.length > 1;
  $("empty-results").classList.add("hidden");
  $("res").innerHTML = `<div class="results-heading"><div><p class="eyebrow">${isPackage ? "MENU YANG COCOK DISAJIKAN BERSAMA" : "IDE MENU UNTUKMU"}</p><h2>${isPackage ? "Paket menu untukmu" : "Hidangan pilihanmu"}</h2></div><span class="recipe-count">${recipes.length} hidangan</span></div>` +
    recipes.map((recipe, index) => {
      const nutrition = recipe.gizi_per_porsi;
      const menuNumber = String(index + 1).padStart(2, "0");
      return `<article class="recipe-card">
        <div class="recipe-card-top"><span class="recipe-index">HIDANGAN ${menuNumber}</span><span class="dish-role">${esc(recipe.jenis_menu || "Hidangan")}</span><span class="recipe-time">◷ ${esc(recipe.waktu || "Waktu fleksibel")}</span></div>
        <h3>${esc(recipe.nama)}</h3>
        <p class="recipe-description">${esc(recipe.deskripsi)}</p>
        <div class="serving-banner"><span>🍽</span> Takaran bahan untuk <b>${esc(data.porsi)} porsi</b></div>
        ${recipe.bahan_kurang.length ? `<div class="missing-ingredients"><b>Perlu disiapkan, termasuk bumbu/saus:</b> ${recipe.bahan_kurang.map(esc).join(", ")}</div>` : ""}
        <div class="nutrition-panel">
          <div class="calorie-stat"><span>Energi per porsi</span><strong>${esc(nutrition.kalori_kkal)} <small>kkal</small></strong></div>
          <div class="nutrition-grid">
            <div><span>Protein</span><b>${esc(nutrition.protein_g)} g</b></div>
            <div><span>Lemak</span><b>${esc(nutrition.lemak_g)} g</b></div>
            <div><span>Karbo</span><b>${esc(nutrition.karbohidrat_g)} g</b></div>
            <div><span>Serat</span><b>${esc(nutrition.serat_g)} g</b></div>
          </div>
        </div>
        <div class="recipe-actions">
          <button class="button button-outline save-recipe-button" type="button" data-simpan="${index}" ${sudahTersimpan ? "disabled" : ""}>${sudahTersimpan ? "✓ Sudah tersimpan" : "♡ Simpan resep"}</button>
          <span class="save-feedback" data-feedback="${index}" role="status"></span>
        </div>
        <details class="recipe-details">
          <summary>Lihat bahan & langkah memasak</summary>
          <div class="details-content">
            <h4>Bahan untuk ${esc(data.porsi)} porsi</h4>
            <ul class="ingredient-list">${recipe.bahan.map((item) => `<li><span>${esc(item.nama)}</span><b>${esc(item.jumlah)}</b></li>`).join("")}</ul>
            <h4>Langkah memasak</h4>
            <ol class="cooking-steps">${recipe.langkah.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
            ${recipe.tips ? `<div class="recipe-tip"><span>✦ Tips</span><p>${esc(recipe.tips)}</p></div>` : ""}
          </div>
        </details>
      </article>`;
    }).join("") + '<p class="nutrition-disclaimer">Kalori dan nilai gizi merupakan estimasi per porsi, bukan hasil analisis laboratorium.</p>';
}

function renderSimpanan() {
  $("saved-list").innerHTML = state.saved.length
    ? state.saved.map((item) => {
      const method = METODE.find(([id]) => id === item.metode);
      const methodName = method ? method[2] : item.metode;
      return `<article class="saved-recipe">
        <div>
          <h3>${esc(item.resep.nama)}</h3>
          <p>${esc(methodName)} · ${esc(item.porsi)} porsi · ${esc(item.resep.gizi_per_porsi.kalori_kkal)} kkal/porsi</p>
        </div>
        <div class="saved-recipe-actions">
          <button class="button button-outline button-small" type="button" data-buka-simpan="${esc(item.id)}">Buka</button>
          <button class="button button-outline button-small remove-saved-button" type="button" data-hapus-simpan="${esc(item.id)}">Hapus</button>
        </div>
      </article>`;
    }).join("")
    : '<p class="saved-empty">Belum ada resep tersimpan. Simpan resep dari hasil rekomendasi.</p>';
}

function tambahTeksInlineChat(parent, content) {
  const markdown = /(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_)/g;
  let posisi = 0;
  let cocok;
  while ((cocok = markdown.exec(content))) {
    if (cocok.index > posisi) {
      parent.append(document.createTextNode(content.slice(posisi, cocok.index)));
    }
    const token = cocok[0];
    const tebal = token.startsWith("**") || token.startsWith("__");
    const elemen = document.createElement(tebal ? "strong" : "em");
    elemen.textContent = token.slice(tebal ? 2 : 1, tebal ? -2 : -1);
    parent.append(elemen);
    posisi = markdown.lastIndex;
  }
  parent.append(document.createTextNode(content.slice(posisi)));
}

function renderJawabanChat(parent, content) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  let paragraph = [];
  let list = null;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const item = document.createElement("p");
    tambahTeksInlineChat(item, paragraph.join(" "));
    parent.append(item);
    paragraph = [];
  };

  for (const line of lines) {
    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    const heading = line.match(/^\s*#{1,3}\s+(.+)$/);
    const itemText = bullet?.[1] || numbered?.[1];

    if (itemText) {
      flushParagraph();
      const tag = bullet ? "ul" : "ol";
      if (!list || list.tagName.toLowerCase() !== tag) {
        list = document.createElement(tag);
        parent.append(list);
      }
      const item = document.createElement("li");
      tambahTeksInlineChat(item, itemText.trim());
      list.append(item);
    } else if (!line.trim()) {
      flushParagraph();
      list = null;
    } else if (heading) {
      flushParagraph();
      list = null;
      const item = document.createElement("p");
      item.className = "chat-answer-heading";
      tambahTeksInlineChat(item, heading[1].trim());
      parent.append(item);
    } else {
      list = null;
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
}

function tambahPesanChat(role, content) {
  const message = document.createElement("article");
  message.className = `chat-bubble ${role}`;
  const label = document.createElement("span");
  label.textContent = role === "user" ? "Kamu" : "Teman Dapur AI";
  const text = document.createElement(role === "user" ? "p" : "div");
  if (role === "user") {
    text.textContent = content;
  } else {
    text.className = "chat-answer";
    renderJawabanChat(text, content);
  }
  message.append(label, text);
  $("chat-messages").append(message);
  $("chat-messages").scrollTop = $("chat-messages").scrollHeight;
  return message;
}

function resetChat() {
  state.chatHistory = [];
  $("chat-messages").replaceChildren();
  tambahPesanChat(
    "assistant",
    "Halo! Ada yang ingin kamu tanyakan soal masak hari ini? Aku bisa bantu menyesuaikan resep dengan bahan yang kamu punya."
  );
  $("chat-status").textContent = "";
}

function aturChatbot(terbuka) {
  $("chatbot").classList.toggle("hidden", !terbuka);
  $("chat-toggle").setAttribute("aria-expanded", String(terbuka));
  $("chat-toggle").setAttribute(
    "aria-label",
    terbuka ? "Tutup chatbot Teman Dapur AI" : "Buka chatbot Teman Dapur AI",
  );
  $("chat-toggle-label").textContent = terbuka ? "Tutup chat" : "Tanya AI";
  if (terbuka) {
    $("chat-input").focus();
  } else {
    $("chat-toggle").focus();
  }
}

async function kirimPesanChat(event) {
  event.preventDefault();
  const input = $("chat-input");
  const pesan = input.value.trim();
  if (!pesan) return;

  const history = state.chatHistory.slice(-6);
  const userMessage = tambahPesanChat("user", pesan);
  const button = $("chat-send");
  button.disabled = true;
  $("chat-reset").disabled = true;
  input.disabled = true;
  $("chat-status").textContent = "Teman Dapur AI sedang menyiapkan jawaban...";
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pesan,
        riwayat: history,
        konteks: {
          bahan: state.bahan,
          bumbu_tersedia: state.bumbuTersedia,
          metode: state.metode,
          porsi: Number($("porsi").value) || 2,
          menu: (state.lastGenerated?.resep || []).slice(0, 20).map((recipe) => recipe.nama),
        },
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Pesan belum berhasil dikirim.");
    if (typeof data.jawaban !== "string" || !data.jawaban.trim()) {
      throw new Error("Teman Dapur AI belum memberikan jawaban. Coba lagi.");
    }

    const jawaban = data.jawaban.trim();
    tambahPesanChat("assistant", jawaban);
    state.chatHistory.push(
      { role: "user", content: pesan },
      { role: "assistant", content: jawaban.slice(0, 1000) },
    );
    state.chatHistory = state.chatHistory.slice(-6);
    input.value = "";
    $("chat-status").textContent = "";
  } catch (error) {
    userMessage.remove();
    input.value = pesan;
    $("chat-status").textContent = error.message || "Tidak bisa terhubung ke server.";
  } finally {
    button.disabled = false;
    $("chat-reset").disabled = false;
    input.disabled = false;
    input.focus();
  }
}

function tampilkanSimpanan() {
  const panel = $("saved-panel");
  panel.classList.toggle("hidden");
  if (panel.classList.contains("hidden")) return;
  $("saved-error").textContent = "";
  try {
    muatSimpanan();
    renderSimpanan();
  } catch (error) {
    $("saved-list").innerHTML = "";
    $("saved-error").textContent = error.message || "Tidak bisa memuat resep tersimpan.";
  }
}

function simpanResep(index, button) {
  const result = state.lastGenerated;
  const recipe = result && result.resep[index];
  if (!recipe) return;

  const signature = JSON.stringify({ resep: recipe, porsi: result.porsi, metode: result.metode });
  const duplicate = state.saved.some((item) =>
    JSON.stringify({ resep: item.resep, porsi: item.porsi, metode: item.metode }) === signature
  );
  const feedback = document.querySelector(`[data-feedback="${index}"]`);
  if (duplicate) {
    button.disabled = true;
    button.textContent = "✓ Sudah tersimpan";
    feedback.textContent = "Resep ini sudah ada di simpanan.";
    return;
  }

  const item = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    porsi: result.porsi,
    metode: result.metode,
    resep: recipe,
  };
  state.saved.unshift(item);
  try {
    simpanSimpanan();
  } catch (error) {
    state.saved.shift();
    feedback.textContent = error.message || "Tidak bisa menyimpan resep.";
    return;
  }

  button.disabled = true;
  button.textContent = "✓ Tersimpan";
  feedback.textContent = "Resep tersimpan di browser ini.";
  if (!$("saved-panel").classList.contains("hidden")) renderSimpanan();
}

function bukaResepTersimpan(id) {
  const item = state.saved.find((recipe) => recipe.id === id);
  if (!item) return;
  $("saved-panel").classList.add("hidden");
  renderHasil({ porsi: item.porsi, resep: [item.resep] }, true);
  $("res").scrollIntoView({ behavior: "smooth", block: "start" });
}

function hapusResepTersimpan(id) {
  const oldSaved = state.saved;
  state.saved = state.saved.filter((item) => item.id !== id);
  try {
    simpanSimpanan();
    $("saved-count").textContent = String(state.saved.length);
    $("saved-error").textContent = "";
    renderSimpanan();
  } catch (error) {
    state.saved = oldSaved;
    $("saved-error").textContent = error.message || "Tidak bisa menghapus resep.";
  }
}

async function cariResep() {
  const button = $("find");
  $("err").textContent = "";
  if (!state.bahan.length) {
    $("err").textContent = "Tambahkan minimal satu bahan terlebih dahulu.";
    $("ig").focus();
    return;
  }
  const porsi = Math.max(1, Math.min(20, Number($("porsi").value) || 1));
  const jumlahMenu = Number($("jumlah-menu").value);
  if (!Number.isSafeInteger(jumlahMenu) || jumlahMenu < 1) {
    $("err").textContent = "Masukkan jumlah hidangan berupa bilangan bulat minimal 1.";
    $("jumlah-menu").focus();
    return;
  }
  $("porsi").value = porsi;
  button.disabled = true;
  button.innerHTML = '<span class="spinner" aria-hidden="true"></span> Sedang meracik menu...';
  $("res").innerHTML = "";
  $("empty-results").classList.remove("hidden");
  $("empty-results").innerHTML = '<div class="placeholder-icon loading-icon">🥣</div><h2>Chef AI sedang berkreasi</h2><p>Menyiapkan resep dan takaran untukmu. Biasanya hanya perlu beberapa saat.</p>';
  try {
    const metode = state.metode;
    const response = await fetch("/api/rekomendasi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bahan: state.bahan,
        bumbu_tersedia: state.bumbuTersedia,
        metode,
        preferensi: state.pref,
        porsi,
        jumlah_menu: jumlahMenu,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Terjadi kesalahan saat membuat resep.");
    state.lastGenerated = { ...data, metode };
    renderHasil(data);
    $("res").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    $("empty-results").classList.remove("hidden");
    $("empty-results").innerHTML = '<div class="placeholder-icon">🌿</div><h2>Belum berhasil membuat resep</h2><p>Periksa koneksi atau coba lagi sebentar lagi.</p>';
    $("err").textContent = error.message || "Tidak bisa terhubung ke server.";
  } finally {
    button.disabled = false;
    button.innerHTML = "<span>✨</span> Buat paket menu";
  }
}

function tambahBahan(value) {
  const ingredient = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (!ingredient || state.bahan.includes(ingredient)) return;
  if (state.bahan.length >= 20) {
    $("err").textContent = "Maksimal 20 bahan.";
    return;
  }
  state.bahan.push(ingredient);
  $("err").textContent = "";
  renderBahan();
}

function tambahBumbuTersedia(value) {
  const bumbu = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (!bumbu || state.bumbuTersedia.includes(bumbu)) return;
  if (state.bumbuTersedia.length >= 20) {
    $("err").textContent = "Maksimal 20 bumbu atau saus.";
    return;
  }
  state.bumbuTersedia.push(bumbu);
  $("err").textContent = "";
  renderBumbuTersedia();
  renderPilihan();
}

function toggleBumbuTersedia(value) {
  if (state.bumbuTersedia.includes(value)) {
    state.bumbuTersedia = state.bumbuTersedia.filter((item) => item !== value);
    renderBumbuTersedia();
    renderPilihan();
    return;
  }
  tambahBumbuTersedia(value);
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const data = button.dataset;
  if (data.simpan !== undefined) {
    simpanResep(Number(data.simpan), button);
  } else if (data.bukaSimpan !== undefined) {
    bukaResepTersimpan(data.bukaSimpan);
  } else if (data.hapusSimpan !== undefined) {
    hapusResepTersimpan(data.hapusSimpan);
  } else if (data.hapusBumbu !== undefined) {
    state.bumbuTersedia.splice(Number(data.hapusBumbu), 1);
    renderBumbuTersedia();
    renderPilihan();
  } else if (data.hapus !== undefined) {
    state.bahan.splice(Number(data.hapus), 1);
    renderBahan();
    renderPilihan();
  } else if (data.saran) {
    tambahBahan(data.saran);
    renderPilihan();
  } else if (data.bumbu) {
    toggleBumbuTersedia(data.bumbu);
  } else if (data.metode) {
    state.metode = data.metode;
    renderPilihan();
  } else if (data.pref) {
    state.pref = state.pref.includes(data.pref)
      ? state.pref.filter((item) => item !== data.pref)
      : [...state.pref, data.pref];
    renderPilihan();
  } else if (data.chatSuggestion) {
    $("chat-input").value = data.chatSuggestion;
    $("chat-input").focus();
  } else if (button.id === "addi") {
    tambahBahan($("ig").value);
    $("ig").value = "";
    renderPilihan();
    $("ig").focus();
  } else if (button.id === "bumbu-add") {
    tambahBumbuTersedia($("bumbu-input").value);
    $("bumbu-input").value = "";
    $("bumbu-input").focus();
  } else if (button.id === "find") {
    cariResep();
  } else if (button.id === "porsi-minus" || button.id === "porsi-plus") {
    const delta = button.id === "porsi-plus" ? 1 : -1;
    $("porsi").value = Math.max(1, Math.min(20, (Number($("porsi").value) || 1) + delta));
  } else if (button.id === "menu-minus" || button.id === "menu-plus") {
    const delta = button.id === "menu-plus" ? 1 : -1;
    $("jumlah-menu").value = Math.max(1, (Number($("jumlah-menu").value) || 1) + delta);
  } else if (button.id === "saved-open") {
    tampilkanSimpanan();
  } else if (button.id === "saved-close") {
    $("saved-panel").classList.add("hidden");
  } else if (button.id === "chat-reset") {
    resetChat();
  } else if (button.id === "chat-toggle") {
    aturChatbot($("chatbot").classList.contains("hidden"));
  } else if (button.id === "chat-close") {
    aturChatbot(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("chatbot").classList.contains("hidden")) {
    aturChatbot(false);
  }
});

$("ig").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    tambahBahan(event.target.value);
    event.target.value = "";
    renderPilihan();
  }
});

$("bumbu-input").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    tambahBumbuTersedia(event.target.value);
    event.target.value = "";
  }
});

$("chat-form").addEventListener("submit", kirimPesanChat);
$("chat-input").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("chat-form").requestSubmit();
  }
});

renderBahan();
renderBumbuTersedia();
renderPilihan();
try {
  muatSimpanan();
  renderSimpanan();
} catch (error) {
  $("saved-error").textContent = error.message || "Tidak bisa memuat resep tersimpan.";
}
