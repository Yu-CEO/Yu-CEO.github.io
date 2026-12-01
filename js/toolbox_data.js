/*
 * toolbox_data.js：「Yuの道具箱」に並べる道具のデータ
 * 道具を増やす・リンクを差し替えるときは、このファイルの配列（[ ] の中）だけを書き換える。ほかのファイルは触らない。
 * 1件ごとに書く項目：
 *   genre（ジャンル："money"＝お金・NISA／"ai"＝AI・開発の道具／"life"＝ふだん使い）、name（名前・40文字以内）、
 *   note（Yuの一言・80文字以内。「使っています」など体験の言葉で書く）、
 *   linkType（"affiliate"＝紹介リンク（PR）／"official"＝公式リンク／"none"＝リンクなし）、
 *   url（official のときだけ。https:// で始まる）、asp（affiliate のときだけ。site_config.js の ASP_LIST の id）、
 *   tag（affiliate のときだけ。ASPの管理画面でコピーしたタグ（HTML）の文字を、1文字も変えずに貼る）、label（official のボタンの文言・任意・20文字以内）
 * 提携が承認されたら：ASPの管理画面でタグをコピーし、tag に引用符（"）で囲んで貼る（中の " は \" と書く）。<a> と <img> だけが使える（<script> などは表示されない）。
 *   タグを貼る前（tag が ""）の紹介リンクは、表示されない（コンソールに案内が出る）。URLだけを写してタグを作り直すことはしない（規約でタグの改変が禁止のため）。
 * 形が正しくない項目は表示されない（toolbox_validate.js が検査する）。tests/toolbox_data.test.js で全項目が検査を通るかを確かめる。
 * toolbox_view.js から使われる。
 */

const TOOLBOX_DATA = [
  // お金・NISA（証券会社は紹介リンクの提携がないため、公式リンク）
  {
    genre: "money",
    name: "SBI証券",
    note: "NISAの積立のベースにしている口座です",
    linkType: "official",
    url: "https://www.sbisec.co.jp/"
  },
  {
    genre: "money",
    name: "楽天証券",
    note: "楽天のお買い物マラソンでたまったポイントの運用に使っています",
    linkType: "official",
    url: "https://www.rakuten-sec.co.jp/"
  },
  // AI・開発の道具
  {
    genre: "ai",
    name: "Gemini",
    note: "調べものや文章の下書きの相談相手として使っています",
    linkType: "official",
    url: "https://gemini.google.com/"
  },
  {
    genre: "ai",
    name: "Microsoft Copilot",
    note: "パソコンでのちょっとした調べものに使っています",
    linkType: "official",
    url: "https://copilot.microsoft.com/"
  },
  {
    genre: "ai",
    name: "VS Code",
    note: "このサイトは、AIと一緒にVS Codeで作っています",
    linkType: "official",
    url: "https://code.visualstudio.com/"
  },
  {
    genre: "ai",
    name: "ココナラ",
    note: "サイトや発信で使うイラストを発注するときに使っています",
    // A8.net の紹介リンク。元のタグを復元できないため、ASP管理画面のタグを貼り直すまで表示しない
    linkType: "affiliate",
    asp: "a8",
    tag: ""
  },
  // ふだん使い
  {
    genre: "life",
    name: "楽天市場",
    note: "楽天のお買い物マラソンでポイントをためています",
    // A8.net の紹介リンク（楽天市場用）。元のタグを復元できないため、ASP管理画面のタグを貼り直すまで表示しない
    linkType: "affiliate",
    asp: "a8",
    tag: ""
  },
  {
    genre: "life",
    name: "田中渓『億までの人 億からの人』",
    note: "愛読書です。お金との向き合い方に迷ったときに読み返しています",
    // もしもアフィリエイト（楽天ブックス）の紹介リンク。元のタグを復元できないため、ASP管理画面のタグを貼り直すまで表示しない
    linkType: "affiliate",
    asp: "moshimo",
    tag: ""
  },
  {
    genre: "life",
    name: "FIT-EASYの酸素ルーム",
    note: "ジムに行く日に使っていて、気に入っています",
    linkType: "official",
    url: "https://fiteasy.jp/"
  }
];

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { TOOLBOX_DATA };
}
