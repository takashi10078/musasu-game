# むさすを倒せ！

Three.js と Vite で作る、スマホ・PC向けの小さな3Dブラウザゲームです。

## 起動方法

1. Node.js をインストールします。
2. このフォルダで `npm install` を実行します。
3. `npm run dev` を実行し、表示されたURLをブラウザで開きます。
4. 公開用ファイルを作るときは `npm run build` を実行します。生成物は `dist/` に入ります。

## GitHub Pages で公開

このリポジトリは GitHub Actions でビルドして GitHub Pages に公開できます。

1. `vite.config.js` はローカル開発では `/`、公開ビルドでは `/musasu-game/` を使います。
2. 変更を `main` ブランチへ push すると、`.github/workflows/deploy.yml` が依存関係をインストールして `dist/` を作り、Pages に配信します。Actions タブで実行状況を確認できます。
3. GitHub のリポジトリで **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定します（初回のみ）。
4. ワークフローの完了後、[ゲームを開く](https://takashi10078.github.io/musasu-game/) で公開結果を確認します。

公開画面が真っ白で `/src/main.js` の404が出る場合は、Pages がソースHTMLを配信しています。**Settings → Pages → Build and deployment → Source** が **GitHub Actions** になっていることを確認し、Actions の **Deploy to GitHub Pages** が成功した後に強制再読み込みしてください。ワークフローは `dist/index.html` の参照先を検査してから公開します。

画像、音声、GLB モデルは `public/` に置き、コード内では `import.meta.env.BASE_URL` を先頭に付けて読み込みます。これにより公開先の `/musasu-game/` が各アセットのURLに反映されます。

## フォルダ構成

```text
index.html       ページの土台
src/main.js      Three.js のシーン、キャラクター、画面切り替え
src/style.css    タイトル・選択画面とスマホ向けレイアウト
vite.config.js   GitHub Pages のサブパス配信に対応する設定
public/models/   Meshy AI の GLB モデル置き場
```

## 固定キャラクター設定

- 味方は「しゅうず」「れに」「まよ」の3人です。開始時に1人を選び、残り2人はNPCの仲間として参加します。選択画面とバトル画面の両方に名前を表示します。
- 選択画面は `public/models/` 内の各キャラクター画像を使い、タイプとHP・攻撃力を表示します。しゅうずはバランス（HP 100・攻撃 1.0）、れには攻撃（HP 80・攻撃 1.6）、まよはHP（HP 150・攻撃 0.75）です。
- 敵は「むさす」20体です。5体ずつ4ウェーブで登場します。
- この設定は `src/main.js` の `characters` と `gameSettings` を共通データとして、以後の実装でも使います。

Meshy AIで作成した歩行・攻撃モーション付きモデルを `public/models/` に配置済みです。キャラクター選択画面では攻撃モーションを再生し、バトル中は歩行・攻撃に応じてモーションを切り替えます。詳しくは[public/models/README.md](public/models/README.md)を参照してください。

## 現在の段階

- タイトル画面
- 「しゅうず」「れに」「まよ」からリーダーを選ぶ画面
- 選択後の小さな3Dバトルマップと3人の仲間（バトル画面にも名前を表示）
- 敵「むさす」20体、5体ずつ4ウェーブ
- 移動、通常攻撃、必殺技、仲間の自動攻撃、HPと撃破数表示
- 20体を倒したときのクリア画面
- バトル画面に操作キャラクター自身のHPと、各むさすのHPを表示
- ウェーブ間で操作キャラクターのHPは回復せず、残量を引き継ぐ
- 止まっている間も歩行モーションをその場で再生

## 操作方法

- PC：WASD または矢印キーで移動、Space または J で通常攻撃、K で必殺技
- スマホ：画面左のスティックで移動、右のボタンで通常攻撃・必殺技
- 仲間2人はリーダーを追いかけず、マップ内を動き回りながら近くの敵を控えめに自動攻撃します
- 攻撃モーション中はプレイヤーを移動できません
- 必殺技は近くの敵に大ダメージを与え、9秒で再使用できます
