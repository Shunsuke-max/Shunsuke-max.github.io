# Morphē — Continuity of Form

**One grammar. Many forms.**　造形研究・提案段階　｜　2026-12-15　｜　比較元 [423c312](https://github.com/Shunsuke-max/Shunsuke-max.github.io/commit/423c3128bd748c64107934f6b04b553310f61688)

![左から共点、余白、解像。帯が集まる場所、二面の間、点と膜の境界に注目](review/final.jpg)

**推奨は A「共点」**。左上で束ね、右下に大きな空白を残す。ヘッダーにすでにある「6本の線が同じ場所を通る」という約束を、立体の帯に引き継いだ。小さくしても輪郭と穴が残り、拡大すると帯の中にさらに細い糸が見える。最初に覚えてほしいのは、この二段階の読み方だ。

すべて数式で作った抽象図。分子、測定値、構造予測、学習結果を描いていない。成果物はこのフォルダで完結する。正式採用、公開、ロゴや既存展示の差し替えは保留。

## 比較する

1. [原型と24の異なる造形](review/contact.jpg) で輪郭を見比べる。下線を引いた6案だけを次に進めた。
2. [4素材](review/material.jpg) と [光・色・構図](review/light.jpg) で、形と見え方のどちらが選択を左右したかを追う。
3. [4視点](review/angles.jpg)、[3構図と明暗](review/formats.jpg)、[縮小テスト](review/scale.jpg)、[画面への配置](review/context.jpg) で用途を決める。
4. [調査、全案の数理と批評、選定基準](RESEARCH.md) と [最終パラメータ、検証、次の計画](SPEC.md) を照合する。

| 案 | 動きの観察点 | 6秒の試作を開く |
| --- | --- | --- |
| A　共点 / Confluence | 6枚の中心線が通る点を保ち、向かい側だけ大きく開閉する | [Aを再生](review/A.webp) |
| B　余白 / Interval | 向かい合う二つの縁の間隔が局所的に広がる。隙間に見える色は背景色 | [Bを再生](review/B.webp) |
| C　解像 / Resolution | 点と線の位置関係を保ち、表面を覆う膜の範囲を移す | [Cを再生](review/C.webp) |

上のリンクはアニメーションWebP。動きを避けたい場合は静止画だけで比較できる。全編を横に並べた動画は再生成時の `build/masters/ABC.mp4`。左から A、B、C の順。

## 原型からの変化

![原型のトーラス結び目の下に4案ずつ、6つの問いを並べたコンタクトシート](review/contact.jpg)

![候補3案を正方形、横長、縦長で比較。左が明色、右が暗色](review/formats.jpg)

## 再生成

Python 3.10、Node 22、C++17、FFmpeg 6（libx264）を使用。実行場所はリポジトリの `experiments/continuity`。本体の npm やビルド設定は使わない。フォントはシステムの Helvetica Neue、ヒラギノ角ゴを優先する。Linux では Arial 互換書体と Noto Sans CJK JP などを用意する。字形とアンチエイリアスは環境に依存する。

```sh
python3.10 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm ci --ignore-scripts
sh run.sh probe
sh run.sh all
```

- `probe` は原型、18の構図見本、各案6時点の静止画を `build/` に作る。動画用のエンコーダーは不要。
- `all` は全工程を順番に実行し、比較用の `review/` を再生成する。高解像度の原版と動画は `build/masters/`、原寸の画面模型は `build/mock/`、32・64・128px の PNG は `build/small/`。中間データは Git 対象外。書き出しには約 1 GB の作業領域を見込む。
- `sh run.sh test` は生成済みの出力を含む8件の検査。必要に応じて `FFMPEG`、`PYTHON`、`CXX` に実行ファイルを指定する。
- `control.mjs` が既存の `weave` を読み、`boards.mjs` が既存のヘッダー記号を読む。いずれも読み取り専用。新しい造形は `forms.py`、`render.py`、`silk.cpp` で生成する。`compare.py` と `trials.py` は選定前の比較、`editions.py` は選定後の版、`motion.py` は圧縮と復号検査を担当する。

レビューでは、①6本という決まりをブランドの核にするか、②B、Cに固有の用途を与えるか、③小サイズは従来の記号を維持するか、を分けて判断する。
