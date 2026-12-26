# Morphē — 開発ガイド

[画面設計、図の区別、検証手順](ART-DIRECTION.md)も参照してください。

## 構成

```text
index.html                    トップ・代表作・研究ノート・全作品の索引
explore.html                  詳細展示・FoldLensの比較・音声練習・3D展示
studies/                      FoldLens と構造検査の解説
en/                           英語要約
exhibition/                   展示ガイド
assets/
  home/                       トップ専用のスタイル、描画、スクロール制御
    interaction.css           重ね合わせ、時刻をそろえた比較、会話の操作部
    audio/                    Offscript「今日はパス」の英語音声5本
    offscript.css / .mjs      代表作3件目の会話、選択とフォーカスの制御
    images/                   代表作の静止画、教材の画面、映像ポスター
  speech/                     音声練習と「I wonder. → I wander.」の横・縦映像
  world/                      球の記録と再生、物体分離の図
  css/
    base.css                  共通トークン、ナビゲーション
    design/                   設計展示（HTMLの読み込み順を維持）
      stage.css               基本画面・操作・レスポンシブ
      atomic.css              原子の表示
      graph.css               残基グラフ・行列・RBF
      refinements.css         後続の表示調整
    exhibition.css            研究・開発展示
    portfolio.css             目次・図・事例
    flux.css                  書体と研究ノート、映像の再生ボタン
    opening.css               表紙とナビゲーション
    foldlens.css              FoldLens の図版、比較画面、解説
    selected.css              代表作品4件の一覧と造形
    study.css                 詳細記事・英語要約・展示ガイド
  plume/                      表紙の横・縦画像、曲線、光の描画とメニュー
  flux/                       研究ノートの〈潮〉と従来の〈羽〉の映像・静止画
  opening/                    表示用データ、接写の連番画像、代表作品の図と利用条件
  gallery/                    詳細展示の画像9点。元のコミットに固定した画像を予備に使う
  fonts/                      DM Sans、Bodoni Moda と各書体の SIL Open Font License
  js/
    opening/                  index.mjs で各場面の移動と履歴を管理
    flux.js                   映像の読み込み、再生状態、端末設定への対応
    plate.mjs                 作品08の図の切替・PDBから距離行列を描画
    pleat.mjs                 抽象図専用の周期曲面と投影
    design.js                 状態・操作・描画の統合エントリ
    design/
      copy.mjs                章の文言・凡例・数式説明
      reference.mjs           PDB解析・模式座標
      geometry.mjs            Å単位の幾何計算（純粋関数）
      schematic.mjs           側鎖・比較用の模式座標
      mesh.mjs                Three.js描画部品
      loading.mjs             展示への接近と直行の検出
    exhibition.js             作品ギャラリー・操作
  data/8znl-ab.pdb             実験座標
  morphe-favicon.png          アイコン
tests/                        数値・静的・ブラウザ・WebGLテスト
preview-rfd3/                 過去の公開プレビュー（独立）
docs/                         現在の仕様と開発履歴
```

## 設計原則

- 参照構造はPDB 8ZNL（鎖A 58残基、鎖B 114残基）。幾何計算にはÅ単位の座標を使い、描画座標と区別する。
- 実験座標と模式表現を分離し、AI推論・結合や機能の実証を主張しない。
- 参照データが取得できない場合は模式図に切り替える。WebGLが利用できない場合はCanvasで表示する。
- 静的GitHub Pagesのルート公開を維持。ビルド・サーバー・秘密鍵は不要。Three.jsはバージョン固定の外部CDNから読み込む。
- 現在のCSS分割はカスケードを保持するための第一段階。描画ループ・UI状態は今後の分割対象。過去プレビューは既存URLを維持するため変更しない。

## テスト

Node.js 22、Python 3 が必要。

```sh
node --test tests/static.test.mjs
npm ci
npx playwright install chromium
python3 -m http.server 4173
# 別のターミナルで
node tests/browser.mjs
mkdir -p /tmp/curiosity-pdb
curl -fsSL https://files.rcsb.org/download/8ZNL.pdb -o /tmp/curiosity-pdb/8ZNL.pdb
node tests/webgl.mjs
```

CIは静的・数値・フォールバック・実験座標の照合・WebGL・PC/モバイル画面を検証する。PRでスクリーンショットを比較し、実画面で確認してからマージする。Safari/iOSの実機検証は別途必要。

## 科学的な仕様

[GEOMETRY.md](GEOMETRY.md) を参照。過去の設計経緯は [archive/geometry-history.md](archive/geometry-history.md) に保存。

## ポートフォリオと展示

