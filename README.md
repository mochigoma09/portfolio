# Masahiro Goto — Portfolio

Web Engineer **Masahiro Goto** (X: [@gomagomanomori](https://x.com/gomagomanomori)) のポートフォリオサイトリポジトリです。

**Live URL:** [https://gomagomanomori.f5.si/](https://gomagomanomori.f5.si/)

---

## 構成の特徴

- **ミニマル・モノグラフ構成:** 装飾やカード・タグを排し、英字見出し・余白・モノクロ建築写真3点・折りたたみ実績索引で構成。
- **軽量キネティック演出:** Canvas2Dによる建築光影フィールド、SVGフィルムグレイン、独立ウィンドウ視差、マスク付きスプリットライン見出し、WAAPIアコーディオン、シブリングディミング、ダーク章連動ヘッダーをバニラJSのみで実装（`prefers-reduced-motion`完全対応）。
- **Zero Dependencies & Strict CSP (`.htaccess`):** 外部npmパッケージ・CDNフォント依存ゼロ。Xserver等のApache環境で `.htaccess` により `style-src 'self'; script-src 'self'; frame-ancestors 'none';` が適用されます。

---

## 写真アセット（EXIF完全除去済み・WebP最適化）

`assets/images/` 内に建築・都市空間のモノクロ写真（EXIF / GPSメタデータ完全除去済み）を配置しています。

- `assets/images/photo-01.webp`（FV右側・`1200x1500` / 比率 `4:5`）
- `assets/images/photo-02.webp`（中盤左・`1500x1000` / 比率 `3:2`）
- `assets/images/photo-03.webp`（中盤右・`1050x1400` / 比率 `3:4`）

---

## 運用前プレースホルダー差し替え箇所

- 独自ドメイン移行時（`index.html`, `contact.html`, `privacy-policy.html`, `sitemap.xml`, `robots.txt`）: `https://gomagomanomori.f5.si/` を新ドメインへ置換
