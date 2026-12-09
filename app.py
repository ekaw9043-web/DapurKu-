"""DapurKu AI - rekomendasi resep dari bahan di rumah (Flask + OpenRouter)."""
import hmac
import json
import os
import secrets
from datetime import timedelta

from dotenv import load_dotenv
from flask import Flask, jsonify, redirect, render_template, request, session, url_for
from werkzeug.security import check_password_hash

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
app.config.update(
    MAX_CONTENT_LENGTH=64 * 1024,
    SECRET_KEY=os.getenv("SECRET_KEY"),
    PERMANENT_SESSION_LIFETIME=timedelta(hours=12),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.getenv("VERCEL") == "1"
    or os.getenv("SESSION_COOKIE_SECURE") == "1",
)


def autentikasi_terkonfigurasi():
    return all(
        os.getenv(name)
        for name in ("SECRET_KEY", "APP_USERNAME", "APP_PASSWORD_HASH")
    )


def token_csrf():
    token = session.get("_csrf_token")
    if not token:
        token = secrets.token_urlsafe(32)
        session["_csrf_token"] = token
    return token


@app.before_request
def wajib_login():
    if request.endpoint in {"login", "static"} or request.endpoint is None:
        return
    if session.get("authenticated"):
        return
    if request.path.startswith("/api/"):
        return jsonify(error="Silakan login terlebih dahulu."), 401
    return redirect(url_for("login"))


@app.route("/")
def index():
    return render_template("index.html", csrf_token=token_csrf())


@app.route("/login", methods=["GET", "POST"])
def login():
    if session.get("authenticated"):
        return redirect(url_for("index"))
    if not autentikasi_terkonfigurasi():
        return render_template(
            "login.html",
            error="Login belum dikonfigurasi. Hubungi pengelola aplikasi.",
            csrf_token="",
        ), 503

    csrf = token_csrf()
    if request.method == "POST":
        submitted_csrf = request.form.get("csrf_token", "")
        if not hmac.compare_digest(csrf, submitted_csrf):
            return render_template(
                "login.html",
                error="Sesi formulir tidak valid. Muat ulang halaman dan coba lagi.",
                csrf_token=csrf,
            ), 400

        username = request.form.get("username", "")
        password = request.form.get("password", "")
        try:
            password_valid = check_password_hash(
                os.environ["APP_PASSWORD_HASH"], password
            )
        except (TypeError, ValueError):
            app.logger.exception("APP_PASSWORD_HASH is not a valid Werkzeug hash")
            return render_template(
                "login.html",
                error="Konfigurasi login tidak valid. Hubungi pengelola aplikasi.",
                csrf_token=csrf,
            ), 503

        if hmac.compare_digest(username, os.environ["APP_USERNAME"]) and password_valid:
            session.clear()
            session["authenticated"] = True
            session["_csrf_token"] = secrets.token_urlsafe(32)
            session.permanent = True
            return redirect(url_for("index"))

        return render_template(
            "login.html",
            error="Nama pengguna atau kata sandi salah.",
            csrf_token=csrf,
        ), 401

    return render_template("login.html", error=None, csrf_token=csrf)


@app.post("/logout")
def logout():
    expected_csrf = session.get("_csrf_token", "")
    submitted_csrf = request.form.get("csrf_token", "")
    if not expected_csrf or not hmac.compare_digest(expected_csrf, submitted_csrf):
        return "Sesi formulir tidak valid.", 400
    session.clear()
    return redirect(url_for("login"))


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
