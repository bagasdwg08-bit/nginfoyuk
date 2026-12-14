import { AdAndBannerConfig, SiteIdentityConfig } from "@/types/cms";

export const DEFAULT_SITE_CONFIG: SiteIdentityConfig = {
  siteName: "Nginfoyuk",
  tagline: "Jernih melihat Nusantara",
  siteTitle: "Berita Terkini Hari Ini, Kabar Akurat Terbaru Indonesia - Nginfoyuk",
  siteDescription:
    "Portal berita nasional, ekonomi, tekno, bola, megapolitan, gaya hidup, video, dan galeri foto terkini dari Nusantara.",
  logoUrl: "/images/nginfoyuk-logo.png",
  companyName: "PT Nginfoyuk Digital Nusantara",
  copyrightYear: "2026",
  certificationText: "Terverifikasi Dewan Pers, Sertifikasi Jurnalisme Terpercaya 2026",
  membershipName: "Nginfoyuk+",
  appDownloadTitle: "Unduh Aplikasi Nginfoyuk",
  appDownloadDescription:
    "Tersedia gratis di Google Play dan App Store untuk akses berita kilat.",
  storeTitle: "Katalog Pilihan Pembaca",
};

export const DEFAULT_AD_CONFIG: AdAndBannerConfig = {
  billboardEnabled: true,
  billboardTitle: "Arsip Data Terbuka dan Liputan Khusus Nginfoyuk+ 2026",
  billboardSubtitle:
    "Peta kebijakan fiskal daerah, grafik proyeksi energi, dan laporan lapangan Nusantara bebas iklan.",
  billboardBadge: "Billboard 970x90",
  billboardCtaLabel: "Gabung Nginfoyuk+",
  promoStripEnabled: true,
  promoStripBadge: "Promo 12.12",
  promoStripText:
    "Diskon 38% Keanggotaan Tahunan Nginfoyuk+ dan Festival Literasi Nusantara 2027",
  promoStripHref: "/kanal/event",
  sidebarPrimaryTitle: "Laporan Khusus Ekonomi dan Kebijakan Nginfoyuk+",
  sidebarPrimaryDesc:
    "Edisi khusus tanpa banner iklan serta buletin analis pasar setiap pagi.",
  sidebarPrimaryCta: "Pelajari paket pembaca",
  sidebarArchiveTitle: "Arsip Surat Kabar Digital dan Riset Daerah",
  sidebarArchiveDesc:
    "Telusuri edisi cetak harian, data provinsi, dan dokumen parlemen terkurasi.",
  sidebarArchiveCta: "Pelajari paket pembaca",
  harianPremiumTitle: "Nginfoyuk Harian Premium",
  harianPremiumDesc:
    "Dapatkan akses ke edisi surat kabar digital harian, jurnalisme data, dan ulasan kebijakan mendalam setiap pagi.",
  harianPremiumCta: "Lihat edisi hari ini",
  newsletterLabel: "Nginfoyuk Brief Newsletter",
  newsletterTitle: "Ringkasan Pagi Pukul 06.30 WIB dari Meja Redaksi Nginfoyuk",
  newsletterDesc:
    "Lima topik kebijakan, pasar, dan laporan lapangan pilihan sebelum jam kerja dimulai.",
  newsletterCta: "Daftar newsletter",
  stickyBottomEnabled: true,
  stickyBottomBadge: "Promo",
  stickyBottomText:
    "Baca bebas gangguan iklan dengan Nginfoyuk+: uji coba 30 hari sekarang.",
  stickyBottomBrand: "Nginfoyuk+",
  stickyBottomCta: "Aktifkan",
};
