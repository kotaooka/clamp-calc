# 開発者向け情報（clamp-calc）

利用者向けの説明は [README.md](../README.md) にあります。

## ファイル構成

```
index.html             画面（スタイルを含む）。日本語版
en/index.html          英語版の画面。tools/make-en.js が index.html と i18n/en.json から作る（手で直さない）
i18n/en.json           英語の訳（日本語の文 → 英語の文の辞書）
js/i18n.js             画面の文を <html lang> に合わせて訳す I18N.t()。{0} などに値を差し込む
js/i18n-en.js          英語の辞書（window.I18N_EN）。tools/make-en.js が作る（手で直さない）
js/clamp.js            計算（4 節リンクの解析、死点、締圧力、仮想仕事による操作力、リンク力、カタログ換算、例の寸法）。Node でも読み込み可
js/app.js              画面処理（機構図、ドラッグ、グラフ、スライダと再生、結果の表示、テーマ、入力の保存、Service Worker の登録）
sw.js                  オフライン用のキャッシュ処理（Service Worker）
manifest.webmanifest   アプリとして追加するための設定
en/manifest.webmanifest 英語版をアプリとして追加するための設定。tools/make-en.js が manifest.webmanifest と i18n/en.json から作る（手で直さない）
og.png / og-en.png     SNS 共有用の画像（tools/make_og.py で作る。英語は --en）
README.en.md           英語の README
icons/                 アプリアイコン（tools/make_icons.py で作る）
docs/screenshots/      README 用のスクリーンショット（tools/screenshots.py で撮る。英語版は en-*.png）
tools/make-en.js       英語版を作る。tools/i18n-scan.js は JS の文字列を調べる。tools/check-en.js はブラウザで日英を比べる
tests/test.js          検算テスト
.github/workflows/     push 時の自動テスト
docs/development.md    この文書
```

## 更新して公開するとき

- GitHub Pages は main ブランチのルートを公開しています

## 英語版

- 画面の文を変えたら、`i18n/en.json` に訳を足して `node tools/make-en.js` を実行する。訳が無い文があると、一覧を出して終了コード 1 で止まる
- `js/` の画面の文は `t('日本語の文')` で囲む。値は `t('最大{0} N', x)` のように `{0}` で差し込む（テンプレート文字列に日本語を直接書かない）。`js/clamp.js` のエラーの文も同じ（Node では訳さずに値だけ差し込む）
- 英語は数値と単位の間を空け（`434 N`）、生成のときに改行しない空白（U+00A0）に置き換える。角度の ° は数値に付ける（`2.18°`）
- 英語版では数値に桁区切りを入れない（`fmt` の `useGrouping`）。日本語版は今までどおり `1,200` と出す
- `node tests/test.js` が、訳の漏れ・使っていない訳・生成したファイルの食い違い・英語版に残った日本語・`{0}` の不一致を確かめる
- 画面の動作は `node tools/check-en.js`（Playwright。`NODE_PATH` に playwright を入れたフォルダを指す）で確かめる。日本語版と英語版に同じ入力（例・誤った入力・死点の無い形など 12 組）を入れて数値と判定が一致すること、ボタン・切り替え・入力のあとで英語版に日本語が残らないこと、言語のリンク、最初の表示（下の「最初の表示」）が例の入力の結果と同じこと、JS を 400 ms 遅らせても開いた直後の CLS が 0.1 以下のこと
- 入力の保存（`clamp-calc-inputs`）と表示切替のキーは日本語版と共通

## テスト

```
node tools/make-en.js # 英語版を作り直す
node tests/test.js    # 不一致があれば終了コード 1
```

## 実装のメモ

