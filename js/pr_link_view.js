/*
 * pr_link_view.js：日記1件のページの「今日の学び」のあと・出口（オープンチャット）の前に、紹介枠（PR）を1つ出す
 * 主な関数：startPrLink（データを選んで枠を置き、クリックの計測とブロック確認を始める流れ）、createPrLinkBox（枠の部品を作る）、
 *           buildPrLinkDisclaimer（注意書きの文を作る）、placePrLinkBox（出口の前に置く）、watchPrLinkBlocked（広告ブロックで消えたら枠ごと取り除く）
 * ASPのタグは asp_tag_place.js でそのまま置く（rel・別タブは足さない）。広告ブロックなどでリンクが動かない（見えない）ときは、枠ごと消す。
 * 見た目は css/pr_link.css（class は d-used〜。広告ブロックに消されにくい名前）。クリックの計測は pr_link_click.js。
 * 使うもの：pr_link_validate.js・asp_tag_place.js・diary_parts.js の makeDiaryElement。diary_entry_main.js から使われる。tests/pr_link_view.test.js でテストする。
 */

// Node.js（テスト）では、ほかのファイルの関数を require で読み込んで、ブラウザと同じ名前で使えるようにする
if (typeof module !== "undefined" && module.exports) {
  globalThis.makeDiaryElement = require("./diary_parts.js").makeDiaryElement;
  globalThis.pickPrLink = require("./pr_link_validate.js").pickPrLink;
  globalThis.appendAspTag = require("./asp_tag_place.js").appendAspTag;
  globalThis.hasAspTagImage = require("./asp_tag_place.js").hasAspTagImage;
  globalThis.startPrLinkClick = require("./pr_link_click.js").startPrLinkClick;
}

// 枠の上の帯の文字。「PR」の印と、広告だと分かる1文（隠さない・小さくしない）
const PR_LINK_BADGE_TEXT = "PR";
const PR_LINK_BAND_TEXT = "広告リンクを含みます";
// kind ごとの小見出し
const PR_LINK_KICKER = { used: "この記事で使っている物", book: "この記事で読んでいる本" };
// 移動先の説明（移動先の名前の後ろにつける）
const PR_LINK_DESTINATION_SUFFIX = "のページが開きます";
// 注意書き（報酬が入ること・使っている物だけ）
const PR_LINK_DISCLAIMER_BASE = "リンクから購入があると、運営者に報酬が入ることがあります。ここに載せるのは、Yuが実際に使っている物だけです。";
// 計測用の画像があるタグのときだけ足す文（ASPの名前をはさむ）
const PR_LINK_DISCLAIMER_IMAGE_BEFORE = "この枠を表示すると、広告の表示回数を数えるため、アフィリエイトサービス（";
const PR_LINK_DISCLAIMER_IMAGE_AFTER = "）の計測用の画像を読み込み、その会社と通信します（計測のためにCookieなどが使われることがあります）。";
// 出口（オープンチャットなど）のまとまりのクラス名。この前に枠を置く（diary_exit_view.js の createExitBox）
const PR_LINK_EXIT_CLASS = "d-cta";
// 広告ブロックは、ページを開いたあと少し遅れて部品を消すことがある。置いてすぐと、このあと（ミリ秒）に見えているかを確かめる
// 0＝すぐ／1500＝1.5秒後（ブロックの動きが終わるのを待つ。長くしすぎると、いったん見えた枠が消えて見えるため）
const PR_LINK_CHECK_DELAYS_MS = [0, 1500];

/**
 * 注意書きの文を作る。計測用の画像があるタグのときだけ、画像の通信の説明を足す（事実と違う説明を出さないため）。
 * @param {string} tag 検査を通ったタグ
 * @param {string} aspName ASPの表示名
 * @returns {string} 注意書き
 * @example buildPrLinkDisclaimer('<a href="https://x/">a</a>', "A8.net") // 基本の文だけ
 */
function buildPrLinkDisclaimer(tag, aspName) {
  let text = PR_LINK_DISCLAIMER_BASE;
  if (hasAspTagImage(tag)) {
    text += PR_LINK_DISCLAIMER_IMAGE_BEFORE + aspName + PR_LINK_DISCLAIMER_IMAGE_AFTER;
  }
  return text;
}

/**
 * 枠の上の帯（「PR」の印＋「広告リンクを含みます」）を作る。
 * @returns {HTMLElement} 帯
 */
function createPrLinkBand() {
  const band = makeDiaryElement("p", "d-used-pr", "");
  const mark = makeDiaryElement("span", "d-used-mark", PR_LINK_BADGE_TEXT);
  mark.setAttribute("aria-hidden", "true");
  band.appendChild(mark);
  band.appendChild(makeDiaryElement("span", "", PR_LINK_BAND_TEXT));
  return band;
}

/**
 * 紹介枠の部品を作る。タグを置く場所（.d-used-tag）には、押されたときの計測用の名前を data-link-name に持たせる。
 * @param {object} entry 検査を通った紹介1件
 * @param {object} asp その紹介のASP（ASP_LIST の1件）
 * @returns {{ box: HTMLElement, tagArea: HTMLElement }} 枠全体と、タグを置いた場所
 * @example createPrLinkBox(entry, asp)
 */