- 目次・事例は `index.html`、`assets/css/selected.css`、`assets/css/portfolio.css`。目次と事例の順序を一致させ、旧ページの `#works`、各事例、`#designJourney` へのリンクを維持する。3D展示はヘッダーと作品08から直接開ける。
- 表紙の `#journey` は画面寸法と展開状態に合わせて高さを調整する。リサイズ時は後続の `#designJourney` が移動先の座標を測る前に高さを確定する。3D展示を開いた状態で画面の向きを変えても、選んだ場面が画面の上端に残ることを確認する。
- `tests/opening.mjs` で拡大前後の画像取得、5件の数値、解説からの移動、一覧の履歴、表示データがない場合の動作を検証する。`#foldlens` と `#work-foldlens` は別の位置を指す。前者は図版、後者は既存の本文。
- 表紙のピリオドは見出しと同じ DM Sans で組む。`assets/plume/cover.css` の `.flux-art::after` で元画像の赤い点を背景色に溶かし、線の始まりをぼかす。横長は 1487 × 1058、縦長・正方形は 971 × 1619。画像を差し替える場合は、CSS の原寸と点の位置、`paths.mjs` の各曲線を一緒に確認する。光は `cover.js`、スクロール時の粒子は `assets/js/opening/field.mjs` が同じ座標を参照する。
- 表紙の「作品を見る」とナビゲーションの「作品」は `#works` に進む。FoldLensは表紙から下にスクロールするか、作品紹介のリンク（`#foldlens`）から開く。幅760px以下では「作品」と「EN」を残し、メニューから全項目を開ける。Escで閉じると開閉ボタンにフォーカスが戻る。
- 画面外や画面遷移中は表紙の光を停止する。動きを減らす設定または通信量節約が有効なら手動再生を待つ。研究ノートの〈潮〉は従来の動画とWebPを使う。旧版の〈羽〉の動画は新しい表紙で読み込まない。
- `tests/browser.mjs` から `tests/flux.mjs` を実行し、縦横の画像選択と取得数、端末設定、光の停止・再開、〈潮〉の再生、研究ノートへの移動を確認する。
- `assets/8znl.webp` は同梱PDBの実験座標を重原子の球で描いた静止図。鎖Aを水色、鎖Bを青、鎖Aとの重原子間距離が4 Å以下の鎖Bの17残基を金色で示す。設計コンペで生成した構造と混同しない。
- 実績の根拠は各事例の公開資料。学習・推論・可視化・検討中の計画を区別する。非公開資料や個別の問い合わせ内容を含めない。
- `tests/webgl.mjs` から `tests/portfolio.mjs` を実行し、外部リソースを遮断した状態でも5つの画面幅で目次・工程・詳細の開閉を検証する。画面は既存のスクリーンショット成果物にまとめる。

### 3D展示の確認手順

- コンペの4工程と展示の5場面は別のもの。展示のURLは `#designJourney`、`#designAtoms`、`#designGeometry`、`#designSequenceScene`、`#designCompare` を維持する。
- 高さ700 CSS px以上ではスクロール位置と場面を同期する。低い画面では各場面内でページ全体をスクロールできるようにし、場面はボタンで移動する。
- 「距離」の行列は幅1280px・高さ700px以上で模型の横に表示し、それ以外はモーダルで開く。ラベルの検証は `data-graph-layout` が再描画後の値になってから行う。
- 画面回転、同じ2点の再選択、配列の先頭・末尾、行列の拡大とEscでの復帰を確認する。自動再生の一時停止・再開は手動での場面切り替えと区別する。

### 説明に用いた公開資料

