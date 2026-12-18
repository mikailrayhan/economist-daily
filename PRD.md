# PRODUCT REQUIREMENTS DOCUMENT (PRD): ECONOMIST DAILY (v2.0 - FINAL SYNTHESIS)

## 1. Visi Produk & Prinsip Arsitektur
- **Nama Aplikasi:** Economist Daily
- **Pengguna Utama:** Mahasiswa Ekonomi Pembangunan / calon ekonom (dan ramah dibaca publik awam).
- **Tujuan:** Menjadi dasbor makroekonomi Indonesia dan global yang holistik, cepat dibaca (kurang dari 60 detik di pagi hari), melatih intuisi sebab-akibat antar-variabel, serta selalu mutakhir tanpa beban perawatan teknis yang berat.
- **Prioritas Perangkat:** Mobile-First Web App (dapat dipasang di layar utama HP lewat PWA Manifest), sekaligus responsif rapi di layar laptop.
- **Prinsip Anti-Gagal (Strict Boundaries v1.0):**
  - **Tanpa Login & Tanpa Database Berbayar:** Seluruh halaman bersifat publik dan statis (SSG). Fitur utilitas Pencarian Cepat dan Salin Fakta & Sumber berjalan 100% di sisi klien dari file statis `public/data/latest-macro.json` tanpa pustaka pencarian eksternal berat dan tanpa memanggil API luar.
  - **Tanpa Scraping Rapuh & 100% Auto-Update 21 Indikator:** Pembaruan seluruh 21 indikator berjalan otomatis melalui **GitHub Actions** harian ke file JSON statis (`public/data/latest-macro.json`) dengan arsitektur Hybrid: **API Langsung (Frankfurter, FRED, Market Feed) + Tavily Search Grounding + Gemini Structured Extraction** lengkap dengan validasi ketat Zod (*Sanity Bounds*) dan *Zero-Hallucination Gate*.
  - **Tanpa Chatbot/Kuis AI:** Fokus penuh pada kejernihan visual, mekanisme transmisi, pencarian cepat, dan pengutipan data makro resmi yang akurat.

---

## 2. Sistem Desain Visual & Semantik Ekonomi

### A. Estetika Editorial (*The Economist x Investopedia*)
- **Latar Utama (Canvas):** `#FAF9F6` (Warm Off-White / Kertas Editorial)
- **Permukaan Kartu (Surface):** `#FFFFFF` dengan border halus `#E5E7EB`
- **Teks Utama & Sekunder:** `#111827` (Charcoal) dan `#4B5563` (Slate)
- **Aksen Editorial:** `#E3120B` (Merah Klasik, digunakan tipis untuk garis atas header, indikator tab aktif, dan penanda tajuk penting)
- **Tipografi:**
  - Judul Editorial: Serif tegas (`Merriweather` via `next/font/google`)
  - UI & Paragraf: Sans-serif bersih (`Plus Jakarta Sans` atau `Inter`)
  - Semua Angka & Persentase: Wajib memakai `tabular-nums` (`font-variant-numeric: tabular-nums`) agar digit sejajar presisi.

### B. Aturan Warna Semantik Ekonomi (Anti-Menyesatkan bagi Awam)
DILARANG memberi warna hijau hanya karena angka naik atau merah hanya karena angka turun. Terapkan aturan semantik berikut:
1. **Netral Kebijakan (`#1E3A8A` Biru Tua / `#374151` Abu-abu):** Untuk instrumen kebijakan (`BI-Rate`, `Fed Funds Rate`). Tampilkan arah perubahan dalam `bps` (`Naik +25 bps`, `Tetap`, `Turun -25 bps`).
2. **Zona Target / Garis Batas (`#15803D` Hijau jika aman, `#B45309` Amber jika waspada, `#B91C1C` Merah jika melampaui batas):**
   - `Inflasi IHK YoY`: Hijau jika dalam koridor sasaran BI **1,5% hingga 3,5%**, Amber/Merah jika di luar koridor (baik terlalu tinggi maupun deflasi).
   - `PMI Manufaktur`: Hijau jika `>= 50` (Ekspansi), Merah jika `< 50` (Kontraksi).
   - `Defisit APBN (% PDB)`: Hijau jika `<= 2,5%`, Amber jika `2,51% - 2,99%`, Merah jika `>= 3,0%` (batas UU).
   - `NPL Perbankan`: Hijau jika `< 3%`, Amber jika `3% - 4,99%`, Merah jika `>= 5%` (ambang batas waspada OJK).
