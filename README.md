# Voxel Rally

スマートフォン向けの軽量な3Dボクセル・アーケードラリーゲームです。Track 01を走り、地形の起伏、ジャンプ、ドリフト、障害物、checkpoint、破壊ショートカットを使ってラップタイムを縮めます。

## 操作

- 画面左下の左半分を左右にスライド: ステアリング
- GAS: アクセル
- BRAKE: 減速。速度がある状態でステアリングと組み合わせるとドリフト
- 3D画面のドラッグ: カメラ回転
- キーボード: `W` / `↑`、`S` / `↓`、`A`・`D` / `←`・`→`

GASとステアリング、BRAKEとステアリングは同時に操作できます。横画面のiPhone Safariでのタッチ操作を優先しています。

## ゲームルール

1. STARTから出走し、カウントダウン後に走行開始
2. 黄色い3つのCHECKPOINTを正しい順番・方向で通過
3. 緑のGOALへ戻ると1周完了
4. ラップタイム、セクター分割、自己ベストとの差を確認

Track 01には高速ストレート、S字、ヘアピン、上り下り、ジャンプ頂点、林間区間、砂利・草の路面があります。道路は安全ですが、草地や砂利は速度とグリップが下がります。

## タイムアタック

ラップベストとcheckpoint分割はlocalStorageに保存されます。目安のメダルはBRONZE 45秒、SILVER 36秒、GOLD 30秒以内です。RESTARTで何度でも挑戦できます。

## Drift / Ghost / Destructible Shortcut

- BRAKE + STEERでリアグリップが下がり、速度を残したアーケードドリフトになります。逆方向へステアすると回収できます。
- 自己ベスト走行は約15Hzで位置・向き・速度を保存し、次の走行で半透明のGhostとして表示します。設定からON/OFFできます。
- Track 01のオレンジ色の脆い壁は、速度が足りる状態で衝突すると破壊できます。通常ルートは安全、ショートカットは速い代わりに草地・障害物のリスクがあります。

## WebGL / Canvas Preview

通常はthree.js WebGL rendererを使用します。WebGL capability checkまたはrenderer初期化が失敗した場合はCanvas 3D Previewへ自動fallbackします。Canvas版でも車両、ステアリング、アクセル、ブレーキ、ドリフト、track、checkpoint、進行率、Ghost、shortcutを確認できます。

## 開発

```bash
npm run build
npm test
npm run lint
npm run build:pages
```

`npm run test:worldgen` は旧Voxel Breakゲームのaliasではなく、Track geometryの専用テストです。

## 技術

TypeScript、React、three.js、WebGL、Canvas 2D、PWA基盤を使用しています。ゲームルールはrendererから分離し、WebGLとCanvasで同じRallyCar/RallyRace/RallyTrackを共有します。外部copyright音源は使用していません。
