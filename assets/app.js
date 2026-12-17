/* Tiny shared toast helper. Expects an element with id="toast" in the page. */
function showToast(message, isError) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.toggle("is-error", !!isError);
  el.classList.add("is-visible");
  clearTimeout(el._hideTimer);
  el._hideTimer = setTimeout(() => el.classList.remove("is-visible"), 3200);
}

/* Run async `worker(item, index)` over `items` with at most `limit` calls
   in flight at once. Used to cap how many PDF pages/photos get rasterized
   simultaneously — rendering everything at once is what actually freezes
   the tab on a large file, not the rendering itself. */
async function runWithConcurrency(items, worker, limit = 4) {
  let cursor = 0;
  async function lane() {
    while (cursor < items.length) {
      const i = cursor++;
      await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
}

/* Swap `el` with its previous/next DOM sibling — used by the keyboard- and
   touch-friendly "move earlier / move later" buttons so reordering doesn't
   depend on HTML5 drag (which most mobile browsers don't support). */
function moveSibling(el, direction) {
  if (direction < 0 && el.previousElementSibling) {
    el.parentElement.insertBefore(el, el.previousElementSibling);
  } else if (direction > 0 && el.nextElementSibling) {
    el.parentElement.insertBefore(el.nextElementSibling, el);
  }
}
