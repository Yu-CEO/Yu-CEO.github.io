/*
 * toolbox_link.js：道具1件のリンクの種類から、「リンクを出すか・URL・rel・PRの印・ASPのタグ・ボタンの文言」を決める（画面には触れない）
 * 主な関数：planToolboxLink（道具1件 → 出し方の決まり）
 * 紹介リンク（affiliate）はPRの印＋ASPのタグ（そのまま置く。rel・target は足さない）、公式リンク（official）は rel="noopener" のボタン、
 * リンクなし（none）は何も出さない。
 * toolbox_view.js から使われる。tests/toolbox_link.test.js でテストする。
 */

// 公式リンクの rel（リンク先との関係を表す印）。noopener は開いた先のページから元のページを操作させない印。
// 紹介リンクはASPのタグをそのまま置くので、ここでは決めない（規約でタグの改変が禁止のため）
const TOOLBOX_REL_OFFICIAL = "noopener";
// 外部のサイトは新しいタブで開く（入口ページを閉じずに戻ってこられるように）
const TOOLBOX_LINK_TARGET = "_blank";
// label がないときの公式リンクのボタンの文言
const TOOLBOX_DEFAULT_LABELS = { official: "公式サイト" };
// 読み上げソフト向けに、ボタンの文言のあとにつける説明
const TOOLBOX_ARIA_SUFFIX_OFFICIAL = "（新しいタブで開きます）";

/**
 * 検査を通った道具1件から、リンクの出し方を決める。
 * @param {object} item 検査を通った道具1件（toolbox_validate.js の validItems の1つ）
 * @returns {{ showLink: boolean, url: string, target: string, rel: string, showPr: boolean,
 *             tag: string, label: string, ariaLabel: string }}
 *          showLink：公式のボタンを出すなら true／showPr：「PR」の印を出すなら true／tag：そのまま置くASPのタグ（なければ ""）
 * @example planToolboxLink({ name: "VS Code", linkType: "official", url: "https://code.visualstudio.com/" })
 *          // { showLink: true, rel: "noopener", showPr: false, tag: "", label: "公式サイト", ... }
 * @example planToolboxLink({ name: "A", linkType: "none" }) // { showLink: false, showPr: false, tag: "", ... }
 */
function planToolboxLink(item) {
  const plan = { showLink: false, url: "", target: "", rel: "", showPr: false, tag: "", label: "", ariaLabel: "" };
  if (item.linkType === "affiliate") {
    // 検査（toolbox_validate.js）を通ったタグだけがここに来る。中身は変えずに置く
    plan.showPr = true;
    plan.tag = item.tag;
    return plan;
  }
  if (item.linkType !== "official") {
    return plan;
  }
  plan.showLink = true;
  plan.url = item.url;
  plan.target = TOOLBOX_LINK_TARGET;
  plan.rel = TOOLBOX_REL_OFFICIAL;
  plan.label = chooseToolboxLabel(item);
  plan.ariaLabel = plan.label + "：" + item.name + TOOLBOX_ARIA_SUFFIX_OFFICIAL;
  return plan;
}

/**
 * ボタンの文言を決める。label があればそれ、なければリンクの種類ごとの決まった文言。
 * @param {object} item 道具1件
 * @returns {string} ボタンの文言
 * @example chooseToolboxLabel({ linkType: "official" })                  // "公式サイト"
 * @example chooseToolboxLabel({ linkType: "official", label: "公式を見る" }) // "公式を見る"（紹介リンクはタグの文字が出るので使わない）
 */
function chooseToolboxLabel(item) {
  if (typeof item.label === "string" && item.label.trim() !== "") {
    return item.label;
  }
  return TOOLBOX_DEFAULT_LABELS[item.linkType];
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { planToolboxLink, chooseToolboxLabel };
}
