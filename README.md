# Morphē

Shunsuke Asai の研究・開発ポートフォリオ。構造予測の比較、タンパク質設計、動画の物体分離、構造の品質検査を中心に、実装と検証の過程を紹介します。

公開サイト: https://shunsuke-max.github.io/

[トップページ](index.html)では、3つの作品が短い映像で動き出します。

- FoldLensで5つの構造予測を重ね、同じ角度で回せます。
- 世界モデルでは床を切り替えて、AIが予測した軌道と球の動きを見比べられます。
- Offscriptでは英語のひと言を選び、会話の続きを聴けます。日本語訳は必要なときに表示できます。

発音の映像「I wonder. → I wander.」は全作品のEnglish Expressionsから開けます。細かな比較やLとRの録音・分析、3D展示は[作品の詳細](explore.html)にあります。

## 開発

ビルド不要の静的サイトです。Node.js 22 と Python 3 を使います。

```sh
node --test tests/static.test.mjs
python3 -m http.server 4173
```

- [改善計画・設計判断](docs/PORTFOLIO-PLAN.md) · [監査130項目](docs/AUDIT-130.md) · [検証結果と残課題](docs/VERIFICATION.md)
- [Morphēの視覚設計・3案の比較と検証](docs/ART-DIRECTION.md)
- [開発・構成ガイド](docs/DEVELOPMENT.md)
- [科学的なデータと計算](docs/GEOMETRY.md)

PDB 8ZNL の実験構造を参照しています。生成・情報伝達・側鎖候補・再予測の表示は模式表現であり、AIモデルの実推論ではありません。
