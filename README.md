# ChatGPT UI Customizer v0.2.3

FxGPT1 / Firefox Android 向け独立拡張機能 / 2026年12月20日

## ダウンロード

最新版は v0.2.3 です。署名済み XPI は Firefox 用、AMO用ZIPは Mozilla Add-ons への提出用です。ソースは各版のZIPに収録し、リポジトリ直下には最新版を配置しています。

| バージョン | 署名済み | AMO提出用 | ソース | チェックサム |
| --- | --- | --- | --- | --- |
| 0.2.3 | [XPI](https://raw.githubusercontent.com/gurinyan11/ChatGPT-UI-Customizer/main/downloads/v0.2.3/0aa3b9e2b89a4e5a9ff0-0.2.3.xpi) | [AMO用ZIP](downloads/v0.2.3/ChatGPT-UI-Customizer-v0.2.3-AMO.zip) | [ソースZIP](downloads/v0.2.3/ChatGPT-UI-Customizer-v0.2.3-source.zip) | [SHA-256](downloads/v0.2.3/SHA256SUMS) |
| 0.2.2 | [XPI](https://raw.githubusercontent.com/gurinyan11/ChatGPT-UI-Customizer/main/downloads/v0.2.2/0aa3b9e2b89a4e5a9ff0-0.2.2.xpi) | [AMO用ZIP](downloads/v0.2.2/ChatGPT-UI-Customizer-v0.2.2-AMO.zip) | [ソースZIP](downloads/v0.2.2/ChatGPT-UI-Customizer-v0.2.2-source.zip) | [SHA-256](downloads/v0.2.2/SHA256SUMS) |
| 0.2.1 | 未収録 | [AMO用ZIP](downloads/v0.2.1/ChatGPT-UI-Customizer-v0.2.1-AMO.zip) | [ソースZIP](downloads/v0.2.1/ChatGPT-UI-Customizer-v0.2.1-source.zip) | [SHA-256](downloads/v0.2.1/SHA256SUMS) |
| 0.2.0 | [XPI](https://raw.githubusercontent.com/gurinyan11/ChatGPT-UI-Customizer/main/downloads/v0.2.0/0aa3b9e2b89a4e5a9ff0-0.2.0.xpi) | [AMO用ZIP](downloads/v0.2.0/ChatGPT-UI-Customizer-v0.2.0-AMO.zip) | [ソースZIP](downloads/v0.2.0/ChatGPT-UI-Customizer-v0.2.0-source.zip) | [SHA-256](downloads/v0.2.0/SHA256SUMS) |
| 0.1.0 | [XPI](https://raw.githubusercontent.com/gurinyan11/ChatGPT-UI-Customizer/main/downloads/v0.1.0/0aa3b9e2b89a4e5a9ff0-0.1.0.xpi) | [AMO用ZIP](downloads/v0.1.0/ChatGPT-UI-Customizer-v0.1.0-AMO.zip) | [ソースZIP](downloads/v0.1.0/ChatGPT-UI-Customizer-v0.1.0-source.zip) | [SHA-256](downloads/v0.1.0/SHA256SUMS) |

v0.2.1 の署名済み XPI は未収録です。

## アプリ誘導の自動選択

「ChatGPT アプリで、できることを広げよう」という見出しと「アプリを開く」「ウェブ版で続ける」の両方を持つ日本語のモーダルを検出すると、「ウェブ版で続ける」を自動で押します。初期設定はオンです。事前にタップしてルールを登録する必要はありません。

Firefox の拡張機能メニューから UI Customizer を開き、「アプリ誘導で『ウェブ版で続ける』を自動選択」で個別に切り替えられます。「標準UIに戻す」で自動選択も止まります。「タップで作ったルールを一時停止」と「＋メニューを初期設定に戻す」はこの設定を変えません。

ChatGPT 本来の閉じる処理により、背景のマスク、スクロール制限、フォーカス制限を解除する設計です。ページ全体のスタイルや他のウィンドウの操作制限は書き換えません。同じボタンが表示されたままでも連打しません。実際の文言や構造が異なる場合、またはサイトが自動クリックを受け付けない場合は、手動で「ウェブ版で続ける」を選んでください。

## 手動の非表示

タップで隠す機能から、表示文言、警告の種類、親要素、サイズ、同名項目の有無による選択拒否を削除しました。会話本文、入力欄、送信ボタン、使用量の警告も利用者が選べます。新しい選択にはアプリ誘導専用の判定も使いません。選択中の自動終了タイマーを削除しました。

## 操作

1. chatgpt.com のタブで Firefox の拡張機能メニューから ChatGPT UI Customizer を開き、「非表示項目を選択」を押します。
2. 隠したい箇所をタップします。その場で非表示になり、端末内にルールが保存されます。続けて別の箇所をタップできます。ボタンやリンク内の文字・アイコンは、通常はボタンやリンクごと選択します。
3. バナーを枠ごと隠す場合は「範囲調整」を押してから見出しをタップします。「広く」で親要素へ、「狭く」で元の要素へ移り、枠が合ったら「隠す」を押します。通常選択へは「範囲調整」をもう一度押します。
4. 操作バーは「上へ」「下へ」で移動できます。「取り消し」は今回の選択を新しい順に戻します。「終了」で通常操作に戻ります。

## 元に戻す

- ページ全体や操作に必要な箇所を隠した場合も、Firefox の拡張機能メニューは開けます。「標準UIに戻す」で＋メニューの変更とタップによる非表示を解除します。ルールは残ります。
- 「タップで作ったルールを一時停止」は＋メニューの設定を維持します。
- 「非表示ルール」で個別に再表示、名前の編集、削除ができます。
- ＋メニューの初期表示は写真・ファイルです。各項目を設定で変更できます。

## 適用範囲と制約

ルールは同じFirefoxプロファイルの chatgpt.com タブで共有します。上記の自動選択を除き、画面の表示だけを変えます。会話の削除、サイトの設定変更、通信や回答生成への介入は行いません。サイトのダイアログを隠しても画面ロックが残る場合は、再表示してサイト側の閉じる操作を使ってください。

選択した要素が画面に残っている間は文言が変わっても非表示を維持します。再描画・再読み込み時には位置、タグ、画面要素の特徴から作った SHA-256 ハッシュで再照合します。隣り合う同一項目や大きな領域は位置を優先します。構造や文言の変更、同一項目の並べ替えで、再表示されたり別の同一項目に適用されたりすることがあります。ページ内の別フレームの内部やブラウザー本体は選択できません。

タップルールには要素のタグ、位置、ハッシュ、登録時刻、状態、分類名、利用者の付けた名前等を保存します。取得した会話本文やリンク先を生の文字列で保存しません。＋メニューは従来通り項目名や識別子を端末内に保存します。外部送信はありません。

## 更新

アドオンIDは chatgpt-ui-customizer@gurinyan11 です。権限と＋メニュー設定は従来通りです。v0.2.0 以降の登録ルールも読み込みます。v0.2.1 で登録済みのアプリ誘導ルールに限り旧版の日本語表示との照合を行います。

AMO用ZIPは署名前の提出用です。既存アドオンの新バージョンとして提出し、署名済みXPIで上書き更新した後、開いていたChatGPTタブを再読み込みしてください。

## 検証

ソースZIPを展開したディレクトリで次を実行できます。テスト依存物は別の場所に入れます。

    python -m pip install playwright==1.62.0
    python -m playwright install firefox
    npm install --prefix ../tools --ignore-scripts web-ext@8.10.0
    python tests/test.py
    WEB_EXT_MODULE=../tools/node_modules/web-ext python tests/firefox.py
    zip -q ../customizer.zip manifest.json rules.js content.js content.css web-prompt.js picker.js popup.html popup.js popup.css icons/icon.svg
    ../tools/node_modules/.bin/web-ext lint -s ../customizer.zip

tests/test.py は＋メニューと設定画面の回帰試験です。tests/firefox.py は一時プロファイルのFirefoxにテスト用コピーを導入します。操作開始メッセージをテスト専用スクリプトから送信し、サイトの応答にはローカルの模擬HTMLを使います。テスト専用コードはAMO提出用ZIPに含みません。

Firefox 153 のタッチ操作エミュレーションで、連続選択、警告・フォーム・本文・ダイアログの選択、重複項目の個別指定、アプリ誘導の模擬表示、範囲変更、画面全体の非表示と取り消し、再読み込み、再描画、旧版ルール、一時停止、標準UI復帰を確認しました。TB320FC の Firefox Android、配信中の実際のバナー、署名済みXPIでの上書き更新は未検証です。

v0.2.3 では画像の日本語文言を再現し、ダイアログ、固定表示のパネル、遅れて挿入される操作ボタン、自動選択のオン・オフ、マスク解除後のタップとスクロールをテストしました。実機の当該モーダルの HTML は未取得です。
