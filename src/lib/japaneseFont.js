// The Japanese font, on its own beside the site: nothing waits for it. Until the
// slices for a text are here, that text shows as a grey bar (.is-waiting-font in
// global.css), like the rest of a page that loads.
const FAMILY = "'Noto Sans JP'";
const LONGEST_WAIT = 5000; // after that the device's own font has to do

const sheet = new Promise((resolve) => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `${import.meta.env.BASE_URL}fonts/noto-sans-jp/index.css`;
  link.onload = () => resolve(true);
  link.onerror = () => resolve(false);
  document.head.append(link);
});

let sheetReady = false;
sheet.then((ok) => { sheetReady = ok; });
const has = (text) => sheetReady && document.fonts.check(`1em ${FAMILY}`, text);

async function dress(element) {
  const text = element.textContent;
  if (!text.trim() || has(text)) { element.classList.remove('is-waiting-font'); return; }
  element.classList.add('is-waiting-font');
  const font = sheet.then((ok) => ok && document.fonts.load(`1em ${FAMILY}`, text)).catch(() => {});
  await Promise.race([font, new Promise((resolve) => setTimeout(resolve, LONGEST_WAIT))]);
  // Something else may stand here by now; that has its own turn.
  if (element.textContent === text) element.classList.remove('is-waiting-font');
}

const JAPANESE = '[lang="ja"]';
function look(node) {
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  if (!element) return;
  const around = element.closest(JAPANESE);
  if (around) dress(around); else element.querySelectorAll(JAPANESE).forEach(dress);
}

if (document.fonts?.load) {
  look(document.body);
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === 'characterData') look(change.target);
      else change.addedNodes.forEach(look);
    }
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
}