- 研究と開発の記録は各項目のリンクを参照。モデルの一般的な説明と本人の実施範囲を分ける。
- [RFdiffusion3](https://rosettacommons.github.io/foundry/models/rfd3/input.html)・[ProteinMPNN](https://pmc.ncbi.nlm.nih.gov/articles/PMC9997061/)・[RF3](https://rosettacommons.github.io/foundry/models/rf3/index.html) はそれぞれ別のモデル。
- [EMBL-EBIによる予測信頼度の解説](https://www.ebi.ac.uk/training/online/courses/alphafold/inputs-and-outputs/evaluating-alphafolds-predicted-structures-using-confidence-scores/confidence-scores-in-alphafold-multimer/) は指標の意味の参考。モデルをまたいで閾値を流用しない。
- [STEVE原著](https://arxiv.org/abs/2205.14065) は動画の物体中心表現の参考。個別演習の結果を原著の性能として扱わない。
- [PDB 8ZNL](https://www.rcsb.org/structure/8ZNL) は3D展示の参照構造。

## 記事と展示の検査

- 記事は `studies/foldlens/` と `studies/ensemble/`。一覧と記事で数値が一致し、単位・標本数・系の違い・参照先を読めることを確認する。出典は [改善計画](PORTFOLIO-PLAN.md) に集約した。
- `en/` は英語要約。日本語版の完全な翻訳ではない。展示の入口は `exhibition/`。静止画と5つのリンクから従来の場面へ進むため、描画状態やURLの実装は1か所で管理する。
- `tests/editorial.mjs` は5ページの横幅と遷移、展示への直行、axe-coreによるWCAG A/AA（一部）の自動検査、表示画像10点の復号、外部URLの応答を調べる。画像検査とリンク検査はネットワーク接続を必要とする。404・410と、手動確認が必要なタイムアウトやアクセス制限を区別する。
- 実機ではiOS Safariの縦横切替、VoiceOverでの見出し移動、選択欄から距離の読み上げ、行列の開閉とフォーカス復帰、拡大文字を確認する。自動検査の結果だけでは判定しない。

### 座標を表示するまで

1. `design/loading.mjs` が展示への接近またはハッシュによる直行を検出。PDB・幾何モジュール・Three.jsはこの時点で要求する。表示前に操作用のイベントだけを接続しておく。
2. `reference.mjs` で得た実験座標を `geometry.mjs` で距離と近傍に変換する。距離の単位はÅのまま保持し、描画用の中心移動や倍率を適用しない。
3. `mesh.mjs` がThree.js用のリボンや光源環境を作る。`design.js` は選択中の残基を立体構造、ラベル、行列で共有する。画面外では描画を休止する。WebGLと座標の取得失敗は別々に扱う。
4. PDBが読めない場合は模式座標に切り替え、実験値を示す操作を無効化する。Three.jsだけが失敗した場合はCanvasで実験座標を扱える。

### 公開前と定期点検

作品追加時・依存更新時と四半期ごとに、次の項目を点検する。

- 新たな氏名表記・連絡先・研究成果・教材・他者の情報が差分や添付画像にないかを確認する。権限が不明なものは掲載しない。
- Google Fonts、画像を配信するGitHub、Three.jsの固定版を配信するjsDelivrへの通信を確認する。外部画像を差し替えるときはHTMLとギャラリーの両方のコミットIDを更新する。
- `npm ci` 後の依存差分、GitHub Actionsの実行ログ、公開リンクの警告、画像の出典、デモの版をレビューする。ブラウザの幅と通信条件をそろえ、スクリーンショットを比較する。

## スクロール版の確認

トップはビルド不要です。HTTPサーバーを起動し、`/` と `/explore.html` を開きます。以前の `/#foldlens-compare` や `/#designGeometry` などのURLは、詳細展示の該当箇所へ移動します。詳細展示でヘッダーの Morphē を選ぶとトップに戻ります。

- `assets/home/motion.mjs` がセクションの長さと表示位置を測り、通常の縦スクロールに各作品を同期します。作品を操作すると、その場面を離れるまで手動操作が優先されます。
- `selection.mjs` と `forms.mjs` が代表作の造形を描きます。結び目は抽象形です。輪の軌道は `assets/world/runs.json` の観測区間と柔らかい床の記録、波の厚みはOffscriptで金曜日に誘い返す音声の強弱を使っています。どちらも造形のために縮尺や奥行きを調整しています。動きを減らす設定やWebGL 2が使えない環境では、対応するWebP画像を表示します。音声素材を差し替えた際は、ローカルサーバーの起動後に `node experiments/offscript-voice.mjs` で音量の配列と静止画を再生成できます（FFmpegとPlaywrightを使用）。
- 作品一覧の短いプレビューは `previews.mjs` が描画する。画面に入ると一度だけ動き、ホバーやキーボードフォーカスでも再生できる。動きを減らす設定やデータ節約時は静止画を使う。
- FoldLensの模型には従来の `display.bin` を、鎖の折りたたみには `8znl-ab.pdb` のA鎖を使います。球の比較画面と表紙の光も詳細展示とコードを共有します。
- 代表作品は全10件のうち、01 FoldLens、03 世界モデル、10 Offscriptです。通常のスクロールでは世界モデルからそのまま `#work-offscript` に進みます。ラーメンのイラストはこの場面用の生成画像です。会話の文面は `index.html` にあり、外部への送信や保存は行いません。2通りの返答に必要な高さを確保して、選び直しても同じ位置で読み比べられるようにしています。JavaScript無効時は金曜に誘い返す一例を表示します。
- 全作品のEnglish Expressions、Offscriptの制作背景、または `#work-speech` の直接指定で、Offscriptの直前に発音の映像が開きます。`film.mjs` は画面に合う向きの映像をこの場面の近くで読み込みます。通常の経路とデータ節約時は動画を自動取得しません。静的サーバーが動画の範囲取得に対応しない場合にも逆方向に移動できるよう、スクロール用の映像はオブジェクトURLで再生します。音声は再生を選択した時だけ流れます。教材画面は例文と発音練習のスクリーンショットです。
- `tests/home.test.mjs` は静的テストから、`tests/home.mjs` はブラウザーとWebGLのテストから呼び出されます。WebGLのテストではPC幅とスマホ幅で順方向と逆方向の描画を比較し、3つの造形を撮影します。


## 何も押さずに見る

- FoldLensを通過すると、同じ向きにそろえた5本の予測が順に重なる。VAMP721の末端へ寄ったときに、左上の全体像に位置を示す輪が残り、01から05の点と下の5つの線画が対応する。拡大図は `ribbon-surface.mjs` で基準モデルを2つの解像度で描き、`closeup.mjs` が5本の中心線と同じ投影で重ねる。途中の構造を合成したり予測の差を引き伸ばしたりしない。動きを減らす設定では最初から末端を表示する。構造データを差し替えたらローカルサーバーの起動後に `node experiments/fold-plates.mjs` で全体と拡大の2枚のWebPを再生成する。
- 世界モデルは球が柱の後ろを通ったあとに柱を透かして接地点を見せる。スクロールを進めても0.90秒の比較位置で止まり、床を替えるボタンにはその時刻の2つの結果が並ぶ。再生やスライダーでは最後まで動かせる。
- Offscriptでは2つの台詞の下にSamの第一声と、手を振る絵、金曜にラーメンを食べる約束の絵が現れる。金曜に誘うと同じ単語に下線がつく。選択するまで会話は確定せず、「英語を隠す」で両方の第一声も消える。
- 日本語版と英語版のどちらも、最初にボタンを押すまで音声を読み込まない。

## 代表作品の動作確認

- FoldLensで「5つを重ねる」（拡大中は「重ねて回す」）を押し、03に切り替えて左右にドラッグする。太いリボンと4つの輪郭は同じカメラで回転する。矢印キーでも回転でき、Homeで向きが戻る。
- 世界モデルで必要に応じて「軌道を比べる」で比較位置へ進み、床を切り替える。スライダーは54コマ目のまま。点線の輪に球が重なる状態と、その下に球が現れる状態を比べる。
- Offscriptで選択肢の英語を隠す。読み上げ用の名前にも英語の答えが残らない。選択後に「会話を聞く」を押すと、誘い、選んだ台詞、その返事の順に再生する。やり直し、画面外への移動、タブを離れる操作で停止する。
- 音声は[Offscriptの同じ場面](https://github.com/Shunsuke-max/offscript-lp/tree/4a8bfab29f624ca7539b9a68fed1e6f166b6fcbe/audio)から収録した。再生操作まで読み込まない。この会話では録音、音声認識、回答の送信は行わない。

## 比較を終えて戻る操作

- FoldLensで03を選択し、「拡大」から「全体に戻す」。選択、向き、重ね表示を引き継ぐ。拡大中に05を選ぶと拡大を終了して05に切り替わる。
- 世界モデルでは、球が隠れる前に床を選ぶと跳ねた後の場面に進む。スライダーで選んだ時刻は、床を替えても保持する。Offscriptでは返事の後、もう一方の返事を直接試せる。どちらも自動で音は鳴らない。
- 作品一覧からPart5 Proを開いて「次の作品」でGCI Worldへ。ブラウザの「戻る」またはEscで一覧の元の行へ戻る。直接開く場合は `#project-part5`、`#project-gci` などを使う。既存の `#work-part5` などは従来どおり詳細展示へ進む。
- 英語版で拡大を往復し、同じ時刻で床を切り替え、金曜日の約束を試す。英語版の軌道図も `assets/world/trajectory.mjs` と `assets/world/runs.json` から描く。

## お問い合わせの公開範囲

日本語版の「自己紹介・連絡」と英語版の「Contact」から、同一のGoogleフォームを新しいタブで開けます。サイトには回答用の `/viewform` だけを置き、フォームを埋め込まず、問い合わせ内容はサイトで送受信しません。フォームを差し替えるときは `index.html` と `en/index.html` の両方を変更し、`npm test` とログアウト状態での閲覧を確認します。