3. **Arah Tekanan Eksplisit:** Untuk `USD/IDR` dan `Yield SBN 10Y`, wajib tampilkan kata sifat jelas di sebelah angka (misal: `Rupiah Melemah` / `Rupiah Menguat`, `Yield Naik / Tekanan Pasar` / `Yield Turun`).

---

## 3. Arsitektur Tampilan 3 Lapis (*Progressive Disclosure*)

Navigasi menggunakan **Bottom Navigation Bar** (di HP) dan **Top Navigation Bar** (di desktop) dengan 3 tab utama: **`Pulse`** | **`Transmisi`** | **`5 Pilar`**.

### LAPIS 1: Tab `Pulse` (Halaman Utama - Detak Jantung Harian)
Dirancang agar bisa dipindai utuh dalam 60 detik:
1. **Header Minimalis & Pencarian Cepat:** Logo teks **"Economist Daily"** (aksen garis merah atas), lencana status kondisional (`DATA SIMULASI` saat data contoh aktif, `MODE ARSIP` saat fallback aktif, dan disembunyikan saat data *live* normal), tanggal Indonesia + cap waktu pembaruan (`Data per DD MMM YYYY, HH:mm WIB`), serta tombol ikon kaca pembesar minimalis untuk membuka **Pencarian Cepat** (dengan petunjuk tipis `Ctrl+K` khusus layar desktop).
2. **Morning Macro Brief (Ringkasan Holistik):**
   - 3 lencana status ringkas: **Stance Moneter**, **Tekanan Eksternal**, **Zona Inflasi**.
   - 1 paragraf sintesis (3 hingga 4 kalimat Bahasa Indonesia lugas tanpa tanda pisah panjang / em-dash) yang merangkai hubungan kausal antara BI-Rate, Inflasi, Cadev, Kurs, APBN, dan The Fed hari ini, dilengkapi tautan sumber resmi.
3. **5 Kartu Detak Jantung Harian (*Daily Macro Pulse*)** dengan *sparkline* mini 30 hari:
   - **Kurs USD/IDR** (dengan label sumber jujur & arah Menguat/Melemah)
   - **Yield SBN 10Y + Spread vs UST 10Y** (menampilkan keduanya: yield utama dan sub-angka spread dalam `bps` sebagai barometer risiko *capital outflow*)
   - **Indeks Dolar Global (DXY / Broad USD)**
   - **Harga Minyak Brent (USD/barel)** (barometer tekanan inflasi & subsidi APBN)
   - **IHSG** (sentimen pasar domestik)
4. **Release Radar (Kalender Rilis Terdekat):**
   - Menampilkan 4 agenda rilis terdekat (Inflasi BPS tgl 1/2, Cadangan Devisa BI pekan ke-1, Neraca Dagang tgl 15, RDG BI & FOMC The Fed dari `official-schedule.json`) lengkap dengan hitung mundur (`H-2`, `Hari Ini`, dll.) serta kolom ringkas `Aktual Sebelumnya` vs `Ekspektasi / Konsensus` (opsional jika tersedia).

