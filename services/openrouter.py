"""Klien OpenRouter (tahap 'prompt -> AI')."""
import os

import requests

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


class AIError(Exception):
    """Error yang aman ditampilkan ke pengguna."""

    def __init__(self, pesan, status=502):
        super().__init__(pesan)
        self.pesan = pesan
        self.status = status


def minta_jawaban(messages):
    api_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if not api_key or api_key.startswith("isi_"):
        raise AIError("OPENROUTER_API_KEY belum diisi di file .env", 500)

    try:
        resp = requests.post(
            OPENROUTER_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "X-Title": "DapurKu AI",
            },
            json={
                "model": os.getenv("OPENROUTER_MODEL", "openrouter/free"),
                "messages": messages,
                "temperature": 0.7,
            },
            timeout=90,
        )
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]
    except requests.HTTPError as e:
        kode = e.response.status_code if e.response is not None else "?"
        if kode == 401:
            raise AIError(
                "OpenRouter menolak API key (401). Perbarui OPENROUTER_API_KEY di .env, "
                "lalu mulai ulang aplikasi."
            )
        raise AIError(f"OpenRouter menolak permintaan (kode {kode}). Cek API key atau model.")
    except requests.RequestException:
        raise AIError("Tidak bisa terhubung ke OpenRouter. Cek koneksi internet.")
    except (KeyError, IndexError, ValueError):
        raise AIError("Format respons OpenRouter tidak dikenali.")
