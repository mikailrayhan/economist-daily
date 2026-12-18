import type { PillarId, SignalType } from "@/lib/schema";

export interface GlossaryEntry {
  id: string;
  name: string;
  pillar: PillarId;
  signalType: SignalType;
  aliases: string[];
  laymanExplanation: string;
  economistExplanation: string;
  thresholdNote?: string;
}

export const PILLAR_META: Record<
  PillarId,
  {
    id: PillarId;
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  riil: {
    id: "riil",
    label: "1. Sektor Riil",
    shortLabel: "Sektor Riil",
    description: "Denyut produksi, konsumsi rumah tangga, dan pertumbuhan output ekonomi.",
  },
  moneter: {
    id: "moneter",
    label: "2. Moneter & Perbankan",
    shortLabel: "Moneter",
    description: "Kebijakan suku bunga, inflasi, intermediasi kredit, dan stabilitas sistem keuangan.",
  },
  eksternal: {
    id: "eksternal",
    label: "3. Sektor Eksternal",
    shortLabel: "Eksternal",
    description: "Ketahanan nilai tukar Rupiah, bantalan cadangan devisa, dan arus perdagangan luar negeri.",
  },
  fiskal: {
    id: "fiskal",
    label: "4. Sektor Fiskal",
    shortLabel: "Fiskal",
    description: "Disiplin anggaran negara (APBN) dan ruang stimulus pemerintah dalam menopang ekonomi.",
  },
  global: {
    id: "global",
    label: "5. Radar Global",
    shortLabel: "Global",
    description: "Arah kebijakan The Fed, imbal hasil obligasi AS, kekuatan dolar, dan harga energi dunia.",
  },
};