### LAPIS 2: Tab `Transmisi` (*The Transmission Engine*)
Dirancang untuk melatih insting sebab-akibat makroekonomi tanpa distorsi grafik:
- **Prinsip Grafik:** Gunakan **Synchronized Stacked Charts** (grafik tipis bertumpuk vertikal dengan sumbu X bulanan 12 bulan yang sejajar persis dan *tooltip* tersinkronisasi) untuk menghindari ilusi skala dari grafik *dual-axis/triple-axis* yang berbeda satuan.
- **3 Panel Analisis Utama (dipilih via sub-tab):**
  1. **Panel Transmisi Moneter:** Grafik atas `Fed Funds Rate vs BI-Rate (%)` (satu skala persen yang sama) + Grafik bawah `Pertumbuhan Kredit YoY (%)` dan `Suku Bunga Riil Ex-Post (%)`.
  2. **Panel Daya Beli & Harga:** 3 grafik bertumpuk terpisah: Grafik 1 `Inflasi IHK, Inflasi Inti & Volatile Food (%)` lengkap dengan **area arsir/garis batas sasaran BI (1,5% sampai 3,5%)** + Grafik 2 `IKK (Indeks Keyakinan Konsumen)` pada sumbu Y tersendiri dengan **garis batas optimis 100** + Grafik 3 `PMI Manufaktur` pada sumbu Y tersendiri dengan **garis batas ekspansi 50**.
  3. **Panel Eksternal & Fiskal:** 4 grafik bertumpuk terpisah: Grafik 1 `Cadangan Devisa (USD Miliar)` + Grafik 2 `Neraca Perdagangan (USD Miliar)` + Grafik 3 `Kurs USD/IDR (Akhir Bulan)` pada sumbu Y Rupiah tersendiri + Grafik 4 `Defisit APBN (% PDB)` pada sumbu Y persen tersendiri lengkap dengan **garis batas UU 3,0% PDB** dan meteran ruang fiskal.

### LAPIS 3: Tab `5 Pilar` (*Deep Dive* Database Holistik)
Pengelompokan lengkap dengan filter cepat per pilar. Setiap kartu wajib menampilkan: **Nama Indikator**, **Lencana Sifat Sinyal** (`Leading` / `Coincident` / `Lagging`), **Angka Terbaru**, **Perubahan vs Periode Lalu**, **Periode Data**, dan **Indikator Garis Batas** (jika ada).

**Interaksi Wajib di Semua Kartu (Tap-to-Explain Drawer & Salin Fakta):**
Mengetuk kartu mana pun membuka *Bottom Sheet* (HP, dengan header *sticky* agar tidak terpotong) atau *Modal* (laptop) berisi:
1. **Rangkuman Singkat:** 2 sampai 3 kalimat padat dan mudah dipahami tentang inti indikator serta dampaknya ke kehidupan sehari-hari.
2. **Rangkuman Detail:** Kombinasi blok data dinamis dari JSON (Nilai Terbaru beserta satuan, Periode Sebelumnya, Besaran Perubahan, Periode Rilis, Lembaga Sumber, rincian sub-indikator, serta Target/Ambang Batas resmi jika ada) dan penjelasan mendalam mekanisme transmisi makroekonomi.
3. **Tombol Salin Fakta & Sumber:** Menyalin fakta dinamis siap tempel ke WhatsApp, catatan, atau esai dengan umpan balik centang hijau `"Tersalin"`.

### FITUR UTILITAS LINTAS-TAB: Pencarian Cepat & Salin Fakta
1. **Pencarian Cepat (*Quick Search Modal*):**
   - Diakses lewat ikon kaca pembesar di Header (dan pintasan `Ctrl+K` / `Cmd+K` di desktop, tombol `Escape` untuk menutup).
   - Modal menempel rapi di bagian atas layar agar tidak tertutup keyboard virtual HP (390px) dengan ukuran teks input minimal `16px` (`text-base`) untuk mencegah *auto-zoom* browser HP.
   - Menggunakan kamus kata kunci alias (*aliases*) untuk seluruh 21 indikator beserta normalisasi teks (mengabaikan huruf besar/kecil, spasi, dan tanda hubung), ditambah 5 chip pintasan cepat sebelum mengetik (`Cadev`, `BI-Rate`, `USD/IDR`, `Inflasi`, `APBN`).
   - Setiap baris hasil menampilkan Nama Indikator, Angka Terbaru (`tabular-nums`), Periode & Perubahan singkat, tombol ikon **Salin** cepat, serta klik baris untuk langsung membuka Drawer detail indikator.
