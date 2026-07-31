/**
 * Script-embed entry.
 *
 * The standalone build owns its document. This one does not: it is dropped into
 * a publisher's article with a single <script> tag and has to build the story
 * inside their page without disturbing anything already there. Three things
 * follow from that, and they are the whole reason this file exists separately
 * from main.js:
 *
 *   - nothing may touch `html` or `body` (see document.css, which is not
 *     imported here, and the selector rewriting in vite.embed.config.js);
 *   - asset URLs cannot be relative, because "relative" now means the
 *     publisher's domain;
 *   - the page is not ours to reload, so a breakpoint change rebuilds only the
 *     story.
 */
import { mount, unmount } from 'svelte';
import './app.css';
import './embed.css';
import App from './App.svelte';
import { setAssetBase } from './lib/svg.js';

const CONTAINER_ID = 'rising-heat';

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Roboto+Serif:ital,opsz,wght@0,8..144,100..900;1,8..144,100..900&family=Lora:ital,wght@0,400..700;1,400..700&display=swap';

/* Captured immediately: `document.currentScript` is only valid while the script
   is executing, and is null by the time any callback below runs. */
const script = document.currentScript;

/* A second copy of the tag would mount a second story. Cheap to guard, and the
   failure it prevents is bewildering to debug on someone else's CMS. */
if (window.__risingHeatEmbed) {
  console.warn('[rising-heat] embed script included more than once; ignoring the extra copy.');
} else {
  window.__risingHeatEmbed = true;
  start();
}

function start() {
  /* The story's graphics sit next to this script, wherever it is served from.
     Deriving the base from the script's own URL rather than baking it in is
     what lets one bundle work from any repo, sub-path or CDN — including two
     different GitHub Pages accounts, which is exactly the case here. */
  const src = script?.src || '';
  setAssetBase(src ? src.slice(0, src.lastIndexOf('/') + 1) : './');

  loadFonts();

  const host = findOrCreateHost();
  const fullBleed = host.dataset.fullBleed !== 'false';
  host.dataset.fullBleed = String(fullBleed);

  unblockSticky(host);

  let app = render();

  autoHideMasthead(host);

  if (fullBleed) {
    fit(host);
    /* Re-measured on resize because the publisher's column width is not fixed:
       a sidebar can collapse, and rotating a phone changes everything. */
    let queued = false;
    window.addEventListener(
      'resize',
      () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          fit(host);
        });
      },
      { passive: true }
    );
  }

  function render() {
    return mount(App, {
      target: host,
      props: { embedded: true, onremount: rebuild }
    });
  }

  /**
   * Crossing the phone breakpoint swaps the artwork, and the scenes measure
   * their SVGs once at mount — so the story has to be built again. Standalone
   * that is a page reload; here it is this, plus the work of putting the reader
   * back where they were.
   */
  function rebuild() {
    const before = host.getBoundingClientRect();
    const top = before.top + window.scrollY;
    const progress = before.height > 0 ? (window.scrollY - top) / before.height : 0;

    unmount(app);
    app = render();
    if (fullBleed) fit(host);

    if (progress <= 0) return;
    restoreScroll(host, progress);
  }
}

/**
 * Pulls the container out of the publisher's content column to full page width.
 *
 * Measured rather than expressed as `100vw`: that unit includes the scrollbar,
 * so it would overflow the page by ~15px and give the whole site a horizontal
 * scrollbar. `clientWidth` is the width actually available.
 */
function fit(host) {
  host.style.marginLeft = '0px';
  host.style.marginRight = '0px';
  host.style.width = 'auto';

  const left = host.getBoundingClientRect().left;
  const pageWidth = document.documentElement.clientWidth;

  host.style.marginLeft = `${-left}px`;
  host.style.width = `${pageWidth}px`;
}

/**
 * Scrolls back to the same point in the story after a rebuild.
 *
 * Waits for the height to settle first: the scenes size their steps from their
 * own panels once the webfonts land, so the story keeps growing for a while
 * after mount and an early scroll would land somewhere unrelated. Polled on a
 * timer rather than rAF because a backgrounded tab gets no frames.
 */
function restoreScroll(host, progress) {
  const started = performance.now();
  let previous = 0;
  let stable = 0;

  const check = () => {
    const height = host.offsetHeight;
    stable = height === previous ? stable + 1 : 0;
    previous = height;

    if (stable >= 3 || performance.now() - started > 4000) {
      const top = host.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top + progress * height);
    } else {
      setTimeout(check, 100);
    }
  };

  setTimeout(check, 150);
}

