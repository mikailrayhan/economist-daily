# ATURAN KERJA AGEN UNTUK PROYEK ECONOMIST DAILY (v2.0)

1. **Konteks Pengguna:** Pengguna adalah mahasiswa Ekonomi Pembangunan tanpa latar belakang coding. Setiap kali mengajukan rencana atau menyelesaikan tugas, jelaskan secara ringkas dalam Bahasa Indonesia sederhana (hindari jargon teknis berlebih tanpa penjelasan singkat).
2. **Protokol Plan-Approve-Execute:** Baca `PRD.md` secara menyeluruh dan kerjakan tepat satu tahap pada satu waktu. Sebelum menginisialisasi proyek atau membuat file baru, paparkan daftar rencana secara singkat lalu tunggu persetujuan pengguna.
3. **Arsitektur Statis (Tanpa Backend Runtime):** DILARANG membuat folder `src/app/api/` atau memanggil API eksternal dari sisi browser. Seluruh data dasbor wajib dibaca dari file statis `public/data/latest-macro.json`. Fitur Pencarian Cepat (*Quick Search Modal*) dan Tombol Salin Fakta wajib bekerja 100% di sisi klien dari `public/data/latest-macro.json` tanpa pustaka pencarian eksternal yang berat dan tanpa memanggil API luar.
4. **Keamanan Kunci API & Otomasi Penuh 21 Indikator (Tahap 2+):** Kunci `GEMINI_API_KEY`, `FRED_API_KEY`, dan `TAVILY_API_KEY` hanya boleh digunakan di dalam `scripts/update-macro.ts` melalui `process.env`. Dilarang keras memakai awalan `NEXT_PUBLIC_` dan wajib memastikan `.env.local` tercantum di `.gitignore`. Pembaruan seluruh 21 indikator berjalan otomatis penuh via Hybrid API + Tavily Search Grounding + Gemini Structured Extraction (*Zero-Hallucination Gate*), di mana `src/data/monthly-curated.json` berfungsi sebagai *auto-managed verified cache* yang diperbarui otomatis oleh skrip.
5. **Standar Ekonomi & Bahasa:**
   - Wajib menerapkan Aturan Warna Semantik Ekonomi dan Garis Batas (*Threshold Lines*) sesuai `PRD.md`.
   - Wajib mengaktifkan `tabular-nums` pada seluruh angka dan grafik.
   - Seluruh teks Bahasa Indonesia di antarmuka, glosarium 2 lapis, dan narasi contoh DILARANG menggunakan tanda pisah panjang (em-dash). Gunakan koma, titik dua, atau tanda kurung.
6. **Verifikasi Wajib:** Sebelum menyatakan satu tahap selesai, jalankan `npx tsc --noEmit` dan pastikan tidak ada error kompilasi maupun error saat aplikasi dijalankan secara lokal.