2. **Tombol Salin Fakta & Sumber:**
   - Tersedia di setiap baris hasil Pencarian Cepat dan di dalam Drawer indikator.
   - Format standar dinamis tanpa tanda pisah panjang (em-dash): `"[Nama Indikator]: [Angka + Satuan] ([Periode], [Perubahan]). Sumber: [Lembaga Sumber]."`
   - **Pengaman Integritas Data:** Jika status data masih simulasi atau fallback/arsip, otomatis menyertakan penanda `[Data Simulasi]` atau `[Mode Arsip]` di akhir teks salinan agar pengguna tidak keliru mengutip data contoh sebagai angka resmi.
   - Menggunakan `navigator.clipboard.writeText` dengan fallback aman dan umpan balik centang hijau `"Tersalin"` selama 2 detik.

**Daftar Indikator 5 Pilar (MVP Inti = Wajib Ada di v1.0; Ekspansi = Mudah Ditambah di JSON):**

| Pilar | Indikator | Sifat Sinyal | Frekuensi | Strategi Sumber Data (Zero-Cost Auto-Update) | Prioritas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Sektor Riil** | Pertumbuhan PDB (YoY) | *Lagging* | Kuartalan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* (`monthly-curated.json`) | **MVP v1.0** |
| **1. Sektor Riil** | PMI Manufaktur (Garis batas: 50) | *Leading* | Bulanan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* | **MVP v1.0** |
| **1. Sektor Riil** | IKK (Keyakinan Konsumen) & IPR | *Leading* | Bulanan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* | **MVP v1.0** |
| **1. Sektor Riil** | TPT (Pengangguran) & Gini Ratio | *Lagging* | Semesteran | *Verified Cache* (`monthly-curated.json`) | Ekspansi v1.1 |
| **2. Moneter & Perbankan** | BI-Rate (%) | *Leading* | Bulanan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* | **MVP v1.0** |
| **2. Moneter & Perbankan** | Inflasi IHK YoY + Sub: Inti & Volatile Food (Target: 1,5%-3,5%) | *Coincident* | Bulanan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* | **MVP v1.0** |
| **2. Moneter & Perbankan** | *Turunan:* Suku Bunga Riil (*Ex-Post* = BI-Rate - IHK) | *Derived* | Bulanan | Hitung otomatis di `economics.ts` | **MVP v1.0** |
| **2. Moneter & Perbankan** | Pertumbuhan Kredit YoY & **NPL Perbankan** (Batas: 5%) | *Coincident / Lagging* | Bulanan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* | **MVP v1.0** |
| **2. Moneter & Perbankan** | Yield SBN 10Y (%) & IHSG | *Leading* | Harian | Otomatis: Tavily + Gemini (SBN 10Y) & Market Feed (`^JKSE`) + Fallback | **MVP v1.0** |
| **3. Sektor Eksternal** | Kurs USD/IDR | *Leading* | Harian | Otomatis: **Frankfurter API** (Label: Ref. Pasar ECB) | **MVP v1.0** |
| **3. Sektor Eksternal** | Cadangan Devisa (USD Miliar + Bulan Impor) | *Lagging* | Bulanan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* | **MVP v1.0** |
| **3. Sektor Eksternal** | Neraca Perdagangan (Surplus/Defisit USD Miliar) | *Coincident* | Bulanan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* | **MVP v1.0** |
| **3. Sektor Eksternal** | Transaksi Berjalan (% PDB) | *Lagging* | Kuartalan | *Verified Cache* (Rilis NPI BI) | Ekspansi v1.1 |
| **4. Sektor Fiskal** | Defisit APBN (% PDB, Batas UU: 3%) | *Lagging* | Bulanan | Otomatis: Tavily + Gemini Extraction -> *Verified Cache* | **MVP v1.0** |
| **4. Sektor Fiskal** | Realisasi Pendapatan, Belanja & Tax Ratio | *Lagging* | Bulanan/Tahunan | *Verified Cache* (APBN KiTa) | Ekspansi v1.1 |
| **5. Radar Global** | Fed Funds Rate (`DFEDTARU`) & US Treasury 10Y (`DGS10`) | *Leading* | Harian/Bulanan | Otomatis: **FRED API** | **MVP v1.0** |
| **5. Radar Global** | *Turunan:* Spread BI-FFR (`bps`) & Spread SBN-UST (`bps`) | *Derived* | Harian | Hitung otomatis di `economics.ts` | **MVP v1.0** |
| **5. Radar Global** | Indeks Dolar Luas (`DTWEXBGS`) & Minyak Brent (`DCOILBRENTEU`) | *Leading* | Harian | Otomatis: **FRED API** (tanpa pencampuran skala) | **MVP v1.0** |
| **5. Radar Global** | Harga Komoditas Kunci (Batu Bara / CPO / Nikel) | *Leading* | Bulanan | Otomatis: FRED Commodity Series / *Verified Cache* | Ekspansi v1.1 |

