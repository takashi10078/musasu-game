# 3Dモデル置き場

Meshy AIからエクスポートした `.glb` ファイルをこのフォルダに置きます。味方3人と敵「むさす」の歩行・攻撃モーション付きモデルは配置済みです。

例：

```text
public/models/しゅうず/しゅうず歩く.glb
public/models/しゅうず/しゅうずパンチ.glb
public/models/れに/れに歩く.glb
public/models/れに/れにパンチ.glb
public/models/まよ/まよ歩く.glb
public/models/まよ/まよ蹴る.glb
public/models/むさす/むさす歩く.glb
public/models/むさす/むさすパンチ.glb
```

ゲームは歩行モデルを見た目の本体として使い、攻撃モデル内のアニメーションを同じ骨格に適用します。キャラクター選択画面では攻撃モーションを繰り返し、バトル中は移動時に歩行、通常攻撃時に攻撃モーションを再生します。敵も移動時と攻撃時に同様に切り替わります。

モデルの高さは自動で約1.5ゲーム単位に調整され、足元を地面に合わせます。モデルファイルの場所は `src/main.js` 冒頭の `characters` と `gameSettings` に設定されています。
