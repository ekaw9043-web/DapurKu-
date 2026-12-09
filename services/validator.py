"""Validasi input pengguna dan pembersihan output AI."""
import json
import re

METODE_VALID = {"berkuah", "tumis", "goreng", "kukus", "panggang", "rebus", "bakar"}
PREFERENSI_VALID = {"vegetarian", "rendah kalori", "tidak pedas", "tinggi protein"}
CHAT_HISTORY_MAX = 6
CHAT_MESSAGE_MAX = 1000


def validasi_input(data):
    """Mengembalikan input resep beserta jumlah hidangan yang dipilih."""
    if not isinstance(data, dict):
        raise ValueError("Format data tidak valid.")

    bahan = []
    daftar_bahan = data.get("bahan", [])
    if not isinstance(daftar_bahan, list):
        raise ValueError("Daftar bahan tidak valid.")
    for b in daftar_bahan:
        b = re.sub(r"\s+", " ", str(b)).strip().lower()[:40]
        if b and b not in bahan:
            bahan.append(b)
    bahan = bahan[:20]
    if not bahan:
        raise ValueError("Isi minimal satu bahan.")

    metode = str(data.get("metode", "")).lower()
    if metode not in METODE_VALID:
        raise ValueError("Cara olah tidak valid.")

    try:
        porsi = int(data.get("porsi", 2))
    except (TypeError, ValueError):
        porsi = 2
    porsi = max(1, min(porsi, 20))

    daftar_preferensi = data.get("preferensi", [])
    if not isinstance(daftar_preferensi, list):
        daftar_preferensi = []
    preferensi = [
        p for p in daftar_preferensi if isinstance(p, str) and p in PREFERENSI_VALID
    ]

    daftar_bumbu = data.get("bumbu_tersedia", [])
    if not isinstance(daftar_bumbu, list):
        raise ValueError("Daftar bumbu yang tersedia tidak valid.")
    bumbu_tersedia = []
    for item in daftar_bumbu:
        item = re.sub(r"\s+", " ", str(item)).strip().lower()[:40]
        if item and item not in bumbu_tersedia:
            bumbu_tersedia.append(item)
    jumlah_menu = data.get("jumlah_menu", 2)
    if isinstance(jumlah_menu, bool) or not (
        isinstance(jumlah_menu, int)
        or isinstance(jumlah_menu, str) and re.fullmatch(r"\d+", jumlah_menu.strip())
    ):
        raise ValueError("Jumlah hidangan harus berupa bilangan bulat positif.")
    jumlah_menu = int(jumlah_menu)
    if jumlah_menu < 1:
        raise ValueError("Jumlah hidangan minimal 1.")

    return bahan, metode, porsi, preferensi, bumbu_tersedia[:20], jumlah_menu