- **点の役割**：押えアーム = A・B・S、カップラ = B・C、ロッカ = D・C。`type: 'arm'` はカップラがハンドル（握り H はカップラに付く）、`type: 'base'` はロッカがハンドル（H はロッカに付く）
- **姿勢の解き方**（`makePoser`）：ロッカの角度 ψ から C を出し、B を「A 中心・半径 |AB|」と「C 中心・半径 |BC|」の円の交点から選ぶ。2 つの交点のうち直前の B に近いほうを取り、組み立て方が途中で入れ替わらないようにする
- **たどる向き**：入れた姿勢（ロック位置）から ±0.02° 動かして S が下がる側へ進む。S の最初の極小を死点とし、ハンドルが `op` 回るか、リンクが組めなくなるか、ハンドルの回る向きが逆になるまでたどる。並べ替えて「全開 → ロック」の順にする
- **ハンドル角**：ハンドル（剛体）の絶対角を連続にし、死点で 0、閉じる向きを正にしたもの（`phi`、度）
- **締圧力**：当たり面の高さ `yc = 死点の S.y + e`、`δ = max(0, yc − S.y)`、`F = k·δ`
- **操作力**：隣り合う 2 点の差分で `Fh = k·δ·dδ / (n·dH)`。n はハンドル軸（握りと回転中心を結ぶ線）に直角な単位ベクトルで、握りが閉じる向きに動く側に向ける
- **保持力の換算**：許容値 = 保持力 × カタログのスピンドル位置 ÷ ロック位置での |S.x − A.x|。支点まわりのモーメントが一定とみなす（DESTACO の「How to calculate exerting force, clamping force & holding capacity」の M = X1·HC1、HC = M / Xc）
- **手の力で越えられる調整量の上限**（`handLimit`）：リンクの姿勢は調整量によらないので、`forces` で力だけを計算し直し、最大操作力 = 手の力になる e を二分法で求める。探す範囲は 0 から「全開で当たらない範囲（全開の S.y − 死点の S.y）」まで。その範囲の端でも手の力以下なら `eMax = null`。最大操作力は e に対して増えるだけ（単調）なので二分法で求まる
- **最初の表示**：公開中のページでは JS が約 0.5 秒遅れて届くので、後から中身が入ると画面がずれる（CLS）。`index.html` の `#pts`・`#readout`・`#msgs`・`#res`・`#angLabel` には例の入力（押えアームにハンドルが付く形）の結果をそのまま書いておき、JS は同じ中身で置き換える。`#handLegend` は例の入力で出るので、HTML でも隠さない。図は空のあいだ SVG の viewBox と同じ比の `aspect-ratio` で場所を取る（`#mech` は 560:360 で高さ 380 px まで、`#plot` は幅 480 px 未満で 400:300、それ以外は 560:330。`@media` で切り替える）。計算・例・結果の文を変えたら、この中身も書き直して `i18n/en.json` の訳をそろえる（`tools/check-en.js` が食い違いを見つける）
- **開き角の照合**：|計算した開き角 − カタログ値| ≦ `OPEN_TOL`（10°）なら合うとする。DESTACO 207 のカタログは開き角度に「+10°」の幅を付けているため。ハンドルが操作角度まで開けないとき（`end !== 'op'`）は照合しない
- **例の寸法**：架空の値。ハンドル操作角度に対するアームの開き角の比率と死点越え角（1〜3°）を、ミスミで売っているスーパーツールのクランプ（水平ハンドル式・垂直ハンドル式 TDS）に近づけるため、点を乱数で動かして探した
- **入力の保存**：localStorage のキー `clamp-calc-inputs`。読み書きはすべて try/catch で囲み、保存できない環境でも動きます
- **テーマ**：QC Workbench の全ツールで共通のキー `qc-workbench-theme`

## コードの根拠（規格・資料）

- 保持力の定義と換算：[DESTACO「How to calculate exerting force, clamping force & holding capacity」](https://www.destaco.com/resources/how-to-buy-guides/how-to-calculate-exerting-force-clamping-force--holding-capacity)
- 例の比率：ミスミの商品ページ「下方押え型トグルクランプ（水平ハンドル式）」（スーパーツール、https://jp.misumi-ec.com/vona2/detail/221004925656/ ）と「（垂直ハンドル式）TDS」（ https://jp.misumi-ec.com/vona2/detail/221005512716/ ）。同じページの Q&A で「締圧力」を「ロック時にワークを保持できる力の最大値」としている
- 開き角の幅：[DESTACO 207 シリーズ](https://www.destaco.com/clamping/manual/hold-down-clamps/hold-down-clamps-207.html)（ハンドル 57°・アーム 99°、どちらも +10°）
- 単位：長さは mm、力は N、剛性は N/mm、角度は °（内部はラジアン）。換算係数は使わない

## ツールの使い方

### `tools/screenshots.py`

- README 用のスクリーンショットを撮り直す（docs/screenshots/ に保存）

```
pip install playwright pillow && python -m playwright install chromium
npm pack @fontsource/biz-udpgothic @fontsource/ibm-plex-mono  → 展開したフォルダを FONT_DIR に置く
python tools/screenshots.py [FONT_DIR]    # 日本語版と英語版（en-*.png）を撮る
```

- Python は 3.11 以上
- スクリプトが一時的な HTTP サーバーを自分で立ててページを開く（`http.server` を別に起動しなくてよい）
- 画面と同じ字体（BIZ UDPGothic・IBM Plex Mono）で撮るため、Google Fonts への要求を FONT_DIR のフォントで返す
- og.png はこのスクリプトでは作らない（下の `tools/make_og.py`）

### `tools/make_og.py`

- SNS 共有用の og.png（1200×630、地の色 #1d5c96）をリポジトリのルートに作る。左にツール名・説明・規格や手法の札、右にツールの中身が分かる図を描く（画面のスクリーンショットは使わない）
- ツール名・説明・札を変えたら作り直す。変えるのはファイルの上の「ツールごとに変えるところ」だけ

```
python tools/make_og.py [TTF のフォルダ]        # og.png
python tools/make_og.py --en [TTF のフォルダ]   # og-en.png
```

- 字体は BIZ UDPゴシックの TTF（`BIZUDPGothic-Regular.ttf`・`BIZUDPGothic-Bold.ttf`、Google Fonts の `ofl/bizudpgothic`）。置いたフォルダを引数で指定する。Windows に入っていれば指定は要らない
