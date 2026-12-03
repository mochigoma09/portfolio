# Masahiro Goto — Portfolio

Web Engineer **Masahiro Goto** (X: [@gomagomanomori](https://x.com/gomagomanomori)) のポートフォリオサイトリポジトリです。

**Live URL:** [https://gomagomanomori.f5.si/](https://gomagomanomori.f5.si/)

---

## 構成の特徴

- **ミニマル・モノグラフ構成:** 装飾やカード・タグを排し、英字見出し・余白・写真8点・折りたたみ実績索引で構成。
- **軽量キネティック演出:** Canvas2Dによる建築光影フィールド、SVGフィルムグレイン、独立ウィンドウ視差、マスク付きスプリットライン見出し、写真の初回表示／フォーカス連動カラー現像、WAAPIアコーディオン、シブリングディミング、ダーク章連動ヘッダーをバニラJSのみで実装（`prefers-reduced-motion`完全対応）。
- **Zero Dependencies & Strict CSP (`.htaccess`):** 外部npmパッケージ・CDNフォント依存ゼロ。Xserver等のApache環境で `.htaccess` により `style-src 'self'; script-src 'self'; frame-ancestors 'none';` が適用されます。

---

## 写真アセット（EXIF完全除去済み・WebP最適化）

`assets/images/` 内に写真8点（sRGBカラー・EXIF / GPSメタデータ完全除去済み、表示時はモノクロから初回表示またはフォーカス／ホバー時にカラーへ緩やかに遷移）を配置しています。

- `assets/images/photo-01.webp`（FV右側・`1200x1500` / 比率 `4:5`）
- `assets/images/photo-02.webp`（Works直後左・`1500x1000` / 比率 `3:2`）
- `assets/images/photo-03.webp`（Works直後右・`1050x1400` / 比率 `3:4`）
- `assets/images/photo-04.webp`（Practice直後・`1600x900` / 比率 `16:9`）
- `assets/images/photo-05.webp`（終盤Spread A・`1200x1500` / 比率 `4:5`）
- `assets/images/photo-06.webp`（終盤Spread B・`1500x1000` / 比率 `3:2`）
- `assets/images/photo-07.webp`（終盤Spread C・`1600x1000` / 比率 `16:10`）
- `assets/images/photo-08.webp`（終盤Spread D・`1050x1400` / 比率 `3:4`）

---

## 運用前プレースホルダー差し替え箇所

- 独自ドメイン移行時（`index.html`, `contact.html`, `privacy-policy.html`, `sitemap.xml`, `robots.txt`）: `https://gomagomanomori.f5.si/` を新ドメインへ置換
