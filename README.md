# 🍽 DapurKu AI

Aplikasi web responsif yang merekomendasikan resep dari **bahan yang ada di rumah**. Pengguna memilih bahan dan cara memasak, lalu AI menyusun resep lengkap dengan takaran sesuai porsi, langkah rinci, estimasi gizi per porsi, serta fitur tanya jawab interaktif bersama **Teman Dapur AI**.

> **Tugas UAS:** *Integrate Application with AI*  
> **Disusun oleh:** Eka Dhurrotul Fakhirah (NIM `24121034`) — Program Studi Sistem Teknologi Informasi, Fakultas Teknologi Informasi

---

## ✨ Fitur Utama

- **Input Bahan Bebas & Saran Cepat:** Ketik bahan yang tersedia di rumah atau pilih langsung dari daftar saran cepat.
- **Filter Bumbu & Saus Ketat:** AI hanya meracik resep menggunakan bumbu atau saus yang dipilih pengguna.
- **Pilihan Cara Olah & Preferensi Diet:** Mendukung 7 metode memasak (**Tumis, Goreng, Kukus, Berkuah, Panggang, Rebus, Bakar**) serta filter opsional (**vegetarian, rendah kalori, tidak pedas, tinggi protein**).
- **Penyesuaian Porsi Otomatis (1–20 Porsi):** Takaran seluruh bahan dihitung ulang secara dinamis oleh AI sesuai jumlah porsi.
- **Paket Hidangan Lengkap & Terstruktur:** Menghasilkan hidangan yang saling melengkapi per pencarian, mencakup:
  - takaran total bahan tiap hidangan beserta daftar bahan utama tambahan yang masih kurang,
  - langkah memasak rinci (durasi, besar api, ciri matang),
  - estimasi kalori, protein, lemak, karbohidrat, dan serat per 1 porsi,
  - tips memasak praktis.
- **Tanya Jawab Interaktif (Teman Dapur AI):** Mode percakapan untuk berkonsultasi seputar substitusi bahan, teknik memasak, dan penyesuaian porsi.
- **Penyimpanan Lokal Tanpa Database (`localStorage`):** Simpan resep favorit di browser, buka kembali detailnya, atau hapus kapan saja tanpa memerlukan akun maupun database server.
- **Validasi & Error Handling:** Menangani input kosong/berlebih, API key tidak valid (HTTP 401), gangguan jaringan, hingga pembersihan otomatis jika output JSON dari LLM tidak standar.
- **Desain Responsif:** Optimal diakses melalui ponsel, tablet, maupun desktop.

---

## 🎯 Manfaat

- Mengurangi limbah bahan makanan (*food waste*) akibat bingung menentukan menu masakan.
- Menghemat waktu dan biaya belanja dengan memaksimalkan bahan yang sudah tersedia di dapur.
- Memberikan transparansi estimasi nilai gizi untuk membantu pengguna menjaga pola makan harian.
- Praktis digunakan oleh anak kos, mahasiswa, maupun keluarga.

---

## 🧰 Teknologi

| Bagian | Teknologi |
|---|---|
| Bahasa | Python 3, JavaScript (ES6+), HTML5, CSS3 |
| Backend | Flask (berjalan 100% *stateless* sebagai *API proxy* ringan) |
| Provider AI | [OpenRouter](https://openrouter.ai) (OpenAI-compatible Chat Completions API) |
| Model AI Gratis (Default) | `openrouter/free` |
| Library Python | `flask`, `requests`, `python-dotenv` |
| Penyimpanan Data | `localStorage` browser (tanpa koneksi ke database eksternal apa pun) |

---

## 🔄 Alur Pemrosesan AI (Workflow)

```mermaid
flowchart LR
    A["Pengguna (Browser)"] -->|"POST /api/rekomendasi"| B["Flask Backend (app.py)"]
    A -->|"POST /api/chat (Teman Dapur AI)"| B
    B --> C["validator.py: Validasi & Sanitasi Input"]
    C --> D["prompt.py: Susun System & User Prompt"]
    D --> E["openrouter.py: Request ke OpenRouter API"]
    E --> F["LLM Model (openrouter/free)"]
    F --> G{"Jenis Fitur"}
    G -->|"Rekomendasi Resep"| H["validator.py: Ekstrak & Bersihkan JSON"]
    G -->|"Tanya Jawab Chat"| I["Sanitasi Teks Jawaban"]
    H --> J["Frontend (app.js): Render Kartu Resep & Gizi"]
    I --> J
```

## Deploy ke Vercel

Impor repository GitHub ini sebagai proyek Flask di Vercel. Sebelum deploy, tambahkan
`OPENROUTER_API_KEY` di **Project Settings → Environment Variables**. Jangan unggah
`.env` atau menaruh API key di frontend. Model default `OPENROUTER_MODEL` adalah
`openrouter/free`; gunakan `FLASK_DEBUG=0` untuk production. Model gratis dapat
memiliki batas pemakaian dan ketersediaan yang berubah. Setelah mengubah environment
variable, lakukan redeploy. Aset frontend disajikan dari `public/static/`, sedangkan
Flask tetap menyajikannya di `/static/` saat dijalankan lokal.

## Login dan konfigurasi rahasia

Aplikasi memakai satu login tanpa database; semua halaman dan endpoint API dilindungi
oleh sesi cookie Flask. Atur `APP_USERNAME`, `APP_PASSWORD_HASH`, dan `SECRET_KEY`
sebagai environment variable di Vercel (atau `.env` lokal). Buat hash sandi tanpa
menampilkan sandi di terminal dengan:

```bash
python -c "from getpass import getpass; from werkzeug.security import generate_password_hash; print(generate_password_hash(getpass()))"
```

Buat `SECRET_KEY` dengan `python -c "import secrets; print(secrets.token_hex(32))"`.
Jangan simpan nilai hash atau secret key ke Git. Buat sandi baru, jangan gunakan ulang
sandi yang pernah dibagikan di percakapan. Jika konfigurasi login belum diisi, aplikasi
menolak akses dan menampilkan bahwa login belum dikonfigurasi.