export const GLOSSARY: Record<string, GlossaryEntry> = {
  pdb_yoy: {
    id: "pdb_yoy",
    name: "Pertumbuhan PDB (YoY)",
    pillar: "riil",
    signalType: "Lagging",
    aliases: ["pdb", "gdp", "pertumbuhan ekonomi", "output", "kuartalan", "bps", "sektor riil"],
    laymanExplanation:
      "Mengukur seberapa cepat ekonomi Indonesia membesar dibanding tahun lalu. Jika angkanya stabil di sekitar 5%, peluang kerja dan aktivitas usaha umumnya tetap bergerak.",
    economistExplanation:
      "Pertumbuhan PDB riil tahunan mencerminkan akumulasi konsumsi rumah tangga (sekitar 54% PDB), PMTB, belanja pemerintah, dan ekspor neto. Karena rilisnya kuartalan setelah periode berakhir, PDB berfungsi sebagai konfirmasi akhir siklus bisnis.",
  },
  pmi_manufaktur: {
    id: "pmi_manufaktur",
    name: "PMI Manufaktur",
    pillar: "riil",
    signalType: "Leading",
    aliases: ["pmi", "manufaktur", "pabrik", "industri", "ekspansi", "kontraksi", "s&p global"],
    laymanExplanation:
      "Survei bulanan kepada manajer pabrik tentang pesanan baru dan produksi. Angka di atas 50 berarti pabrik sedang ramai dan menambah aktivitas, sedangkan di bawah 50 berarti aktivitas mulai lesu.",
    economistExplanation:
      "Purchasing Managers' Index merupakan indikator pendahulu (leading) siklus industri yang menangkap perubahan pesanan baru, output, tenaga kerja, dan stok bahan baku sebelum tercermin pada PDB kuartalan.",
    thresholdNote: "Garis batas ekspansi berada di level 50,0 (di atas 50 berarti ekspansi, di bawah 50 berarti kontraksi).",
  },
  ikk: {
    id: "ikk",
    name: "Indeks Keyakinan Konsumen (IKK)",
    pillar: "riil",
    signalType: "Leading",
    aliases: ["ikk", "keyakinan konsumen", "konsumen", "optimis", "daya beli", "konsumsi"],
    laymanExplanation:
      "Menggambarkan seberapa percaya diri masyarakat terhadap penghasilan, ketersediaan kerja, dan rencana belanja 6 bulan ke depan. Di atas 100 berarti konsumen cenderung optimis.",
    economistExplanation:
      "IKK Bank Indonesia menggabungkan Indeks Kondisi Ekonomi Saat Ini (IKE) dan Indeks Ekspektasi Konsumen (IEK). Karena konsumsi rumah tangga adalah motor utama PDB Indonesia, perubahan tren IKK memberi sinyal awal arah permintaan domestik.",
    thresholdNote: "Garis batas optimis berada di level 100,0 (di atas 100 optimis, di bawah 100 pesimis).",
  },
  ipr_yoy: {
    id: "ipr_yoy",
    name: "Indeks Penjualan Riil (IPR YoY)",
    pillar: "riil",
    signalType: "Leading",
    aliases: ["ipr", "penjualan riil", "ritel", "retail", "belanja", "toko eceran"],
    laymanExplanation:
      "Menunjukkan pertumbuhan penjualan barang di toko eceran seperti makanan, sandang, dan bahan bakar. Angka positif menandakan masyarakat masih aktif berbelanja.",
    economistExplanation:
      "IPR menjadi proksi frekuensi bulanan untuk konsumsi barang rumah tangga sekaligus mengonfirmasi apakah optimisme pada IKK benar-benar terwujud menjadi transaksi belanja riil.",
  },
  bi_rate: {
    id: "bi_rate",
    name: "BI-Rate",
    pillar: "moneter",
    signalType: "Leading",
    aliases: ["bi rate", "bi-rate", "birate", "suku bunga", "bunga", "bunga acuan", "rdg", "bank indonesia", "moneter"],
    laymanExplanation:
      "Suku bunga acuan yang ditetapkan Bank Indonesia setiap bulan. Perubahan BI-Rate bertahap memengaruhi bunga KPR, cicilan kredit usaha, dan bunga deposito di bank.",
    economistExplanation:
      "BI-Rate adalah jangkar utama transmisi kebijakan moneter untuk menjaga inflasi dalam koridor sasaran dan menstabilkan nilai tukar Rupiah. Perubahan suku bunga kebijakan membutuhkan jeda waktu (policy lag) 3 hingga 6 kuartal untuk berdampak penuh ke sektor riil.",
    thresholdNote: "Indikator kebijakan bersifat netral warna: kenaikan atau penurunan dibaca sesuai konteks inflasi dan kurs dalam satuan bps.",
  },
  inflasi_ihk: {
    id: "inflasi_ihk",
    name: "Inflasi IHK (YoY)",
    pillar: "moneter",
    signalType: "Coincident",
    aliases: ["inflasi", "ihk", "cpi", "harga", "inflasi inti", "volatile food", "pangan", "deflasi", "bps"],
    laymanExplanation:
      "Laju kenaikan harga barang dan jasa kebutuhan sehari-hari dibanding tahun lalu. Inflasi yang stabil di 1,5% sampai 3,5% menjaga daya beli rumah tangga tetap aman tanpa mematikan gairah usaha.",
    economistExplanation:
      "Inflasi Indeks Harga Konsumen (IHK) diurai menjadi inflasi inti (mencerminkan tekanan permintaan fundamental), volatile food (gejolak pangan), dan administered prices (harga diatur pemerintah). Sasaran BI adalah 2,5% plus minus 1%.",
    thresholdNote: "Koridor sasaran inflasi Bank Indonesia berada di rentang 1,5% hingga 3,5%.",
  },
  suku_bunga_riil: {
    id: "suku_bunga_riil",
    name: "Suku Bunga Riil (Ex-Post)",
    pillar: "moneter",
    signalType: "Derived",
    aliases: ["bunga riil", "suku bunga riil", "bunga", "real rate", "ex-post", "bi rate"],
    laymanExplanation:
      "Selisih antara bunga acuan BI dan inflasi. Jika angkanya positif cukup besar, menyimpan uang di aset Rupiah memberi imbal hasil nyata di atas kenaikan harga barang.",
    economistExplanation:
      "Dihitung otomatis sebagai BI-Rate dikurangi Inflasi IHK YoY. Suku bunga riil positif yang tinggi menunjukkan stance moneter yang ketat (restrictive): menarik arus modal asing untuk menopang Rupiah, tetapi meningkatkan biaya pinjaman riil dunia usaha.",
  },
  pertumbuhan_kredit: {
    id: "pertumbuhan_kredit",
    name: "Pertumbuhan Kredit (YoY)",
    pillar: "moneter",
    signalType: "Coincident",
    aliases: ["kredit", "pinjaman", "perbankan", "bank", "intermediasi", "loan growth"],
    laymanExplanation:
      "Mengukur seberapa cepat bank menyalurkan pinjaman ke dunia usaha dan masyarakat. Kredit yang tumbuh sehat membantu pabrik berekspansi dan ekonomi bergerak.",
    economistExplanation:
      "Pertumbuhan kredit perbankan merupakan jalur utama (credit channel) transmisi kebijakan moneter menuju sektor riil. Perlambatan kredit saat BI-Rate tinggi menandakan efek pengetatan moneter mulai bekerja.",
  },
  npl_gross: {
    id: "npl_gross",
    name: "NPL Gross Perbankan",
    pillar: "moneter",
    signalType: "Lagging",
    aliases: ["npl", "kredit macet", "kredit", "perbankan", "ojk", "risiko kredit"],
    laymanExplanation:
      "Persentase pinjaman bank yang pembayarannya menunggak atau macet. Semakin rendah angkanya (di bawah 3%), semakin sehat kondisi perbankan nasional.",
    economistExplanation:
      "Non-Performing Loan (NPL) gross adalah indikator ketertinggalan (lagging) kualitas aset perbankan. Kenaikan NPL memicu bank memperketat syarat penyaluran kredit baru (credit crunch) yang dapat memperlambat pemulihan sektor riil.",
    thresholdNote: "Batas sehat di bawah 3%, waspada di rentang 3% sampai 4,99%, dan ambang batas waspada OJK di 5,0%.",
  },
  yield_sbn_10y: {
    id: "yield_sbn_10y",
    name: "Yield SBN 10 Tahun",
    pillar: "moneter",
    signalType: "Leading",
    aliases: ["sbn", "yield sbn", "obligasi", "surat utang", "sun", "yield", "imbal hasil"],
    laymanExplanation:
      "Tingkat imbal hasil surat utang negara Indonesia tenor 10 tahun. Jika angkanya naik cepat, artinya investor meminta bunga lebih tinggi karena melihat risiko pasar meningkat, sehingga biaya utang pemerintah ikut naik.",
    economistExplanation:
      "Yield SBN 10Y menjadi tolok ukur biaya pembiayaan fiskal jangka panjang dan sentimen investor global terhadap risiko makro Indonesia. Selisihnya terhadap US Treasury 10Y (spread) menjadi barometer langsung risiko arus modal keluar (capital outflow).",
  },
  ihsg: {
    id: "ihsg",
    name: "IHSG (Indeks Harga Saham Gabungan)",
    pillar: "moneter",
    signalType: "Leading",
    aliases: ["ihsg", "saham", "bei", "bursa", "jkse", "pasar modal", "idx"],
    laymanExplanation:
      "Rata-rata pergerakan harga saham seluruh perusahaan yang tercatat di Bursa Efek Indonesia. Angka ini mencerminkan suasana optimisme atau kehati-hatian investor di pasar modal domestik.",
    economistExplanation:
      "IHSG merefleksikan ekspektasi laba korporasi, likuiditas domestik, serta aliran modal portofolio asing. Dalam mekanisme transmisi, gejolak kurs dan kenaikan yield obligasi sering menekan valuasi saham perbankan dan sektor sensitif suku bunga.",
  },
  usd_idr: {
    id: "usd_idr",
    name: "Kurs USD/IDR",
    pillar: "eksternal",
    signalType: "Leading",
    aliases: ["usd/idr", "usdidr", "kurs", "rupiah", "dolar", "dollar", "nilai tukar", "valas", "idr"],
    laymanExplanation:
      "Harga 1 Dolar AS dalam Rupiah. Jika angkanya naik (Rupiah melemah), harga barang impor seperti gandum, elektronik, dan bahan baku industri cenderung ikut mahal.",
    economistExplanation:
      "Nilai tukar USD/IDR adalah saluran transmisi eksternal tercepat ke inflasi barang impor (imported inflation) dan beban subsidi energi APBN. Tekanan pelemahan kurs yang persisten sering membatasi ruang Bank Indonesia untuk menurunkan BI-Rate.",
  },
  cadangan_devisa: {
    id: "cadangan_devisa",
    name: "Cadangan Devisa",
    pillar: "eksternal",
    signalType: "Lagging",
    aliases: ["cadev", "cadangan devisa", "devisa", "fx reserves", "valas", "bulan impor"],
    laymanExplanation:
      "Tabungan valuta asing yang dikelola Bank Indonesia untuk membayar impor, utang luar negeri pemerintah, dan menjaga agar nilai tukar Rupiah tidak bergejolak tajam.",
    economistExplanation:
      "Posisi cadangan devisa diukur kecukupannya terhadap standar internasional minimal 3 bulan impor. Penurunan tajam cadangan devisa biasanya menandakan intensitas intervensi BI di pasar valas (triple intervention) untuk menahan pelemahan Rupiah.",
    thresholdNote: "Standar kecukupan internasional adalah minimal 3,0 bulan pembiayaan impor.",
  },
  neraca_perdagangan: {
    id: "neraca_perdagangan",
    name: "Neraca Perdagangan",
    pillar: "eksternal",
    signalType: "Coincident",
    aliases: ["neraca perdagangan", "neraca dagang", "trade balance", "ekspor", "impor", "surplus"],
    laymanExplanation:
      "Selisih antara nilai barang yang dijual Indonesia ke luar negeri (ekspor) dan barang yang dibeli dari luar negeri (impor). Surplus berarti devisa yang masuk lebih besar daripada yang keluar.",
    economistExplanation:
      "Surplus neraca perdagangan yang konsisten menopang pasokan valas domestik dan meredam defisit transaksi berjalan. Namun, menyempitnya surplus perlu dicermati apakah berasal dari turunnya harga komoditas ekspor atau naiknya impor barang modal untuk investasi.",
  },
  defisit_apbn: {
    id: "defisit_apbn",
    name: "Defisit APBN (% PDB)",
    pillar: "fiskal",
    signalType: "Lagging",
    aliases: ["apbn", "defisit", "defisit apbn", "fiskal", "anggaran", "kemenkeu", "apbn kita", "pajak", "belanja negara"],
    laymanExplanation:
      "Selisih ketika belanja negara lebih besar daripada pendapatan pajak dan negara, diukur sebagai persentase dari total ekonomi. Undang-Undang membatasi defisit maksimal 3% agar utang negara tetap terkendali.",
    economistExplanation:
      "Rasio defisit fiskal terhadap PDB menjadi jangkar kredibilitas fiskal Indonesia di mata lembaga pemeringkat dan investor SBN. Jika defisit mendekati batas UU 3%, pasar biasanya merespons dengan meminta yield SBN lebih tinggi (risiko fiscal dominance).",
    thresholdNote: "Zona aman <= 2,5% PDB, waspada 2,51% sampai 2,99% PDB, dan batas maksimum UU Keuangan Negara di 3,0% PDB.",
  },
  ffr: {
    id: "ffr",
    name: "Fed Funds Rate (FFR)",
    pillar: "global",
    signalType: "Leading",
    aliases: ["ffr", "the fed", "fed", "fed funds rate", "fomc", "bunga as", "suku bunga as", "bunga"],
    laymanExplanation:
      "Suku bunga acuan bank sentral Amerika Serikat (The Fed). Karena dolar AS adalah mata uang utama dunia, arah bunga The Fed ikut menentukan aliran dana global ke negara berkembang termasuk Indonesia.",
    economistExplanation:
      "Target batas atas FFR menjadi referensi biaya modal bebas risiko global. Ketika The Fed menahan suku bunga tinggi lebih lama (higher for longer), selisih bunga dengan Indonesia menyempit sehingga Bank Indonesia cenderung bersikap hati-hati.",
    thresholdNote: "Indikator kebijakan moneter AS bersifat netral warna dan dibaca perubahan arahnya dalam satuan bps.",
  },
  ust_10y: {
    id: "ust_10y",
    name: "US Treasury 10 Tahun",
    pillar: "global",
    signalType: "Leading",
    aliases: ["ust", "ust 10y", "us treasury", "treasury", "obligasi as", "yield as", "dgs10"],
    laymanExplanation:
      "Imbal hasil surat utang pemerintah AS tenor 10 tahun yang dianggap paling aman di dunia. Saat angkanya naik, investor global sering memindahkan dananya ke aset AS.",
    economistExplanation:
      "Yield US Treasury 10Y mencerminkan ekspektasi pertumbuhan ekonomi AS, inflasi jangka panjang, serta suplai utang fiskal AS. Lonjakan UST 10Y secara langsung menekan harga obligasi negara berkembang dan mempersempit spread SBN.",
  },
  spread_bi_ffr: {
    id: "spread_bi_ffr",
    name: "Spread BI-Rate vs FFR",
    pillar: "global",
    signalType: "Derived",
    aliases: ["spread bi", "spread ffr", "selisih bunga", "bi rate", "ffr", "the fed", "bps"],
    laymanExplanation:
      "Selisih bunga acuan Indonesia dibandingkan Amerika Serikat (dalam basis poin, 100 bps = 1%). Semakin lebar selisihnya, semakin menarik imbal hasil aset Rupiah bagi investor global.",
    economistExplanation:
      "Dihitung otomatis sebagai (BI-Rate dikurangi FFR) dikali 100 bps. Spread suku bunga kebijakan yang terlalu tipis meningkatkan kerentanan Rupiah terhadap sentimen risk-off global dan mempersempit ruang pelonggaran moneter BI.",
  },
  spread_sbn_ust: {
    id: "spread_sbn_ust",
    name: "Spread SBN 10Y vs UST 10Y",
    pillar: "global",
    signalType: "Derived",
    aliases: ["spread sbn", "spread ust", "spread obligasi", "capital outflow", "premi risiko", "sbn", "ust", "bps"],
    laymanExplanation:
      "Tambahan imbal hasil yang ditawarkan obligasi pemerintah Indonesia dibanding obligasi pemerintah AS. Angka ini berfungsi sebagai premi risiko agar dana asing tetap nyaman bertahan di Indonesia.",
    economistExplanation:
      "Dihitung otomatis sebagai (Yield SBN 10Y dikurangi Yield UST 10Y) dikali 100 bps. Penyempitan spread yang dipicu lonjakan UST 10Y dapat memicu arus keluar portofolio (capital outflow) di pasar obligasi domestik.",
  },
  dxy: {
    id: "dxy",
    name: "Indeks Dolar Global (DXY)",
    pillar: "global",
    signalType: "Leading",
    aliases: ["dxy", "indeks dolar", "dolar", "dollar", "kurs", "usd", "broad usd"],
    laymanExplanation:
      "Ukuran kekuatan Dolar AS terhadap sekumpulan mata uang utama dunia (Euro, Yen, Pound, dan lainnya). Jika DXY menguat tinggi, mayoritas mata uang Asia termasuk Rupiah ikut tertekan.",
    economistExplanation:
      "DXY membantu membedakan apakah pelemahan USD/IDR disebabkan oleh faktor penguatan dolar secara global (broad USD strength) atau oleh faktor domestik Indonesia sendiri (idiosyncratic shock).",
  },
  brent: {
    id: "brent",
    name: "Harga Minyak Brent",
    pillar: "global",
    signalType: "Leading",
    aliases: ["brent", "minyak", "minyak mentah", "energi", "bbm", "subsidi", "oil", "crude"],
    laymanExplanation:
      "Patokan harga minyak mentah internasional. Karena Indonesia adalah pengimpor bersih minyak, lonjakan harga Brent berpotensi menambah beban subsidi BBM di APBN dan mendorong ongkos logistik.",
    economistExplanation:
      "Harga minyak Brent terhubung langsung dengan dua jalur risiko makro Indonesia: risiko inflasi energi (administered prices) dan risiko pelebaran defisit fiskal melalui pembengkakan belanja subsidi serta kompensasi energi.",
  },
};