---

## 4. Arsitektur Data Hibrida & Pipeline Zero-Cost

### A. Alur Pembaruan Harian (GitHub Actions -> Static JSON -> Vercel)
Seluruh pemanggilan API eksternal DILARANG dijalankan saat pengguna membuka halaman web. Pembaruan dilakukan oleh satu skrip mandiri (`scripts/update-macro.ts`) yang dijalankan oleh **GitHub Actions** setiap pagi hari kerja pukul `05.30 WIB` (`22:30 UTC`) dan dapat juga dipicu manual lewat tombol `Run workflow` di GitHub:

1. **Tarik Data Pasar & Global Otomatis (API Langsung):**
   - **Frankfurter API:** Kurs USD/IDR terbaru + seri 30 hari (*sparkline*) & 12 bulan penuh.
   - **FRED API (`FRED_API_KEY`):** `DFEDTARU` (FFR, 12 bulan penuh), `DGS10` (UST 10Y), `DCOILBRENTEU` (Brent), dan `DTWEXBGS` (Broad USD Index) dengan penyaringan ketat observasi libur (`"."` / `NaN`).
   - **Market Feed (dengan pengaman *try-catch* ketat):** Tarik `^JKSE` (IHSG). Jika terkena *rate limit*, pertahankan nilai valid terakhir beserta tanggal aslinya tanpa menggagalkan pipeline.
2. **Otomasi Penuh 11 Indikator Domestik + Yield SBN 10Y via Tavily Search Grounding + Gemini Structured Extraction:**
   - Klien `fetch` native memanggil `https://api.tavily.com/search` (`TAVILY_API_KEY`, `search_depth: "basic"`, `max_results: 6`, timeout 15 detik) dengan prioritas domain resmi & media ekonomi kredibel (`bi.go.id`, `bps.go.id`, `kemenkeu.go.id`, `ojk.go.id`, `tradingeconomics.com`, `reuters.com`, `cnbcindonesia.com`, `kontan.co.id`, `bisnis.com`, `antaranews.com`).
   - **Jalur Harian (2 kueri):** Yield SBN 10Y RI terbaru + konteks berita makro Indonesia & global hari ini.
   - **Jalur Bulanan/Kuartalan RI (8 kueri terfokus dengan *Smart Frequency Gating*):** berjalan otomatis bila ada `--force-all`, masih ada indikator berstatus `"SIMULATION"`, lewat 3 hari dari `lastMonthlySync`, atau berdekatan dengan jadwal di `official-schedule.json`.
   - **Zero-Hallucination Gate & Anti-Regresi Kronologis:** Gemini (`gemini-3.5-flash-lite`, `responseMimeType: "application/json"`) mengekstrak angka, periode (`periodYYYYMM`), sumber, URL, `evidenceQuote`, dan `confidence`. Nilai hanya diterima jika `confidence === "high"`, lolos *Sanity Bounds* Zod, angka terverifikasi (setelah normalisasi desimal koma/titik) di dalam `evidenceQuote` dan potongan mentah Tavily, serta `periodYYYYMM` tidak mundur dari data terverifikasi yang ada.
   - **Auto-Managed Verified Cache & Rolling History 12 Bulan:** Setiap pembaruan terverifikasi ditulis otomatis ke `src/data/monthly-curated.json` (*verified cache* otomatis, tanpa input manual) dan di-*upsert* ke `src/data/history-monthly.json` secara *rolling* 12 bulan.
