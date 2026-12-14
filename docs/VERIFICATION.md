# Morphē の検証結果と残課題

2026-12-14 · [変更の目的](PORTFOLIO-PLAN.md) · [監査台帳](AUDIT-130.md) · [PR #24 の最新検査](https://github.com/Shunsuke-max/Shunsuke-max.github.io/pull/24/checks)

## 段階ごとの確認

以下は [PR #24](https://github.com/Shunsuke-max/Shunsuke-max.github.io/pull/24) で実行した検査。2026年12月14日に [6dbcf67](https://github.com/Shunsuke-max/Shunsuke-max.github.io/commit/6dbcf67bdadb21dc85b0313e8d3cfc6eaf67e9ba) として main に取り込んだ。その後のデザイン変更は[視覚設計と検証記録](ART-DIRECTION.md)と [PR #25 の検査](https://github.com/Shunsuke-max/Shunsuke-max.github.io/pull/25/checks)にまとめた。

|段階・実行ログ|結果|コードと画面のレビューで確認したこと|
|---|---|---|
|[基準版 7c46f22](https://github.com/Shunsuke-max/Shunsuke-max.github.io/actions/runs/49282589371)|両ジョブ成功|PCとモバイルの入口、旧アンカー、静止図、5場面と代替表示を基準に設定。|
|[B 作品一覧](https://github.com/Shunsuke-max/Shunsuke-max.github.io/actions/runs/49289160516)|両ジョブ成功|目次と本文の9件が同順。基準版のHTMLにあった全130のIDを維持し、研究構想を代表作から分離。各幅でリンク先の見出しが表示領域内にある。|
|[C 詳細記事](https://github.com/Shunsuke-max/Shunsuke-max.github.io/actions/runs/49290063144)|両ジョブ成功|表の数値を公開READMEに照合。全体の形と界面の不確かさ、標準と追加の判定を区別。PC・スマートフォン幅で単位の折り返しと記事への導線を確認。|
|[D 表示と読み込み](https://github.com/Shunsuke-max/Shunsuke-max.github.io/actions/runs/49290797114)|両ジョブ成功、静的・数値21件成功|ハッシュで直接開く場合も実験構造を表示。通常接続で10画像を復号、外部22 URLがHTTP 200。外部遮断時の代替表示も検査。|
|[依存更新と画面比較](https://github.com/Shunsuke-max/Shunsuke-max.github.io/actions/runs/49291808349)|両ジョブ成功|Playwright 1.65.1に更新。npm ci 時の脆弱性報告は0件。5ページと距離の場面でaxe-coreの対象ルールの違反は0件。|

[見出し調整時の検査](https://github.com/Shunsuke-max/Shunsuke-max.github.io/actions/runs/49293445348)では3幅で見出しの折り返しを確認した後、アニメーション中のWebGL画面の要素撮影で安定待ちが30秒を超過した。全画面の5枚に限り、再スクロールを伴う要素撮影から画面撮影に変更。前後で場面番号・表示範囲・WebGL使用を検査し、距離計算と操作の判定条件は維持した。

## 比較方法と判定範囲

- [変更前の成果物](https://github.com/Shunsuke-max/Shunsuke-max.github.io/actions/runs/49282589371/artifacts/16750290369) と変更後のジョブの `webgl-screenshots` で、同じ幅・通信条件のファイルを比較する。GitHubへのログインが必要になる場合があり、成果物には保存期限がある。
- 外部通信を遮断した画像は `portfolio-1440-intro.png` と `portfolio-390-intro.png` など。通常接続の追加撮影は `review-*`。[比較用の実行](https://github.com/Shunsuke-max/Shunsuke-max.github.io/actions/runs/49291808349/artifacts/16752629353)では同じブラウザで公開版を before、検証版を after として撮影。幅390 pxで見出しが「読」と「む」の間などで折り返されたため、撮影後に文節位置で折り返すようにし、自動検査も追加。以後の回帰検査はブランチの画面だけを保存する。
- Chromium の幅1440、1024、768、390、320 pxで作品一覧、ギャラリー、章・工程のリンク、詳細の開閉、意図しない横スクロールを検査。別に縦横9通りの寸法と5場面で操作パネル、位置、重なりを確認。5ページの内部リンクと戻り先は静的検査、ページ幅は1440、390、320 pxで確認する。
- 8ZNLの同梱データをRCSBの座標と照合。バインダー58残基のCα間距離3,364要素は対角成分と逆向きも含む。近傍数は1〜57。実験構造でのチェックは描画・距離計算の検証であり、設計モデルの性能評価には使わない。
- 初期画面でPDBとThree.jsを要求しないこと、展示に移動後にPDBを1回だけ取得することを検査。時間短縮や消費電力削減の実測値はない。
- 幅390 pxでaxe-coreのWCAG 2.0および2.1 A/AA対象ルールを実行。キーボード選択、距離のテキスト表示、Escでのフォーカス復帰も回帰検査に含めた。実際の読み上げや規格全体への適合は未判定。
- 22件はページ内の外部リンク先への応答。デモ全機能、認証後の操作、別リポジトリのテスト、研究計算の再実行は対象外。FoldLens Coreの145件は同リポジトリの公表値。

再現手順は[開発ガイド](DEVELOPMENT.md)を参照。CIの2ジョブは日本語フォントを導入する画像比較と、検査・通常接続テストを分けている。

## 残課題と次に必要なもの

|区分|次の作業・判定条件|
|---|---|
|公開許可|所属・漢字氏名・連絡先・公開用履歴書、共同開発、教材、未公表のデータや画像は掲載範囲と二次利用条件を先に確定する。|
|指標・資料|計算の実行条件・失敗ログ、動画の比較条件、閾値ごとの接触数、ベンチマーク原記録、配信版の画面・利用実績を出典と結び付ける。|
|研究|独立データ評価、別シードの標本、分子特性予測の学習・検証は新規の研究課題。今回の実績には含めない。|
|端末とアクセシビリティ|実機のSafariで拡大文字、横向き、ドラッグ、ダイアログを確認。VoiceOverで残基変更後の距離と読み上げ順を確認。メモリ・電力は端末条件と計測区間を記録して別途測る。|
|部分対応|009 英語は要約、018 失敗は概要、090 展示は独立ガイドと既存ビューア、109 連絡先は保留、112 遅延読み込み部分を分離、123 読み上げは自動検査まで。|
|レビュー|新規公開情報と図表の意味を確認してからマージを判断。公開後に限り、Pages上で新規URLとOG表示、サイトマップの配信を確認する。|
