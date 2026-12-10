# Masahiro Goto — Portfolio

Web Engineer **Masahiro Goto** (X: [@gomagomanomori](https://x.com/gomagomanomori)) のポートフォリオサイトリポジトリです。

**Live URL:** [https://gomagomanomori.f5.si/](https://gomagomanomori.f5.si/)

---

## 構成の特徴

- **ミニマル・モノグラフ構成:** 装飾やカード・タグを排し、英字見出し・余白・写真8点・折りたたみ実績索引で構成。
- **軽量キネティック演出:** Canvas2Dによる建築光影フィールド、SVGフィルムグレイン、独立ウィンドウ視差、マスク付きスプリットライン見出し、写真の初回表示／フォーカス連動カラー現像、Practice直後と終盤の2点だけに載せたシネマグラフ（静止画の上へ遅延ロードするループ動画）、WAAPIアコーディオン、シブリングディミング、ダーク章連動ヘッダーをバニラJSのみで実装（`prefers-reduced-motion`完全対応）。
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

## ループ動画（シネマグラフ）

Practice直後の水面（`photo-04`）と、About直前の夜の路地（`photo-08`）だけ、静止画の上に短いループを重ねています。`<img>` は残したまま、近づいたときだけ `main.js` が `<video>` を作ります。`prefers-reduced-motion: reduce`、`saveData`、`slow-2g` / `2g` では動画を作りません。読み込みに失敗したときも静止画のままです。

生成元は Grok Imagine の Image-to-Video（先頭と末尾を同じ静止画に固定、6秒、720p、音声なし）。元ファイルは `_raw/`（gitignore）に置きます。

- `assets/videos/photo-04.webm` — VP9 / yuv420p / 1280×720 / 24fps / 5.54秒 / 約 1.0MB。末尾と先頭の水面がずれるため、末尾 0.45秒を先頭へ `xfade` しています。水面は動きが大きく CRF だけでは 1.2MB に収まらないため、VP9 は `-b:v 1500k` です。
- `assets/videos/photo-04.mp4` — H.264 High / yuv420p / 1280×720 / 24fps / 5.54秒 / 約 1.5MB / `crf 32`
- `assets/videos/photo-08.webm` — VP9 / yuv420p / 720×960 / 24fps / 6.04秒 / 約 509KB / `crf 34`
- `assets/videos/photo-08.mp4` — H.264 High / yuv420p / 720×960 / 24fps / 6.04秒 / 約 542KB / `crf 26`

`photo-08` の長辺は 960px のままです。生成結果が 720×960 で、看板の文字を 1280px まで引き伸ばすと静止画よりぼけるためです。Spread D の表示幅（およそ 380px）に対しては足ります。

キャッシュを更新するときは `assets/js/main.js` の `VIDEO_ASSET_VERSION` と、HTML の `style.css` / `main.js` の `?v=` を揃えて上げてください。

```bash
# photo-04（ループの継ぎ目を 0.45秒クロスフェード。DURATION は ffprobe の値）
ffmpeg -y -i _raw/photo-04.mp4 -filter_complex "\
[0:v]fps=24,scale=1280:720:flags=lanczos,setsar=1,format=yuv420p,split[a][b]; \
[a]trim=start=0.45,setpts=PTS-STARTPTS[main]; \
[b]trim=start=0:end=0.45,setpts=PTS-STARTPTS[head]; \
[main][head]xfade=transition=fade:duration=0.45:offset=5.10,format=yuv420p[v]" \
  -map "[v]" -an -c:v libvpx-vp9 -pix_fmt yuv420p -b:v 1500k -row-mt 1 -deadline good -cpu-used 2 \
  assets/videos/photo-04.webm

ffmpeg -y -i _raw/photo-04.mp4 -filter_complex "\
[0:v]fps=24,scale=1280:720:flags=lanczos,setsar=1,format=yuv420p,split[a][b]; \
[a]trim=start=0.45,setpts=PTS-STARTPTS[main]; \
[b]trim=start=0:end=0.45,setpts=PTS-STARTPTS[head]; \
[main][head]xfade=transition=fade:duration=0.45:offset=5.10,format=yuv420p[v]" \
  -map "[v]" -an -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 32 -preset slow -movflags +faststart \
  assets/videos/photo-04.mp4

# photo-08（継ぎ目は小さく、xfade なし。音声とカバー画像は落とす）
ffmpeg -y -i _raw/photo-08.mp4 -map 0:v:0 -an \
  -vf "fps=24,scale=720:960:flags=lanczos,setsar=1,format=yuv420p" \
  -c:v libvpx-vp9 -pix_fmt yuv420p -crf 34 -b:v 0 -row-mt 1 -deadline good -cpu-used 2 \
  assets/videos/photo-08.webm

ffmpeg -y -i _raw/photo-08.mp4 -map 0:v:0 -an \
  -vf "fps=24,scale=720:960:flags=lanczos,setsar=1,format=yuv420p" \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 26 -preset slow -movflags +faststart \
  assets/videos/photo-08.mp4
```

---

## 運用前プレースホルダー差し替え箇所

- 独自ドメイン移行時（`index.html`, `contact.html`, `privacy-policy.html`, `sitemap.xml`, `robots.txt`）: `https://gomagomanomori.f5.si/` を新ドメインへ置換