3. **Pembuatan Morning Macro Brief (Gemini + Konteks Tavily):**
   - Menyintesis objek `morningBrief` (3 status lencana, 1 paragraf narasi kausal 3 sampai 4 kalimat bebas em-dash, dan daftar tautan sumber resmi) dari gabungan seluruh angka *live* terbaru + konteks berita Tavily.
4. **Validasi & Gerbang Keamanan Data (*Sanity Bounds*):**
   - Validasi seluruh JSON hasil gabungan menggunakan **Zod** plus batas kewajaran (contoh: `USD/IDR` wajib `10.000 - 25.000`, `BI-Rate` wajib `1% - 15%`, `PMI` wajib `20 - 80`, `Inflasi` wajib `-5% - 20%`, `Defisit APBN` wajib `-10% - 10%`).
   - Jika validasi lolos, simpan ke `public/data/latest-macro.json` lalu *auto-commit* ke repositori. Vercel otomatis men-deploy ulang halaman statis dalam ~30 detik. Jika gagal, hentikan skrip agar data lama yang sehat tetap tayang.

### B. Keamanan Kunci API
- `GEMINI_API_KEY`, `FRED_API_KEY`, dan `TAVILY_API_KEY` hanya disimpan di **GitHub Actions Secrets** (untuk produksi) dan `.env.local` (untuk uji lokal). Tidak pernah terpapar di kode browser (*client-side*).

---

## 5. Spesifikasi Teknis (Tech Stack)
- **Framework:** Next.js 15+ (App Router, Static Export / SSG friendly) + TypeScript
- **Styling:** Tailwind CSS
- **Grafik & Sparkline:** Recharts
- **Ikon:** Lucide React
- **Validasi Skema:** Zod
- **Otomasi Data:** GitHub Actions + Node.js (`tsx`)
- **PWA:** Next.js `src/app/manifest.ts` + ikon statis (`192x192`, `512x512`)
- **Hosting:** Vercel Hobby Tier (Gratis)

---

## 6. Roadmap Eksekusi Bertahap di Antigravity (Wajib Berurutan)
- **Tahap 1 (Pondasi UI 3 Lapis + Data Contoh):** Inisialisasi Next.js + Tailwind, bangun sistem desain editorial, navigasi 3 tab (`Pulse`, `Transmisi`, `5 Pilar`), 5 kartu *sparkline*, *Tap-to-Explain Drawer* 2 lapis (Rangkuman Singkat & Rangkuman Detail), grafik bertumpuk terpisah dengan garis batas, *Release Radar*, **Pencarian Cepat (*Quick Search Modal*)**, dan **Tombol Salin Fakta & Sumber** memakai data awal di `public/data/latest-macro.json`. Uji tampilan di ukuran layar HP (390px) dan desktop.
- **Tahap 2 (Mesin Pipeline Auto-Update 21 Indikator):** Buat `scripts/update-macro.ts` + skema validasi Zod (*Sanity Bounds*) dengan arsitektur Hybrid: Frankfurter API, FRED API, Market Feed (`^JKSE`), Tavily Search Grounding (`search_depth: "basic"`), dan Gemini Structured Extraction (*Zero-Hallucination Gate* + *Anti-Regresi Kronologis*) yang memperbarui *auto-managed verified cache* (`monthly-curated.json`), *rolling history* 12 bulan (`history-monthly.json`), serta `public/data/latest-macro.json` secara otomatis penuh. Uji jalankan `npm run update:macro:all` di terminal hingga seluruh 21 indikator teraudit bersih.
- **Tahap 3 (Otomasi GitHub Actions, PWA & Deploy):** Tambahkan `.github/workflows/daily-macro.yml`, `src/app/manifest.ts`, dan ikon PWA. Jalankan `npm run build` hingga bebas error, lalu hubungkan ke GitHub dan Vercel agar aplikasi aktif di HP-mu.
- **Tahap 4 (Ekspansi Opsional Setelah 2 Minggu Pemakaian):** Menambahkan indikator sekunder (TPT, Gini, Transaksi Berjalan, Komoditas CPO/Batu Bara/Nikel) atau mengintegrasikan Web API BPS secara bertahap setelah alur kerja harian terbukti nyaman dipakai.