def validasi_chat_input(data):
    """Membersihkan pesan chat, riwayat terbatas, dan konteks dapur."""
    if not isinstance(data, dict):
        raise ValueError("Format pesan tidak valid.")

    pesan = data.get("pesan")
    if not isinstance(pesan, str) or not pesan.strip():
        raise ValueError("Tulis pertanyaan terlebih dahulu.")
    pesan = pesan.strip()
    if len(pesan) > CHAT_MESSAGE_MAX:
        raise ValueError("Pertanyaan maksimal 1000 karakter.")

    riwayat = data.get("riwayat", [])
    if not isinstance(riwayat, list) or len(riwayat) > CHAT_HISTORY_MAX:
        raise ValueError("Riwayat obrolan tidak valid.")
    riwayat_bersih = []
    for index, item in enumerate(riwayat):
        if not isinstance(item, dict):
            raise ValueError("Riwayat obrolan tidak valid.")
        role = item.get("role")
        content = item.get("content")
        role_diharapkan = "user" if index % 2 == 0 else "assistant"
        if role != role_diharapkan or not isinstance(content, str) or not content.strip():
            raise ValueError("Riwayat obrolan tidak valid.")
        content = content.strip()
        if len(content) > CHAT_MESSAGE_MAX:
            raise ValueError("Pesan dalam riwayat terlalu panjang.")
        riwayat_bersih.append({"role": role, "content": content})

    if riwayat and riwayat[-1]["role"] != "assistant":
        raise ValueError("Riwayat obrolan belum lengkap.")

    konteks = data.get("konteks", {})
    if not isinstance(konteks, dict):
        raise ValueError("Konteks dapur tidak valid.")

    def daftar_konteks(nama):
        daftar = konteks.get(nama, [])
        if not isinstance(daftar, list):
            raise ValueError("Konteks dapur tidak valid.")
        hasil = []
        for item in daftar[:20]:
            if not isinstance(item, str):
                raise ValueError("Konteks dapur tidak valid.")
            item = re.sub(r"\s+", " ", item).strip()[:80]
            if item:
                hasil.append(item)
        return hasil

    metode = konteks.get("metode", "")
    porsi = konteks.get("porsi", "")
    if not isinstance(metode, str) or len(metode) > 30:
        raise ValueError("Konteks dapur tidak valid.")
    if isinstance(porsi, bool) or not isinstance(porsi, (int, str)):
        raise ValueError("Konteks dapur tidak valid.")
    return pesan, riwayat_bersih, {
        "bahan": daftar_konteks("bahan"),
        "bumbu_tersedia": daftar_konteks("bumbu_tersedia"),
        "metode": metode.strip()[:30],
        "porsi": str(porsi)[:10],
        "menu": daftar_konteks("menu"),
    }


def ekstrak_json(teks):
    """Mengambil objek JSON dari jawaban AI (membuang ```json ... ``` bila ada)."""
    teks = re.sub(r"```(?:json)?", "", teks).strip()
    awal, akhir = teks.find("{"), teks.rfind("}")
    if awal == -1 or akhir <= awal:
        raise ValueError("Jawaban AI bukan JSON.")
    return json.loads(teks[awal : akhir + 1])


def _angka(v):
    try:
        return round(float(v), 1)
    except (TypeError, ValueError):
        return 0


def _teks(v, batas=600):
    return str(v or "").strip()[:batas]


def bersihkan_hasil(mentah, jumlah_menu):
    """Memastikan struktur hasil AI konsisten sebelum dikirim ke frontend."""
    hasil = []
    for r in (mentah.get("resep") or [])[:jumlah_menu]:
        gizi = r.get("gizi_per_porsi") or {}
        hasil.append(
            {
                "nama": _teks(r.get("nama"), 100) or "Resep tanpa nama",
                "jenis_menu": _teks(r.get("jenis_menu"), 50),
                "deskripsi": _teks(r.get("deskripsi")),
                "waktu": _teks(r.get("waktu"), 40),
                "bahan": [
                    {"nama": _teks(b.get("nama"), 80), "jumlah": _teks(b.get("jumlah"), 40)}
                    for b in (r.get("bahan") or [])
                    if isinstance(b, dict)
                ],
                "bahan_kurang": [_teks(x, 80) for x in (r.get("bahan_kurang") or [])],
                "langkah": [_teks(x) for x in (r.get("langkah") or [])],
                "gizi_per_porsi": {
                    "kalori_kkal": _angka(gizi.get("kalori_kkal")),
                    "protein_g": _angka(gizi.get("protein_g")),
                    "lemak_g": _angka(gizi.get("lemak_g")),
                    "karbohidrat_g": _angka(gizi.get("karbohidrat_g")),
                    "serat_g": _angka(gizi.get("serat_g")),
                },
                "tips": _teks(r.get("tips")),
            }
        )
    if len(hasil) != jumlah_menu:
        raise ValueError("AI tidak mengembalikan jumlah hidangan yang diminta.")
    return {"resep": hasil}
