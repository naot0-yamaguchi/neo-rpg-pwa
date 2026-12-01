# ネオクエスト ― 深淵の塔 ―

iPhone向けのドット絵ローグライトRPG（PWA）。ビルド不要の静的ファイルのみで動きます。
フォントは Google Fonts の DotGothic16 / Press Start 2P（初回読み込み後はオフラインでもキャッシュから表示）。

## 遊び方の概要
- 全15階の塔を登る。5F / 10F / 15F にボス
- 各階で進む部屋を選ぶ（戦闘・強敵・イベント・宝箱・商人・焚き火）
- ターン制バトル。敵の「次の行動」が見えるので、大技の前に防御する
- レベルアップごとに新スキル or 能力強化を選択、レリックで構築を作る
- 倒れても「魂」で永続強化（祝福）。クリアすると高難度「深度」が解放

## ファイル構成
| パス | 内容 |
|---|---|
| `index.html` | エントリ（iOS用メタタグ含む） |
| `js/data.js` | 職業・スキル・敵・レリック等のデータ |
| `js/engine.js` | ゲームロジック（DOM非依存） |
| `js/game.js` | 画面描画・演出・入力 |
| `js/pixel.js` | ドット絵スプライト・背景・ウィンドウ枠（文字列データからcanvasで生成） |
| `js/sfx.js` | 効果音（WebAudioで合成） |
| `js/bgm.js` | BGM（チップチューン・シーケンサ） |
| `sw.js` | オフライン用 Service Worker |

## iPhoneで遊ぶには
PWA（オフライン動作）には **HTTPS配信** が必要です。例：
- **GitHub Pages**：リポジトリにpushし Settings → Pages で公開
- **Netlify Drop**（app.netlify.com/drop）：このフォルダをドラッグ＆ドロップ
- **Cloudflare Pages**：フォルダを直接アップロード

公開URLを iPhone の Safari で開き、共有ボタン →「ホーム画面に追加」。

### 同じWi-FiでとりあえずPC上で試す場合
```
python -m http.server 8000
```
iPhoneのSafariで `http://<PCのIPアドレス>:8000` を開く（HTTPのためオフライン機能は無効）。

## 更新時の注意
ファイルを変更したら `sw.js` の `CACHE` 名（例: `neoquest-v2` → `v3`）を上げると、端末側のキャッシュが更新されます。