/**
 * Clears the one thing in a host template that silently kills the story.
 *
 * `position: sticky` is resolved against the nearest ancestor whose overflow is
 * not `visible`. A theme wrapper with `overflow: hidden` — usually put there to
 * stop some unrelated element scrolling the page sideways — therefore becomes
 * the scrollport for every pinned scene, and since that element does not scroll,
 * nothing ever pins: the scenes slide past at normal speed. There is no error,
 * nothing is misplaced, and the story simply stops working.
 *
 * `clip` is the fix rather than `visible`: it clips exactly as `hidden` does, so
 * whatever the theme was containing stays contained, but it does not create a
 * scrollport, so sticky resolves past it to the page. The theme keeps its
 * intent and the story gets its pinning.
 *
 * Deliberately narrow. `auto` and `scroll` are real scroll containers that
 * something may depend on, so those are reported rather than changed — and
 * `transform` is left alone entirely, since it constrains fixed positioning but
 * not sticky, and neutralising it could undo a theme's own animation.
 *
 *   data-fix-ancestors="false"   change nothing, just report
 */
function unblockSticky(host) {
  const report = [];

  for (let element = host.parentElement; element; element = element.parentElement) {
    const style = getComputedStyle(element);
    const axes = [
      ['overflowX', 'overflow-x'],
      ['overflowY', 'overflow-y']
    ];

    for (const [property, cssProperty] of axes) {
      const value = style[property];
      if (value === 'visible' || value === 'clip') continue;

      const describe = `${element.tagName.toLowerCase()}${
        element.id ? `#${element.id}` : ''
      }${element.className && typeof element.className === 'string' ? `.${element.className.trim().split(/\s+/).join('.')}` : ''}`;

      if (value === 'hidden' && host.dataset.fixAncestors !== 'false') {
        element.style.setProperty(cssProperty, 'clip');
        report.push(`fixed  ${describe} { ${cssProperty}: hidden -> clip }`);
      } else {
        report.push(`WARNING  ${describe} { ${cssProperty}: ${value} } breaks pinning; not changed`);
      }
    }

    if (element === document.body) break;
  }

  if (report.length) {
    console.info('[rising-heat] ancestors affecting sticky positioning:\n' + report.join('\n'));
  }
}

/**
 * Slides the site's masthead out of the way once the reader starts.
 *
 * A pinned masthead does not leave on its own: `position: fixed` and `sticky`
 * mean "stay", whatever the page does underneath. So the page scrolling — which
 * is what moving off the iframe bought us — is necessary but not sufficient;
 * something still has to move it, and in this document that can be us.
 *
 * Only a bar that is actually pinned to the top is touched. A masthead that
 * already scrolls away needs no help, and moving it would be wrong.
 *
 *   data-masthead="<selector>"  target a specific element
 *   data-masthead="none"        leave the page's header alone
 */
function autoHideMasthead(host) {
  const setting = host.dataset.masthead;
  if (setting === 'none') return;

  const masthead = setting ? document.querySelector(setting) : findMasthead(host);
  if (!masthead) return;

  // Inline rather than a class: a stylesheet rule for this would have to target
  // the publisher's element, and every selector this bundle ships is rewritten
  // to sit under the story's own container.
  masthead.style.transition = 'transform 0.3s ease';
  masthead.style.willChange = 'transform';

  let hidden = null;

  const update = () => {
    const shouldHide = window.scrollY > 40;
    if (shouldHide === hidden) return;
    hidden = shouldHide;
    masthead.style.transform = shouldHide ? 'translateY(-100%)' : '';
  };

  window.addEventListener('scroll', update, { passive: true });
  update();
}

/**
 * The masthead is whichever header-ish element is pinned to the top of the
 * window. The story's own pinned scenes match that description too, hence the
 * containment check, and a full-height pinned element is a scene rather than a
 * bar, hence the height limit.
 */
function findMasthead(host) {
  const candidates = document.querySelectorAll(
    'header, #masthead, .site-header, [class*="masthead"], [class*="site-header"], [role="banner"]'
  );

  for (const element of candidates) {
    if (host.contains(element)) continue;

    const position = getComputedStyle(element).position;
    if (position !== 'fixed' && position !== 'sticky') continue;

    const box = element.getBoundingClientRect();
    if (box.top > 10 || box.height > window.innerHeight * 0.4) continue;

    return element;
  }

  return null;
}

/** The publisher's page will not have Roboto Serif or Lora. Ours to bring. */
function loadFonts() {
  if (document.querySelector('link[data-rising-heat-fonts]')) return;

  for (const [href, crossorigin] of [
    ['https://fonts.googleapis.com', false],
    ['https://fonts.gstatic.com', true]
  ]) {
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = href;
    if (crossorigin) link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  }

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = FONT_HREF;
  stylesheet.dataset.risingHeatFonts = '';
  document.head.appendChild(stylesheet);
}

/**
 * Uses a container the publisher placed themselves if there is one, so they can
 * decide where in the article the story sits. Otherwise it goes exactly where
 * the script tag is, which is what makes this a paste-and-forget embed.
 */
function findOrCreateHost() {
  const existing = document.getElementById(CONTAINER_ID);
  if (existing) return existing;

  const host = document.createElement('div');
  host.id = CONTAINER_ID;

  if (script?.parentNode) script.parentNode.insertBefore(host, script);
  else document.body.appendChild(host);

  return host;
}
