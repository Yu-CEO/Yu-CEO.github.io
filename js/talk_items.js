/*
 * talk_items.js：ホームの「この商品、話のネタになります。」で、Amazon へ移った数を商品ごとに数える
 * 送るのは "pr-home-matsuya" のような名前だけ（analytics_path.js の planEventCount）。出典のリンクは数えない。
 * 計測が無くても、リンクはふつうに開く。
 */
document.querySelectorAll("#talk-items .tk-card").forEach(function (card) {
  card.querySelector(".tb-btn").addEventListener("click", function () {
    // 計測の部品はこのあとに読み込まれるので、押されたときに確かめる（広告ブロッカーなどで無いときは何もしない）
    if (typeof planEventCount !== "function" || typeof sendCountImage !== "function") return;
    const plan = planEventCount(SITE_CONFIG, readPageInfo(window), "pr-" + card.getAttribute("data-link-name"));
    if (plan.send) sendCountImage(document, plan.url);
  });
});
