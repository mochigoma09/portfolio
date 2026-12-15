# Masahiro Goto — Portfolio

Web Engineer **Masahiro Goto** (X: [@gomagomanomori](https://x.com/gomagomanomori)) のポートフォリオサイトリポジトリです。

**Live URL:** [https://gomagomanomori.f5.si/](https://gomagomanomori.f5.si/)

---

## 構成の特徴

- **ミニマル・モノグラフ構成:** 装飾やカード・タグを排し、英字見出し・余白・写真8点・折りたたみ実績索引で構成。
- **初回イントロ「Exposure」:** セッション初回だけ、暗室の中でFV写真がネガとしてスリットシャッター越しに露光され（実際の読み込み進捗に連動するカウンター・ヘアライン）、ポジに反転してからFVの写真位置へそのまま着地（FLIP）し、見出しがマスクから立ち上がる。任意の入力でスキップ可。`prefers-reduced-motion`・アンカー付きURL・2回目以降は表示しない。
- **背景「一日の光」:** 入力連動スリープ型Canvas2D（静止時0fps）で、スクロールに合わせて地色が朝→昼→午後→夕暮れへ推移し、窓明かりの光条が太陽のように角度と位置を変える。写真の並び（朝の吹き抜け→夜の路地→ダークのAbout帯）と一致させている。全地色で `--ink-muted` 4.5:1 以上。
- **アパーチャの一貫した動き:** イントロのスリット → FVを抜けると写真がスリットへ閉じる → 全面写真（Pl.02 / Pl.07）が開く（光が印画面に落ちる）→ About帯が開く、までを「開閉」ひとつの動きで統一。Works はインデックス番号・技術スタック常時表示のアーカイブ表、Interlude II だけ意図的に写真を重ねる。
- **軽量キネティック演出:** 256px静止画グレインタイル（`grain.webp`）、初期ペイント前のFOUC防止スクリプト（`boot.js`）、2層プレートによるゼロリフロー視差＋図版ごとの奥行き差（`data-depth`）、写真のレンズ収束と図版番号（`Plate 03 / 08`）、スティッキー章見出し（`01 / 05`）、マスク付きスプリットライン見出し、写真の初回表示／フォーカス連動カラー現像、Practice直後と終盤の2点だけに載せたシネマグラフ（H.264優先・遅延ロードのループ動画）、WAAPIアコーディオン、シブリングディミング、下スクロールで退避するヘッダー、アパーチャのように開くAbout帯、コンテナ幅に合わせて1字ずつ組まれる署名、ページ間のView Transitionsをバニラ JS／CSSのみで実装（`prefers-reduced-motion`完全対応）。
- **Zero Dependencies & Strict CSP (`.htaccess`):** 外部npmパッケージ・CDNフォント依存ゼロ。Xserver等のApache環境で `.htaccess` により `style-src 'self'; script-src 'self'; media-src 'self'; frame-ancestors 'none';` と静的アセットの長期キャッシュ・Gzip圧縮（`mod_deflate`）が適用されます。
- **サブディレクトリの別アプリ保護:** 同じ公開ルート配下の `/sweets-palette/`（Laravel）と `/aquratum/`（Vue/Vite）には、`.htaccess` の `<If>` で `Content-Security-Policy` / `X-Frame-Options` / `Permissions-Policy` を適用しません（HSTS・`nosniff`・`Referrer-Policy` は全体適用）。アプリを追加するときは正規表現に名前を足してください。
- **お問い合わせ導線:** Contact Form（Google フォーム）/ X / YOUTRUST の3窓口。CSPを緩めないよう、フォームは `<iframe>` 埋め込みではなく新しいタブで開く外部リンクにしています。フォームURLは `index.html` の Contact と `contact.html` の窓口一覧の2か所、取扱いは `privacy-policy.html` に記載。

---

## OGP画像

`assets/images/og-image.jpg`（`1200x630` JPEG）を `index.html` / `contact.html` の `og:image` と `twitter:image`（`summary_large_image`）に絶対URLで指定しています。左に名前と見出し、右に `photo-01` を配置した構成で、ヘッドレスChromeで1200×630のHTMLを撮影して作りました。`?v=` は付けていないため、差し替えたら X の Card Validator 等でキャッシュを更新してください。

独自ドメインへ移行するときは、`TODO_CANONICAL_DOMAIN` の canonical / `og:url` に加えて、`og:image` と `twitter:image` の `https://gomagomanomori.f5.si/` も置換対象です。

---

## 写真アセット（EXIF完全除去済み・レスポンシブWebP最適化）

`assets/images/` 内に写真8点（sRGBカラー・EXIF / GPSメタデータ完全除去済み、表示時はモノクロから初回表示またはフォーカス／ホバー時にカラーへ緩やかに遷移）と、解像度別 `srcset` 用の `800w` / `1200w` 派生画像、および256pxフィルムグレインタイル `grain.webp` を配置しています。

- `assets/images/photo-01.webp` / `photo-01-800.webp`（FV右側・`1200x1500`・`800x1000` / 比率 `4:5`、`fetchpriority="high"`＋`preload`）
- `assets/images/photo-02.webp` / `photo-02-1200.webp` / `photo-02-800.webp`（Works直後左・`1500x1000`・`1200x800`・`800x533` / 比率 `3:2`）
- `assets/images/photo-03.webp` / `photo-03-800.webp`（Works直後右・`1050x1400`・`800x1067` / 比率 `3:4`）
- `assets/images/photo-04.webp` / `photo-04-1200.webp` / `photo-04-800.webp`（Practice直後・`1600x900`・`1200x675`・`800x450` / 比率 `16:9`）
- `assets/images/photo-05.webp` / `photo-05-800.webp`（終盤Spread A・`1200x1500`・`800x1000` / 比率 `4:5`）
- `assets/images/photo-06.webp` / `photo-06-1200.webp` / `photo-06-800.webp`（終盤Spread B・`1500x1000`・`1200x800`・`800x533` / 比率 `3:2`）
- `assets/images/photo-07.webp` / `photo-07-1200.webp` / `photo-07-800.webp`（終盤Spread C・`1600x1000`・`1200x750`・`800x500` / 比率 `16:10`）
- `assets/images/photo-08.webp` / `photo-08-800.webp`（終盤Spread D・`1050x1400`・`800x1067` / 比率 `3:4`）
- `assets/images/grain.webp`（背景グレインタイル・`256x256` ロスレスRGBA WebP）

---

## ループ動画（シネマグラフ）

Practice直後の水面（`photo-04`）と、About直前の夜の路地（`photo-08`）だけ、静止画の上に短いループを重ねています。`<img>` は残したまま、近づいたときだけ `main.js` が `<video>` を作ります。ハードウェアデコードが広く効く H.264 MP4 を `<source>` 先頭、VP9 WebM をフォールバックとして設定しています。`prefers-reduced-motion: reduce`、`saveData`、`slow-2g` / `2g` では動画を作りません。読み込みに失敗したときも静止画のままです。

生成元は Grok Imagine の Image-to-Video（先頭と末尾を同じ静止画に固定、6秒、720p、音声なし）。元ファイルは `_raw/`（gitignore）に置きます。

- `assets/videos/photo-04.mp4` — H.264 High (`-tune film`) / yuv420p / 1280×720 / 24fps / 5.54秒 / 約 2.5MB / `crf 29`（末尾 0.45秒を先頭へ `xfade`）
- `assets/videos/photo-04.webm` — VP9 / yuv420p / 1280×720 / 24fps / 5.54秒 / 約 1.0MB / `-b:v 1500k`
- `assets/videos/photo-08.mp4` — H.264 High / yuv420p / 720×960 / 24fps / 6.04秒 / 約 542KB / `crf 26`
- `assets/videos/photo-08.webm` — VP9 / yuv420p / 720×960 / 24fps / 6.04秒 / 約 509KB / `crf 34`

`photo-08` の長辺は 960px のままです。生成結果が 720×960 で、看板の文字を 1280px まで引き伸ばすと静止画よりぼけるためです。Spread D の表示幅（およそ 380px）に対しては足ります。

キャッシュを更新するときは `assets/js/main.js` の `VIDEO_ASSET_VERSION` と、HTML の `boot.js` / `style.css` / `main.js` / `grain.webp` / 各画像の `?v=` を揃えて上げてください。

```bash
# photo-04（ループの継ぎ目を 0.45秒クロスフェード。DURATION は ffprobe の値）
ffmpeg -y -i _raw/photo-04.mp4 -filter_complex "\
[0:v]fps=24,scale=1280:720:flags=lanczos,setsar=1,format=yuv420p,split[a][b]; \
[a]trim=start=0.45,setpts=PTS-STARTPTS[main]; \
[b]trim=start=0:end=0.45,setpts=PTS-STARTPTS[head]; \
[main][head]xfade=transition=fade:duration=0.45:offset=5.10,format=yuv420p[v]" \
  -map "[v]" -an -c:v libx264 -profile:v high -tune film -pix_fmt yuv420p -crf 29 -preset slow -movflags +faststart \
  assets/videos/photo-04.mp4

ffmpeg -y -i _raw/photo-04.mp4 -filter_complex "\
[0:v]fps=24,scale=1280:720:flags=lanczos,setsar=1,format=yuv420p,split[a][b]; \
[a]trim=start=0.45,setpts=PTS-STARTPTS[main]; \
[b]trim=start=0:end=0.45,setpts=PTS-STARTPTS[head]; \
[main][head]xfade=transition=fade:duration=0.45:offset=5.10,format=yuv420p[v]" \
  -map "[v]" -an -c:v libvpx-vp9 -pix_fmt yuv420p -b:v 1500k -row-mt 1 -deadline good -cpu-used 2 \
  assets/videos/photo-04.webm

# photo-08（継ぎ目は小さく、xfade なし。音声とカバー画像は落とす）
ffmpeg -y -i _raw/photo-08.mp4 -map 0:v:0 -an \
  -vf "fps=24,scale=720:960:flags=lanczos,setsar=1,format=yuv420p" \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 26 -preset slow -movflags +faststart \
  assets/videos/photo-08.mp4

ffmpeg -y -i _raw/photo-08.mp4 -map 0:v:0 -an \
  -vf "fps=24,scale=720:960:flags=lanczos,setsar=1,format=yuv420p" \
  -c:v libvpx-vp9 -pix_fmt yuv420p -crf 34 -b:v 0 -row-mt 1 -deadline good -cpu-used 2 \
  assets/videos/photo-08.webm
```

---

## 運用前プレースホルダー差し替え箇所

- 独自ドメイン移行時（`index.html`, `contact.html`, `privacy-policy.html`, `sitemap.xml`, `robots.txt`）: `https://gomagomanomori.f5.si/` を新ドメインへ置換
