# MAITYO Local | オープンソースのオフラインデスクトップアシスタント

> 段落を一度確認するだけで、メモ、スライド、進捗表、PDF、MarkdownをひとつのZIPに保存。セットアップ後はネット接続もアカウントもAPIキーも不要です。

[MAITYO Local](../README.md) · 無料・オープンソース · [v0.2.0-preview.1](https://github.com/ilmalabs/maityo-local/releases/tag/v0.2.0-preview.1)

アプリの表示とコマンドは英語です。任意で追加できるWhisperの文字起こしは複数の言語に対応します。

## お使いの環境を選択

- [macOS 14+ · Apple silicon · DMG](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-mac-arm64.dmg): 署名・Apple公証済み。DMGを開いてアプリを「アプリケーション」にドラッグします。
- [Windows 11 · x64 · EXE](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-setup-x64.exe): 署名済みのテスト版です。Windows実機での動作は未確認です。SmartScreenは無効にしないでください。
- [ダウンロードを検証](RELEASE.md) · [SHA-256](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/SHA256SUMS.txt)
- [ソースコード](https://github.com/ilmalabs/maityo-local) · [ZIP](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-source.zip) · [MIT](../LICENSE)

## MAITYO Local · ひとつの原稿。 5つのファイル。

[デモを見る](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-24s.mp4) · [9:16 MP4](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-24s-vertical.mp4)

- 0:00 ひとつの原稿。 5つのファイル。
- 0:03 Practice で Show numbers を押し、2段落目を選びます。
- 0:08 Shorten it を選択。6月8日、24ドル、ポケット地図が残っていることを確認します。
- 0:12 Apply once を選び、Make a file → All → Save ZIP の順に進みます。
- 0:16 Field Notes.zip を開きます。5つのファイルはすべて承認した文章を使っています。
- 0:20 セットアップ後は基本の編集と書き出しをオフラインで行えます。

DOCX: メモ · PPTX: スライド · XLSX: 進捗表 · PDF: 印刷用 · MD: プレーンテキスト

音楽・抜粋編集: [Sascha Ende · Happy Beats / Business Moves Vol. 12](https://ende.app/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) · [Kenney](https://kenney.nl/) (CC0)

## OpenAI Skydive の代わりになる？

- [MAITYO Local](EXAMPLE.md): 修正を自分で確認し、オフラインで5つのファイルを作りたい。ソースコードも確認したい。
- [OpenAI Skydive](https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac): MacでChatGPTからリアルタイムに案内を受けたい。許可するとボタンを示したり操作したりできます。
- [Claude Cowork](https://support.claude.com/en/articles/14128542-let-claude-use-your-computer-in-cowork): 選択したアプリで画面のスクリーンショットを使い、複数の手順をClaudeに任せたい。
- [Google Gemini](https://support.google.com/gemini/answer/18956635?hl=en): Macのアプリ操作や、Geminiのチャットでのファイル作成を手伝ってほしい。

[Gemini · DOCX, PDF](https://support.google.com/gemini/answer/13275745?hl=en) · リンク先の製品ガイドに基づく用途の比較です。性能試験ではありません。OpenAI、Anthropic、Googleとは独立したプロジェクトです。

## プライバシー

### インターネットなしで何ができますか？

練習、基本の編集、書き出しは端末内で実行します。ローカルAIで下書きを作る場合は、先に任意のモデルをダウンロードしてください。端末に合うサイズを提案します。

### アプリには何が見えますか？

文字入力での練習にマイクや画面へのアクセスは不要です。対応するウィンドウを1つだけ連携でき、画面の読み取りには別途許可が必要です。拡張機能には許可した場合のみ画像や音声が渡ります。保存したワークフローには平文の情報が含まれる場合があります。

### MAITYOのアカウントは必要ですか？

不要です。Open in MAITYO は、確認後に下書きをコピーし、ウェブサイトを開きます。ログインしてご自身で貼り付けてください。ファイルは自動同期されません。OSの設定でクリップボードが同期される場合があります。

[ウェブでログイン](https://maityo.com/?auth=login) · [Ilma Labs](https://ilmalabs.com/)
