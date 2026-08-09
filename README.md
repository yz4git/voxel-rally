# Voxel Rally

iPhone Safari向けのthree.js製ボクセル地形アーケードレースゲームです。起伏のあるコースを車で1周し、アクセル・ステアリング・ブレーキだけで、すぐ走って楽しい操作感を目指します。

## 第1段階のプロトタイプ

- 車両表示、アクセル、ステアリング、ブレーキ
- 三人称追従カメラとドラッグによるカメラ調整
- 起伏のある簡易コースと地面追従
- START、3つのCHECKPOINT、GOAL
- 1周タイム、ベストタイム、Canvas 3D fallback
- 横画面優先のタッチUI、PWA、Safari safe-area対応

## 操作

- GAS：アクセル
- STEER：左右へスライド
- BRAKE：減速・急旋回
- 3D画面のドラッグ：カメラ回転
- キーボード：W/↑、S/↓、A/Dまたは←/→

WebGL非対応時、または `?renderer=canvas3d` / `?test=2d` / `?preview3d=1` 指定時は、同じ車両・レース状態を使うCanvas 3D Previewへ切り替わります。

## 責務分離

- `src/rally/RallyTrack.ts`：起伏、道路、ゲート、ボクセル風景のコース基盤
- `src/rally/RallyCar.ts`：アーケード車両挙動、接地、姿勢、車両表示
- `src/rally/RallyRace.ts`：START、CHECKPOINT、GOAL、ラップタイム
- `src/rally/RallyInput.ts`：キーボード・タッチ・カメラ入力
- `src/rally/RallyWebGLDemo.ts`：three.js WebGL描画と三人称カメラ
- `src/rally/RallyCanvasPreview.ts`：WebGL非対応時のCanvas 3D表示

採掘、敵、HP、報酬、地下ゴールのルールはレースの第1段階から分離しました。VoxelWorldと破壊可能な地形は、車両走行が成立した後にレースのショートカット設計へ接続します。

## 開発・検証

```bash
npm install
npm run dev
npm run build
npm test
npm run lint
```

iPhone実機のFPS、発熱、タッチ遅延は、Safari横画面で別途確認します。
