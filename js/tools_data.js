/*
 * tools_data.js：ツール一覧のデータ
 * ツールを増やすときは、このファイルの配列（[ ] の中）に1件足すだけでよい。ほかのファイルは触らない。
 * 1件ごとに name（名前）・description（一言説明）・url（https:// で始まる）・status（"公開中"・"準備中"・"試作" のどれか）を書く。
 * "試作" は、開発を止めた試作（lab/ フォルダ）。開けるが、名前の下に「試作・開発は止めました」と出る。
 * 画像を載せるときだけ、image（assets/ の中の画像ファイル。例 "assets/tool_a.jpg"）と imageAlt（画像の短い説明）も書く。
 * 画像の説明がないときは「（ツール名）の画面」が代わりに使われる。画像がないツールは、この2つを書かない。
 * 書いた順番で画面に並ぶ。形が正しくない項目は表示されない（tools_validate.js が検査する）。
 * tools_view.js から使われる。tests/tools_data.test.js で全項目が検査を通るかを確かめる。
 */

const TOOLS_DATA = [
  {
    name: "AI役員会議おためし",
    description: "悩みを2つ選ぶと、AI役員（キャラクター）の会議から次の一歩が届きます",
    url: "https://yu-ceo.github.io/ai-board-trial/",
    status: "公開中",
    image: "assets/tool_ai_board.jpg",
    imageAlt: "AI役員会議おためしの最初の画面"
  },
  {
    name: "人に言える一言",
    description: "会って話すときに、そのまま言える一言を5つ。短い動画と出典つき。気に入った話はまとめてXに投稿できます（お試し版）",
    url: "https://yu-ceo.github.io/hitokoto/",
    status: "公開中",
    image: "assets/tool_hitokoto.jpg",
    imageAlt: "人に言える一言の最初の画面"
  },
  {
    name: "帰省で15分 親のスマホ いっしょにチェック",
    description: "帰省のとき、親といっしょにスマホを7つ確かめます。家族の合言葉カードも印刷できます（入力も保存もしません）",
    url: "https://yu-ceo.github.io/kisei-check/",
    status: "公開中",
    image: "assets/tool_kisei_check.jpg",
    imageAlt: "帰省で15分 親のスマホ いっしょにチェックの最初の画面（iPhone か Android を選ぶ）"
  },
  {
    name: "おみせ すごろく",
    description: "親子で遊べるすごろくです。お店を育てて、ミニゲームで星を集めます（作り話のゲームです）",
    url: "https://yu-ceo.github.io/ai-board-game/",
    status: "公開中",
    image: "assets/tool_ai_board_game.jpg",
    imageAlt: "おみせ すごろくの最初の画面（お店と となりの強さを選ぶ）"
  },
  {
    name: "ぬりえシアター",
    description: "写真が、色の入っていく動画になります",
    url: "https://yu-ceo.github.io/nurie/",
    status: "公開中",
    image: "assets/tool_nurie.jpg",
    imageAlt: "ぬりえシアターの最初の画面"
  },
  {
    name: "おかね収支シミュレーター",
    description: "数字を入れると、NISAの積立とマンションの毎月の収支を計算します",
    url: "https://yu-ceo.github.io/okane-simulator/",
    status: "公開中",
    image: "assets/tool_simulator.jpg",
    imageAlt: "おかね収支シミュレーターの画面（NISA積立の計算例）"
  },
  {
    name: "ショート動画のかんたん診断",
    description: "冒頭3秒や無音など6項目を目安と比べます。動画は端末の外に送りません",
    url: "https://yu-ceo.github.io/video-check/",
    status: "公開中",
    image: "assets/tool_video_check.jpg",
    imageAlt: "ショート動画のかんたん診断の最初の画面"
  },
  {
    name: "為替の動く幅（学習用）",
    description: "米ドル／円の過去の値幅を学べます。売買の時期や方向は示しません",
    url: "https://yu-ceo.github.io/fx-simulator/",
    status: "公開中",
    image: "assets/tool_fx_simulator.jpg",
    imageAlt: "為替の動く幅（学習用）の最初の画面"
  },
  {
    name: "推理ロボをだませ！（試作）",
    description: "自分のことを3つ書いて1つだけウソ。ロボが見抜けなかったら勝ちです。書いた文はどこにも送りません",
    url: "https://yu-ceo.github.io/lab/damase-robo/",
    status: "試作",
    image: "assets/tool_lab_damase_robo.jpg",
    imageAlt: "推理ロボをだませ！の最初の画面（あなた VS 推理ロボ）"
  },
  {
    name: "AIのウソ探偵（試作）",
    description: "3つの文から、わざと混ぜた1つのまちがいを見抜く練習クイズです",
    url: "https://yu-ceo.github.io/lab/uso-tantei/",
    status: "試作",
    image: "assets/tool_lab_uso_tantei.jpg",
    imageAlt: "AIのウソ探偵の最初の画面"
  },
  {
    name: "きのうの日本、なに調べた？（試作）",
    description: "ある日、ネットの百科事典で急に読まれたものを4枚のカードから当てるクイズです",
    url: "https://yu-ceo.github.io/lab/kinou-no-nihon/",
    status: "試作",
    image: "assets/tool_lab_kinou_no_nihon.jpg",
    imageAlt: "きのうの日本、なに調べた？の最初の画面"
  }
];

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { TOOLS_DATA };
}
