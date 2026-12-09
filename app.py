"""DapurKu AI - rekomendasi resep dari bahan di rumah (Flask + OpenRouter)."""
import json
import os

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request

from services.openrouter import AIError, minta_jawaban
from services.prompt import buat_pesan, buat_pesan_chat
from services.validator import (
    bersihkan_hasil,
    ekstrak_json,
    validasi_chat_input,
    validasi_input,
)

load_dotenv()

app = Flask(__name__, static_folder="public/static")
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024


@app.route("/")
def index():
    return render_template("index.html")


@app.post("/api/rekomendasi")
def rekomendasi():
    try:
        bahan, metode, porsi, preferensi, bumbu_tersedia, jumlah_menu = validasi_input(
            request.get_json(silent=True)
        )
    except ValueError as error:
        return jsonify(error=str(error)), 400

    try:
        jawaban = minta_jawaban(
            buat_pesan(
                bahan, metode, porsi, preferensi, bumbu_tersedia, jumlah_menu
            )
        )
    except AIError as error:
        return jsonify(error=error.pesan), error.status

    try:
        hasil = bersihkan_hasil(ekstrak_json(jawaban), jumlah_menu)
        hasil["porsi"] = porsi
        hasil["jumlah_menu"] = jumlah_menu
        return jsonify(hasil)
    except (ValueError, json.JSONDecodeError, AttributeError):
        return jsonify(
            error="AI belum menyelesaikan seluruh hidangan. Kurangi jumlah menu atau coba lagi."
        ), 502


@app.post("/api/chat")
def chat():
    try:
        pesan, riwayat, konteks = validasi_chat_input(request.get_json(silent=True))
    except ValueError as error:
        return jsonify(error=str(error)), 400

    try:
        jawaban = minta_jawaban(buat_pesan_chat(pesan, riwayat, konteks))
    except AIError as error:
        return jsonify(error=error.pesan), error.status

    if not isinstance(jawaban, str) or not jawaban.strip():
        return jsonify(error="Teman Dapur AI belum memberikan jawaban. Coba lagi."), 502
    return jsonify(jawaban=jawaban.strip()[:4000])


if __name__ == "__main__":
    app.run(
        host=os.getenv("FLASK_HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG") == "1",
    )