function createPrLinkBox(entry, asp) {
  const box = makeDiaryElement("aside", "d-used", "");
  box.setAttribute("aria-label", PR_LINK_KICKER[entry.kind]);
  box.appendChild(createPrLinkBand());
  const inner = makeDiaryElement("div", "d-used-in", "");
  inner.appendChild(makeDiaryElement("p", "d-used-kicker", PR_LINK_KICKER[entry.kind]));
  inner.appendChild(makeDiaryElement("p", "d-used-name", entry.name));
  inner.appendChild(makeDiaryElement("p", "d-used-note", entry.note));
  const tagArea = makeDiaryElement("div", "d-used-tag", "");
  tagArea.setAttribute("data-link-name", entry.linkName);
  appendAspTag(tagArea, entry.tag);
  inner.appendChild(tagArea);
  inner.appendChild(makeDiaryElement("p", "d-used-dest", entry.destination + PR_LINK_DESTINATION_SUFFIX));
  inner.appendChild(makeDiaryElement("p", "d-used-disc", buildPrLinkDisclaimer(entry.tag, asp.name)));
  box.appendChild(inner);
  return { box: box, tagArea: tagArea };
}

/**
 * 枠を、出口のまとまりの前に置く。出口が見つからないときは、いちばん後ろに置く。
 * @param {HTMLElement} area 日記1件の場所
 * @param {HTMLElement} box 紹介枠
 * @returns {void}
 */
function placePrLinkBox(area, box) {
  const exitBox = Array.from(area.children).find(function (child) {
    return String(child.className).split(" ").includes(PR_LINK_EXIT_CLASS);
  });
  if (exitBox === undefined) {
    area.appendChild(box);
    return;
  }
  area.insertBefore(box, exitBox);
}

/**
 * タグのリンク（<a>）が、画面に見えているかを調べる。広告ブロックが消したり隠したり（高さ0）したら false。
 * @param {HTMLElement} tagArea タグを置いた場所
 * @returns {boolean} 見えていれば true
 */
function isPrLinkVisible(tagArea) {
  const link = tagArea.querySelector("a");
  return link !== null && link.offsetHeight > 0;
}

/**
 * 広告ブロックなどでリンクが動かないときは、枠ごと取り除く（リンクのない「広告」の枠だけが残らないように）。
 * 確認は置いてすぐと少しあと（PR_LINK_CHECK_DELAYS_MS）の2回。どんな例外も受け止め、ほかの表示を止めない。
 * @param {HTMLElement} box 紹介枠
 * @param {HTMLElement} tagArea タグを置いた場所
 * @param {function} schedule 時間をおいて動かす関数（ブラウザでは setTimeout）
 * @returns {void}
 */
function watchPrLinkBlocked(box, tagArea, schedule) {
  PR_LINK_CHECK_DELAYS_MS.forEach(function (delayMs) {
    schedule(function () {
      try {
        if (!isPrLinkVisible(tagArea)) {
          box.remove();
        }
      } catch (error) {
        // 確認に失敗しても、記事の表示は止めない
      }
    }, delayMs);
  });
}

/**
 * 日記1件のページに紹介枠を出す流れ。データを選び→枠を置き→クリックの計測とブロックの確認を始める。
 * 設定がない・正しくない記事では何も置かない（正しくない理由は開発者向けにコンソールへ出す）。例外は受け止める。
 * @param {HTMLElement} area 日記1件の場所
 * @param {string} entryDate 日記の日付
 * @param {{ data: object, aspList: object[], config: object, environment: object }} parts PR_LINK_DATA・ASP_LIST・SITE_CONFIG・window
 * @returns {HTMLElement|null} 置いた枠（置かなければ null）
 * @example startPrLink(area, "2026-12-02", { data: PR_LINK_DATA, aspList: ASP_LIST, config: SITE_CONFIG, environment: window })
 */
function startPrLink(area, entryDate, parts) {
  try {
    const picked = pickPrLink(parts.data, entryDate, parts.aspList);
    if (picked.problems.length > 0) {
      console.warn("紹介枠のデータ（js/pr_link_data.js）の " + entryDate + " が正しくないため、紹介枠を出しませんでした：" + picked.problems.join("／"));
    }
    if (picked.entry === null) {
      return null;
    }
    const built = createPrLinkBox(picked.entry, picked.asp);
    placePrLinkBox(area, built.box);
    startPrLinkClick(built.tagArea, parts.config, parts.environment);
    watchPrLinkBlocked(built.box, built.tagArea, parts.environment.setTimeout.bind(parts.environment));
    return built.box;
  } catch (error) {
    // 紹介枠は無くても記事が読めるので、失敗しても何も出さない
    return null;
  }
}

// Node.js（テスト）から require で使えるようにする（ブラウザでは何もしない）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { startPrLink, createPrLinkBox, buildPrLinkDisclaimer, placePrLinkBox, watchPrLinkBlocked, isPrLinkVisible };
}
