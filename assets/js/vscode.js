/* ==========================================================
   VS Code style shell — explorer, outline, terminal
   ========================================================== */
(function () {
  'use strict';

  var STORAGE_KEYS = {
    panelHidden: 'vsblog.panelHidden',
    sidebarHidden: 'vsblog.sidebarHidden',
    panelHeight: 'vsblog.panelHeight',
    sidebarWidth: 'vsblog.sidebarWidth'
  };
  var PANEL_MIN_HEIGHT = 90;
  var SIDEBAR_MIN_WIDTH = 160;
  var SIDEBAR_COLLAPSE_WIDTH = 110;
  /* everything after these commands is one argument, so names may contain spaces */
  var SINGLE_TARGET_COMMANDS = ['ls', 'll', 'dir', 'cd', 'cat', 'open', 'vim', 'code', 'edit', 'rm', 'mv', 'tags'];
  var DIR_THEN_NAME_COMMANDS = ['new', 'touch'];
  var COMPLETION_KIND = {
    dir: ['ls', 'll', 'dir', 'cd', 'tree', 'new', 'touch'],
    file: ['cat', 'open', 'vim', 'code', 'edit', 'rm', 'mv'],
    tag: ['tags']
  };
  var EDITOR_MIN_HEIGHT = 120;
  var MOBILE_QUERY = '(max-width: 820px)';
  var HOST_NAME = 'research';
  var GUEST_USER = 'user';

  var COMMAND_LIST = [
    ['help', '사용 가능한 명령 목록'],
    ['ls [dir]', '디렉터리 내용 보기 (예: ls ctf)'],
    ['cd <dir>', '카테고리로 이동 (cd .. / cd ~)'],
    ['cat <file>', '글 열기 (예: cat ctf-intro.md, cat about.txt)'],
    ['open <file>', 'cat 과 같음'],
    ['tree', '전체 글 트리 출력'],
    ['find <word>', '제목 / 태그 / 파일명 검색'],
    ['tags [tag]', '태그 목록, 또는 태그별 글'],
    ['graph', '문서 연결 그래프 열기'],
    ['whoami', '블로그 주인 정보'],
    ['neofetch', '시스템 정보'],
    ['pwd', '현재 경로'],
    ['history', '입력한 명령 기록'],
    ['clear', '터미널 지우기'],
    ['exit', '터미널 닫기 (Ctrl+` 로 다시 열기)']
  ];

  /* ---------- storage (optional, may be blocked) ---------- */

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* storage unavailable: ignore */
    }
  }

  /* ---------- site data ---------- */

  function createEmptySiteData() {
    return {
      user: 'guest', bio: '', title: '', subtitle: '',
      home: '/', about: '/about/', tagsPage: '/tags/', postsPage: '/categories/', graphPage: '/graph/',
      folders: [], posts: [], page: {}
    };
  }

  function loadSiteData() {
    var fallback = createEmptySiteData();
    var dataNode = document.getElementById('site-data');
    if (!dataNode) {
      console.warn('[vsblog] #site-data not found, terminal runs with empty data');
      return fallback;
    }
    try {
      var parsed = JSON.parse(dataNode.textContent);
      var merged = Object.assign(fallback, parsed);
      merged.posts = (merged.posts || []).map(normalizePost);
      merged.folders = (merged.folders || []).map(normalizeFolder);
      merged.page = merged.page || {};
      return merged;
    } catch (error) {
      console.error('[vsblog] failed to parse #site-data', error);
      return fallback;
    }
  }

  function normalizePost(post) {
    return {
      title: post.title || '',
      url: post.url || '#',
      slug: post.slug || '',
      path: post.path || '',
      links: Array.isArray(post.links) ? post.links : [],
      secret: post.secret === true,
      date: post.date || '',
      categories: Array.isArray(post.categories) ? post.categories : [],
      tags: Array.isArray(post.tags) ? post.tags : []
    };
  }

  function normalizeFolder(folder) {
    return {
      title: folder.title || '',
      url: folder.url || '#',
      slug: getLastPathSegment(folder.url || '')
    };
  }

  function getLastPathSegment(url) {
    var parts = url.split('/').filter(Boolean);
    return parts.length ? parts[parts.length - 1] : '';
  }

  /* same rule as Jekyll's default slugify: keep letters/digits (unicode), others -> '-' */
  function slugify(text) {
    return String(text)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '');
  }

  /* ---------- layout toggles ---------- */

  function isMobile() {
    return window.matchMedia && window.matchMedia(MOBILE_QUERY).matches;
  }

  function restoreLayoutState(ideNode) {
    if (readStorage(STORAGE_KEYS.sidebarHidden) === '1') {
      ideNode.classList.add('is-sidebar-hidden');
    }
    var storedPanel = readStorage(STORAGE_KEYS.panelHidden);
    var panelHidden = storedPanel === null ? isMobile() : storedPanel === '1';
    ideNode.classList.toggle('is-panel-hidden', panelHidden);
  }

  function toggleSidebar(ideNode) {
    if (isMobile()) {
      ideNode.classList.toggle('is-sidebar-open');
      return;
    }
    var hidden = ideNode.classList.toggle('is-sidebar-hidden');
    writeStorage(STORAGE_KEYS.sidebarHidden, hidden ? '1' : '0');
  }

  function setPanelHidden(ideNode, hidden) {
    ideNode.classList.toggle('is-panel-hidden', hidden);
    if (hidden) {
      ideNode.classList.remove('is-panel-max');
    }
    writeStorage(STORAGE_KEYS.panelHidden, hidden ? '1' : '0');
  }

  function togglePanel(ideNode, inputNode) {
    var willHide = !ideNode.classList.contains('is-panel-hidden');
    setPanelHidden(ideNode, willHide);
    if (!willHide && inputNode) {
      inputNode.focus();
    }
  }

  /* ---------- panel resize ---------- */

  function clampPanelHeight(groupNode, height) {
    var maxHeight = groupNode.clientHeight - EDITOR_MIN_HEIGHT;
    return Math.round(Math.min(Math.max(height, PANEL_MIN_HEIGHT), Math.max(maxHeight, PANEL_MIN_HEIGHT)));
  }

  function applyPanelHeight(panelNode, height) {
    panelNode.style.height = height + 'px';
  }

  function restorePanelHeight(panelNode, groupNode) {
    var stored = Number(readStorage(STORAGE_KEYS.panelHeight));
    if (stored > 0) {
      applyPanelHeight(panelNode, clampPanelHeight(groupNode, stored));
    }
  }

  function resetPanelHeight(panelNode) {
    panelNode.style.height = '';
    writeStorage(STORAGE_KEYS.panelHeight, '');
  }

  function initPanelResize(ideNode) {
    var sashNode = document.getElementById('panel-sash');
    var panelNode = document.getElementById('panel');
    var groupNode = document.querySelector('.editor-group');
    if (!sashNode || !panelNode || !groupNode) {
      return;
    }
    restorePanelHeight(panelNode, groupNode);

    var startY = 0;
    var startHeight = 0;

    function onPointerMove(event) {
      var nextHeight = clampPanelHeight(groupNode, startHeight + (startY - event.clientY));
      applyPanelHeight(panelNode, nextHeight);
    }

    function onPointerUp(event) {
      sashNode.releasePointerCapture(event.pointerId);
      sashNode.removeEventListener('pointermove', onPointerMove);
      sashNode.removeEventListener('pointerup', onPointerUp);
      ideNode.classList.remove('is-resizing');
      writeStorage(STORAGE_KEYS.panelHeight, String(panelNode.offsetHeight));
    }

    sashNode.addEventListener('pointerdown', function (event) {
      if (ideNode.classList.contains('is-panel-max')) {
        ideNode.classList.remove('is-panel-max');
      }
      event.preventDefault();
      startY = event.clientY;
      startHeight = panelNode.offsetHeight;
      ideNode.classList.add('is-resizing');
      sashNode.setPointerCapture(event.pointerId);
      sashNode.addEventListener('pointermove', onPointerMove);
      sashNode.addEventListener('pointerup', onPointerUp);
    });

    sashNode.addEventListener('dblclick', function () {
      resetPanelHeight(panelNode);
    });

    window.addEventListener('resize', function () {
      if (panelNode.style.height) {
        applyPanelHeight(panelNode, clampPanelHeight(groupNode, panelNode.offsetHeight));
      }
    });
  }

  /* ---------- sidebar (explorer) resize ---------- */

  function clampSidebarWidth(width) {
    var maxWidth = Math.max(SIDEBAR_MIN_WIDTH, Math.round(window.innerWidth * 0.5));
    return Math.round(Math.min(Math.max(width, SIDEBAR_MIN_WIDTH), maxWidth));
  }

  function applySidebarWidth(ideNode, width) {
    ideNode.style.setProperty('--sidebar-w', width + 'px');
  }

  function restoreSidebarWidth(ideNode) {
    var stored = Number(readStorage(STORAGE_KEYS.sidebarWidth));
    if (stored > 0) {
      applySidebarWidth(ideNode, clampSidebarWidth(stored));
    }
  }

  function setSidebarHidden(ideNode, hidden) {
    ideNode.classList.toggle('is-sidebar-hidden', hidden);
    writeStorage(STORAGE_KEYS.sidebarHidden, hidden ? '1' : '0');
  }

  function initSidebarResize(ideNode) {
    var sashNode = document.getElementById('sidebar-sash');
    var sidebarNode = document.getElementById('sidebar');
    if (!sashNode || !sidebarNode) {
      return;
    }
    restoreSidebarWidth(ideNode);

    var startX = 0;
    var startWidth = 0;

    function onPointerMove(event) {
      var rawWidth = startWidth + (event.clientX - startX);
      if (rawWidth < SIDEBAR_COLLAPSE_WIDTH) {
        setSidebarHidden(ideNode, true);
        return;
      }
      if (ideNode.classList.contains('is-sidebar-hidden')) {
        setSidebarHidden(ideNode, false);
      }
      applySidebarWidth(ideNode, clampSidebarWidth(rawWidth));
    }

    function onPointerUp(event) {
      sashNode.releasePointerCapture(event.pointerId);
      sashNode.removeEventListener('pointermove', onPointerMove);
      sashNode.removeEventListener('pointerup', onPointerUp);
      ideNode.classList.remove('is-resizing-x');
      if (!ideNode.classList.contains('is-sidebar-hidden')) {
        writeStorage(STORAGE_KEYS.sidebarWidth, String(sidebarNode.offsetWidth));
      }
    }

    sashNode.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      startX = event.clientX;
      startWidth = ideNode.classList.contains('is-sidebar-hidden') ? 0 : sidebarNode.offsetWidth;
      ideNode.classList.add('is-resizing-x');
      sashNode.setPointerCapture(event.pointerId);
      sashNode.addEventListener('pointermove', onPointerMove);
      sashNode.addEventListener('pointerup', onPointerUp);
    });

    sashNode.addEventListener('dblclick', function () {
      ideNode.style.removeProperty('--sidebar-w');
      writeStorage(STORAGE_KEYS.sidebarWidth, '');
      setSidebarHidden(ideNode, false);
    });

    window.addEventListener('resize', function () {
      if (ideNode.style.getPropertyValue('--sidebar-w')) {
        applySidebarWidth(ideNode, clampSidebarWidth(sidebarNode.offsetWidth));
      }
    });
  }

  function togglePanelMax(ideNode) {
    if (ideNode.classList.contains('is-panel-hidden')) {
      setPanelHidden(ideNode, false);
    }
    ideNode.classList.toggle('is-panel-max');
  }

  function closeMobileSidebarOnOutsideClick(ideNode, targetNode) {
    if (!isMobile() || !ideNode.classList.contains('is-sidebar-open')) {
      return;
    }
    if (!targetNode.closest('#sidebar')) {
      ideNode.classList.remove('is-sidebar-open');
    }
  }

  function bindLayoutActions(ideNode, terminal) {
    document.addEventListener('click', function (event) {
      var trigger = event.target.closest('[data-action]');
      if (!trigger) {
        closeMobileSidebarOnOutsideClick(ideNode, event.target);
        return;
      }
      var action = trigger.getAttribute('data-action');
      if (action === 'toggle-sidebar') {
        toggleSidebar(ideNode);
      } else if (action === 'toggle-panel') {
        togglePanel(ideNode, terminal.inputNode);
      } else if (action === 'toggle-panel-max') {
        togglePanelMax(ideNode);
      } else if (action === 'focus-find') {
        setPanelHidden(ideNode, false);
        terminal.prefill('find ');
      }
    });

    document.addEventListener('keydown', function (event) {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      if (event.key === '`') {
        event.preventDefault();
        togglePanel(ideNode, terminal.inputNode);
      } else if (event.key === 'b' || event.key === 'B') {
        event.preventDefault();
        toggleSidebar(ideNode);
      }
    });
  }

  /* ---------- markdown enhancements ---------- */

  function addHeadingPrefixes(markdownNode) {
    var headings = markdownNode.querySelectorAll('h2, h3, h4');
    headings.forEach(function (heading) {
      var level = Number(heading.tagName.charAt(1));
      var prefix = document.createElement('span');
      prefix.className = 'md-prefix';
      prefix.textContent = '#'.repeat(level);
      heading.insertBefore(prefix, heading.firstChild);
    });
  }

  function buildOutline(markdownNode) {
    var outlineNode = document.getElementById('outline');
    var listNode = document.getElementById('outline-list');
    if (!outlineNode || !listNode) {
      return;
    }
    var headings = markdownNode.querySelectorAll('h2, h3');
    if (headings.length === 0) {
      return;
    }
    headings.forEach(function (heading, index) {
      if (!heading.id) {
        heading.id = 'section-' + (index + 1);
      }
      var item = document.createElement('li');
      item.className = heading.tagName === 'H3' ? 'is-h3' : 'is-h2';
      var link = document.createElement('a');
      link.href = '#' + heading.id;
      link.textContent = getHeadingText(heading);
      item.appendChild(link);
      listNode.appendChild(item);
    });
    outlineNode.hidden = false;
  }

  function getHeadingText(heading) {
    var clone = heading.cloneNode(true);
    var prefix = clone.querySelector('.md-prefix');
    if (prefix) {
      prefix.remove();
    }
    return clone.textContent.trim();
  }

  function enhanceCodeBlocks(markdownNode) {
    var blocks = markdownNode.querySelectorAll('div.highlighter-rouge, figure.highlight');
    blocks.forEach(function (block) {
      var languageClass = Array.prototype.find.call(block.classList, function (name) {
        return name.indexOf('language-') === 0;
      });
      if (languageClass && languageClass !== 'language-plaintext') {
        block.setAttribute('data-lang', languageClass.replace('language-', ''));
      }
      block.appendChild(createCopyButton(block));
    });
  }

  function createCopyButton(block) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy-btn';
    button.textContent = 'copy';
    button.addEventListener('click', function () {
      var codeNode = block.querySelector('code') || block.querySelector('pre');
      copyText(codeNode ? codeNode.textContent : '', button);
    });
    return button;
  }

  function copyText(text, button) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      flashButton(button, 'unsupported');
      return;
    }
    navigator.clipboard.writeText(text)
      .then(function () { flashButton(button, 'copied!'); })
      .catch(function (error) {
        console.error('[vsblog] copy failed', error);
        flashButton(button, 'failed');
      });
  }

  function flashButton(button, label) {
    button.textContent = label;
    window.setTimeout(function () { button.textContent = 'copy'; }, 1400);
  }

  /* ---------- wikilinks: [[name]] / [[name|label]] ---------- */

  var linkIndex = null;
  var WIKILINK_PATTERN = /\[\[([^\[\]|\n]{1,80}?)\\?(?:\|([^\[\]\n]{1,80}?))?\]\]/g;
  var WIKILINK_SKIP_TAGS = ['CODE', 'PRE', 'A', 'SCRIPT', 'STYLE', 'TEXTAREA'];

  function normalizeLinkKey(text) {
    return String(text || '')
      .normalize('NFC')
      .replace(/\.md$/i, '')
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, ' ');
  }

  function buildLinkIndex(siteData) {
    var index = {};
    siteData.posts.forEach(function (post) {
      index[normalizeLinkKey(post.slug)] = post;
    });
    siteData.posts.forEach(function (post) {
      var titleKey = normalizeLinkKey(post.title);
      if (!post.secret && titleKey && !index[titleKey]) {
        index[titleKey] = post;
      }
    });
    return index;
  }

  function resolveWikilink(target) {
    if (!linkIndex) {
      return null;
    }
    return linkIndex[normalizeLinkKey(target)] || null;
  }

  function isValidLinkTarget(target) {
    return target.length > 0 && !/^\s/.test(target) && target.trim().length > 0;
  }

  function createWikilinkNode(target, label) {
    var post = resolveWikilink(target);
    var link = document.createElement('a');
    link.className = 'wikilink' + (post ? '' : ' is-missing');
    link.textContent = label || target.trim();
    link.setAttribute('data-target', target.trim());
    if (post) {
      link.href = post.url;
      link.title = post.secret ? '비밀글' : post.title;
    } else {
      link.href = '#';
      link.title = '아직 없는 문서: ' + target.trim();
    }
    return link;
  }

  function shouldSkipTextNode(node, rootNode) {
    var parent = node.parentNode;
    while (parent && parent !== rootNode) {
      if (WIKILINK_SKIP_TAGS.indexOf(parent.nodeName) !== -1) {
        return true;
      }
      parent = parent.parentNode;
    }
    return false;
  }

  function replaceWikilinksInText(textNode) {
    var text = textNode.nodeValue;
    var fragment = document.createDocumentFragment();
    var lastIndex = 0;
    var changed = false;
    var match;
    WIKILINK_PATTERN.lastIndex = 0;
    while ((match = WIKILINK_PATTERN.exec(text)) !== null) {
      if (!isValidLinkTarget(match[1])) {
        continue;
      }
      fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      fragment.appendChild(createWikilinkNode(match[1], match[2]));
      lastIndex = match.index + match[0].length;
      changed = true;
    }
    if (!changed) {
      return;
    }
    fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
    textNode.parentNode.replaceChild(fragment, textNode);
  }

  function renderWikilinks(markdownNode) {
    var walker = document.createTreeWalker(markdownNode, NodeFilter.SHOW_TEXT);
    var targets = [];
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue.indexOf('[[') !== -1 && !shouldSkipTextNode(node, markdownNode)) {
        targets.push(node);
      }
    }
    targets.forEach(replaceWikilinksInText);
  }

  function getCurrentFolderSlug(siteData) {
    var page = siteData.page || {};
    var title = page.taxonomy || (page.isPost && page.categories && page.categories[0]) || '';
    var folder = title ? findFolder(siteData, title) : null;
    return folder ? folder.slug : null;
  }

  function showToast(message) {
    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    document.body.appendChild(toast);
    window.setTimeout(function () { toast.classList.add('is-leaving'); }, 1800);
    window.setTimeout(function () { toast.remove(); }, 2200);
  }

  function bindMissingWikilinks(siteData) {
    document.addEventListener('click', function (event) {
      var link = event.target.closest('a.wikilink.is-missing');
      if (!link) {
        return;
      }
      event.preventDefault();
      var target = link.getAttribute('data-target');
      var scm = window.vsblogScm;
      if (scm && scm.isOwner()) {
        scm.createFromWikilink(target, getCurrentFolderSlug(siteData));
      } else {
        showToast('아직 작성되지 않은 문서예요: ' + target);
      }
    });
  }

  function findBacklinks(siteData) {
    var page = siteData.page || {};
    if (!page.isPost) {
      return [];
    }
    return siteData.posts.filter(function (post) {
      if (post.url === page.url) {
        return false;
      }
      return post.links.some(function (target) {
        var resolved = resolveWikilink(target);
        return resolved && resolved.url === page.url;
      });
    });
  }

  function renderBacklinks(siteData) {
    var docNode = document.querySelector('.doc');
    var backlinks = findBacklinks(siteData);
    if (!docNode || backlinks.length === 0 || document.getElementById('backlinks')) {
      return;
    }
    var section = document.createElement('section');
    section.className = 'backlinks';
    section.id = 'backlinks';
    var heading = document.createElement('p');
    heading.className = 'backlinks__title';
    heading.textContent = 'Linked mentions · ' + backlinks.length;
    var list = document.createElement('ul');
    backlinks.forEach(function (post) {
      var item = document.createElement('li');
      var link = document.createElement('a');
      link.href = post.url;
      link.textContent = post.secret ? post.slug + '.md' : post.title;
      item.appendChild(link);
      list.appendChild(item);
    });
    section.appendChild(heading);
    section.appendChild(list);
    var pager = docNode.querySelector('.doc__pager');
    docNode.insertBefore(section, pager || null);
  }

  /* ---------- images: {: width="..."} + click to zoom ---------- */

  var ATTRIBUTE_LIST_PATTERN = /^\{:\s*([^}\n]*)\}/;
  var ZOOM_MARGIN = 24;

  function parseAttributeList(text) {
    var attributes = { classes: [] };
    var pattern = /(width|height)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"']+))|\.([\w-]+)/g;
    var match;
    while ((match = pattern.exec(text)) !== null) {
      if (match[6]) {
        attributes.classes.push(match[6]);
      } else {
        attributes[match[1]] = match[3] || match[4] || match[5] || '';
      }
    }
    return attributes;
  }

  function isSafeSize(value) {
    return /^\d{1,4}(px|%)?$/.test(String(value || ''));
  }

  /* kramdown already applies these at build time; this covers posts rendered in the browser (secret posts) */
  function applyImageAttributeLists(markdownNode) {
    markdownNode.querySelectorAll('img').forEach(function (image) {
      var next = image.nextSibling;
      if (!next || next.nodeType !== 3) {
        return;
      }
      var match = ATTRIBUTE_LIST_PATTERN.exec(next.nodeValue);
      if (!match) {
        return;
      }
      var attributes = parseAttributeList(match[1]);
      ['width', 'height'].forEach(function (name) {
        if (isSafeSize(attributes[name])) {
          image.setAttribute(name, attributes[name]);
        }
      });
      attributes.classes.forEach(function (className) { image.classList.add(className); });
      next.nodeValue = next.nodeValue.slice(match[0].length);
    });
  }

  function markZoomableImage(image) {
    function check() {
      var shownWidth = image.getBoundingClientRect().width;
      image.classList.toggle('is-zoomable', image.naturalWidth > shownWidth + ZOOM_MARGIN);
    }
    if (image.complete) {
      check();
    } else {
      image.addEventListener('load', check, { once: true });
    }
    image.addEventListener('error', function () {
      image.classList.add('is-broken');
      image.alt = (image.alt || '') + ' (이미지를 불러오지 못했어요)';
    }, { once: true });
  }

  function refreshZoomableImages() {
    document.querySelectorAll('#md img').forEach(markZoomableImage);
  }

  function openImageZoom(image) {
    var overlay = document.createElement('div');
    overlay.className = 'image-zoom';
    overlay.setAttribute('role', 'dialog');
    var zoomed = document.createElement('img');
    zoomed.src = image.currentSrc || image.src;
    zoomed.alt = image.alt;
    overlay.appendChild(zoomed);
    if (image.alt) {
      var caption = document.createElement('p');
      caption.className = 'image-zoom__caption';
      caption.textContent = image.alt;
      overlay.appendChild(caption);
    }
    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        close();
      }
    }
    overlay.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
  }

  function bindImageZoom() {
    document.addEventListener('click', function (event) {
      var image = event.target.closest('#md img.is-zoomable');
      if (!image || image.closest('a') || document.getElementById('ide').classList.contains('is-image-resizing')) {
        return;
      }
      openImageZoom(image);
    });
    window.addEventListener('resize', refreshZoomableImages);
  }

  /* ---------- bare URLs -> links (kramdown does not autolink them) ---------- */

  var BARE_URL_PATTERN = /\bhttps?:\/\/[^\s<>"'`]+/g;
  var URL_TRAILING_PUNCTUATION = /[.,;:!?'"]+$/;

  function trimUrlEnd(url) {
    var trimmed = url.replace(URL_TRAILING_PUNCTUATION, '');
    while (/[)\]}]$/.test(trimmed)) {
      var closer = trimmed.slice(-1);
      var opener = closer === ')' ? '(' : (closer === ']' ? '[' : '{');
      if (trimmed.split(opener).length >= trimmed.split(closer).length) {
        break;
      }
      trimmed = trimmed.slice(0, -1).replace(URL_TRAILING_PUNCTUATION, '');
    }
    return trimmed;
  }

  function createAutoLink(url) {
    var link = document.createElement('a');
    link.className = 'autolink';
    link.href = url;
    link.textContent = url;
    if (url.indexOf(window.location.origin) !== 0) {
      link.target = '_blank';
      link.rel = 'noopener';
    }
    return link;
  }

  function linkifyTextNode(textNode) {
    var text = textNode.nodeValue;
    var fragment = document.createDocumentFragment();
    var lastIndex = 0;
    var match;
    BARE_URL_PATTERN.lastIndex = 0;
    while ((match = BARE_URL_PATTERN.exec(text)) !== null) {
      var url = trimUrlEnd(match[0]);
      if (url.length <= 'https://'.length) {
        continue;
      }
      fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      fragment.appendChild(createAutoLink(url));
      lastIndex = match.index + url.length;
      BARE_URL_PATTERN.lastIndex = lastIndex;
    }
    if (lastIndex === 0) {
      return;
    }
    fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
    textNode.parentNode.replaceChild(fragment, textNode);
  }

  function linkifyBareUrls(markdownNode) {
    var walker = document.createTreeWalker(markdownNode, NodeFilter.SHOW_TEXT);
    var targets = [];
    var node;
    while ((node = walker.nextNode())) {
      if (/https?:\/\//.test(node.nodeValue) && !shouldSkipTextNode(node, markdownNode)) {
        targets.push(node);
      }
    }
    targets.forEach(linkifyTextNode);
  }

  /* ---------- line breaks: show single newlines like the editor ---------- */

  /* CSS (white-space: pre-line) shows the newline kramdown keeps inside <p>.
     When a <br> is already there (kramdown hard_wrap, marked breaks), drop the newline after it
     so the break is not shown twice. */
  function removeNewlineAfterBreaks(markdownNode) {
    markdownNode.querySelectorAll('p br').forEach(function (lineBreak) {
      var next = lineBreak.nextSibling;
      if (next && next.nodeType === 3 && next.nodeValue.charAt(0) === '\n') {
        next.nodeValue = next.nodeValue.slice(1);
      }
    });
  }

  function enhanceMarkdown(markdownNode) {
    removeNewlineAfterBreaks(markdownNode);
    applyImageAttributeLists(markdownNode);
    markdownNode.querySelectorAll('img').forEach(markZoomableImage);
    renderWikilinks(markdownNode);
    linkifyBareUrls(markdownNode);
    addHeadingPrefixes(markdownNode);
    buildOutline(markdownNode);
    enhanceCodeBlocks(markdownNode);
  }

  function trackLineNumber(editorNode, statusNode) {
    var numbered = editorNode.querySelectorAll('.frontmatter > .fm-line, .doc__title, .md > *');
    if (!statusNode || numbered.length === 0) {
      return;
    }
    function updateLine() {
      var top = editorNode.scrollTop + 8;
      var line = 1;
      for (var i = 0; i < numbered.length; i += 1) {
        if (numbered[i].offsetTop - editorNode.offsetTop <= top) {
          line = i + 1;
        } else {
          break;
        }
      }
      statusNode.textContent = 'Ln ' + line + ', Col 1';
    }
    editorNode.addEventListener('scroll', updateLine, { passive: true });
    updateLine();
  }

  /* ---------- terminal: output helpers ---------- */

  function createSpan(text, className) {
    var span = document.createElement('span');
    span.textContent = text;
    if (className) {
      span.className = className;
    }
    return span;
  }

  function createLink(text, href, className) {
    var link = document.createElement('a');
    link.textContent = text;
    link.href = href;
    if (className) {
      link.className = className;
    }
    return link;
  }

  /* ---------- terminal: path helpers ---------- */

  function findFolder(siteData, name) {
    var target = String(name).replace(/^~\/?/, '').replace(/^posts\/?/, '').replace(/\/+$/, '');
    if (!target) {
      return null;
    }
    var lower = target.toLowerCase();
    return siteData.folders.find(function (folder) {
      return folder.slug.toLowerCase() === lower || folder.title.toLowerCase() === lower;
    }) || null;
  }

  function findPost(siteData, name) {
    var target = String(name).split('/').pop().replace(/\.md$/i, '').toLowerCase();
    if (!target) {
      return null;
    }
    return siteData.posts.find(function (post) {
      return post.slug.toLowerCase() === target;
    }) || null;
  }

  function getPostsInFolder(siteData, folder) {
    return siteData.posts.filter(function (post) {
      return post.categories.indexOf(folder.title) !== -1;
    });
  }

  function getCurrentFolder(siteData) {
    var page = siteData.page;
    if (page.taxonomy) {
      return findFolder(siteData, page.taxonomy);
    }
    if (page.isPost && Array.isArray(page.categories) && page.categories.length) {
      return findFolder(siteData, page.categories[0]);
    }
    return null;
  }

  function isRootPath(path) {
    return ['', '~', '~/', '/', 'posts', '~/posts', '~/posts/'].indexOf(path) !== -1;
  }

  /* ---------- terminal ---------- */

  function createTerminal(siteData, ideNode) {
    var outputNode = document.getElementById('terminal-output');
    var formNode = document.getElementById('terminal-form');
    var inputNode = document.getElementById('terminal-input');
    var terminalNode = document.getElementById('terminal');
    var promptPathNode = document.getElementById('prompt-path');

    var history = [];
    var historyIndex = 0;
    var promptUser = GUEST_USER;
    var currentFolder = getCurrentFolder(siteData);
    var currentPath = currentFolder ? '~/posts/' + currentFolder.slug : '~';

    if (!outputNode || !formNode || !inputNode) {
      console.warn('[vsblog] terminal elements missing');
      return { inputNode: null, prefill: function () {}, run: function () {} };
    }

    if (promptPathNode) {
      promptPathNode.textContent = currentPath;
    }

    function printLine(parts, className) {
      var line = document.createElement('div');
      line.className = 'term-line' + (className ? ' ' + className : '');
      (Array.isArray(parts) ? parts : [parts]).forEach(function (part) {
        line.appendChild(typeof part === 'string' ? document.createTextNode(part) : part);
      });
      outputNode.appendChild(line);
      return line;
    }

    function printError(message) {
      printLine(createSpan(message, 'term-err'));
    }

    function setPromptUser(name) {
      promptUser = name || GUEST_USER;
      document.querySelectorAll('.prompt-user-name').forEach(function (node) {
        node.textContent = promptUser;
      });
    }

    function printEcho(rawCommand) {
      printLine([
        createSpan(promptUser + '@' + HOST_NAME, 'prompt__user'),
        ':',
        createSpan(currentPath, 'prompt__path'),
        createSpan('$', 'prompt__sign'),
        rawCommand
      ], 'term-line--echo');
    }

    function scrollToBottom() {
      if (terminalNode) {
        terminalNode.scrollTop = terminalNode.scrollHeight;
      }
    }

    function navigateTo(url, label) {
      printLine([createSpan('opening ', 'term-dim'), createSpan(label, 'term-ok'), createSpan(' ...', 'term-dim')]);
      window.setTimeout(function () { window.location.href = url; }, 180);
    }

    function resolveFolderPath(argument) {
      if (!argument || argument === '.') {
        return currentFolder ? { folder: currentFolder } : { root: true };
      }
      if (argument === '..') {
        return { root: true };
      }
      if (isRootPath(argument)) {
        return { root: true };
      }
      var folder = findFolder(siteData, argument);
      return folder ? { folder: folder } : null;
    }

    /* ----- commands ----- */

    function commandHelp() {
      printLine(createSpan('available commands:', 'term-dim'));
      COMMAND_LIST.forEach(function (entry) {
        printLine([createSpan(entry[0].padEnd(14, ' '), 'term-key'), createSpan(entry[1], 'term-dim')]);
      });
    }

    function listRoot() {
      siteData.folders.forEach(function (folder) {
        var count = getPostsInFolder(siteData, folder).length;
        printLine([
          createLink(folder.slug + '/', folder.url, 'term-dir'),
          createSpan('  ' + folder.title + ' (' + count + ')', 'term-dim')
        ]);
      });
      printLine(createLink('about.txt', siteData.about));
      printLine(createLink('tags.json', siteData.tagsPage));
    }

    function listFolder(folder) {
      var posts = getPostsInFolder(siteData, folder);
      if (posts.length === 0) {
        printLine(createSpan('(empty directory)', 'term-dim'));
        return;
      }
      posts.forEach(function (post) {
        printLine([
          createLink(post.slug + '.md', post.url),
          createSpan('  # ' + post.title, 'term-dim')
        ]);
      });
    }

    function commandLs(args) {
      var target = resolveFolderPath(args[0]);
      if (!target) {
        if (findPost(siteData, args[0])) {
          printLine(args[0]);
          return;
        }
        printError('ls: cannot access \'' + args[0] + '\': No such file or directory');
        return;
      }
      if (target.root) {
        listRoot();
      } else {
        listFolder(target.folder);
      }
    }

    function commandCd(args) {
      var target = resolveFolderPath(args[0] || '~');
      if (!target) {
        printError('cd: ' + args[0] + ': No such file or directory');
        return;
      }
      if (target.root) {
        navigateTo(siteData.home, '~');
      } else {
        navigateTo(target.folder.url, '~/posts/' + target.folder.slug);
      }
    }

    function commandCat(args, commandName) {
      var name = args[0];
      if (!name) {
        printError(commandName + ': missing file operand');
        return;
      }
      var lower = name.toLowerCase();
      if (lower === 'about.txt' || lower === 'about') {
        navigateTo(siteData.about, 'about.txt');
        return;
      }
      if (lower === 'tags.json' || lower === 'tags') {
        navigateTo(siteData.tagsPage, 'tags.json');
        return;
      }
      if (findFolder(siteData, name)) {
        printError(commandName + ': ' + name + ': Is a directory');
        return;
      }
      var post = findPost(siteData, name);
      if (!post) {
        printError(commandName + ': ' + name + ': No such file or directory');
        return;
      }
      navigateTo(post.url, post.slug + '.md');
    }

    function commandTree() {
      printLine(createSpan('~/posts', 'term-dir'));
      siteData.folders.forEach(function (folder, folderIndex) {
        var isLastFolder = folderIndex === siteData.folders.length - 1;
        printLine([
          createSpan(isLastFolder ? '└── ' : '├── ', 'term-dim'),
          createLink(folder.slug + '/', folder.url, 'term-dir')
        ]);
        var posts = getPostsInFolder(siteData, folder);
        posts.forEach(function (post, postIndex) {
          var isLastPost = postIndex === posts.length - 1;
          printLine([
            createSpan((isLastFolder ? '    ' : '│   ') + (isLastPost ? '└── ' : '├── '), 'term-dim'),
            createLink(post.slug + '.md', post.url)
          ]);
        });
      });
      printLine(createSpan(siteData.folders.length + ' directories, ' + siteData.posts.length + ' files', 'term-dim'));
    }

    function commandFind(args) {
      var keyword = args.join(' ').toLowerCase();
      if (!keyword) {
        printError('find: usage: find <word>');
        return;
      }
      var matches = siteData.posts.filter(function (post) {
        var haystack = [post.title, post.slug].concat(post.tags, post.categories).join(' ').toLowerCase();
        return haystack.indexOf(keyword) !== -1;
      });
      if (matches.length === 0) {
        printLine(createSpan('no match for "' + keyword + '"', 'term-dim'));
        return;
      }
      matches.forEach(function (post) {
        var folder = findFolder(siteData, post.categories[0] || '');
        var path = './' + (folder ? folder.slug + '/' : '') + post.slug + '.md';
        printLine([createLink(path, post.url), createSpan('  # ' + post.title, 'term-dim')]);
      });
    }

    function collectTagCounts() {
      var counts = {};
      siteData.posts.forEach(function (post) {
        post.tags.forEach(function (tag) {
          counts[tag] = (counts[tag] || 0) + 1;
        });
      });
      return counts;
    }

    function commandTags(args) {
      var counts = collectTagCounts();
      var tagNames = Object.keys(counts).sort();
      if (args[0]) {
        var wanted = args[0].replace(/^#/, '').toLowerCase();
        var tagged = siteData.posts.filter(function (post) {
          return post.tags.some(function (tag) { return tag.toLowerCase() === wanted; });
        });
        if (tagged.length === 0) {
          printError('tags: ' + args[0] + ': no such tag');
          return;
        }
        tagged.forEach(function (post) {
          printLine([createLink(post.slug + '.md', post.url), createSpan('  # ' + post.title, 'term-dim')]);
        });
        return;
      }
      if (tagNames.length === 0) {
        printLine(createSpan('(no tags)', 'term-dim'));
        return;
      }
      var line = printLine([]);
      tagNames.forEach(function (tag) {
        line.appendChild(createLink('#' + tag, siteData.tagsPage + '#tag-' + slugify(tag), 'term-key'));
        line.appendChild(createSpan('(' + counts[tag] + ')  ', 'term-dim'));
      });
    }

    function commandWhoami() {
      printLine(createSpan(promptUser, 'term-ok'));
      if (promptUser !== GUEST_USER && siteData.subtitle) {
        printLine(createSpan(siteData.subtitle, 'term-dim'));
      }
    }

    function commandNeofetch() {
      var info = [
        ['Posts', String(siteData.posts.length)],
        ['Dirs', String(siteData.folders.length)]
      ];
      printLine([createSpan(siteData.user, 'term-ok'), '@', createSpan(HOST_NAME, 'term-ok')]);
      printLine(createSpan('-----------------', 'term-dim'));
      info.forEach(function (entry) {
        printLine([createSpan(entry[0], 'term-key'), ': ' + entry[1]]);
      });
    }

    function commandHistory() {
      history.forEach(function (entry, index) {
        printLine([createSpan(String(index + 1).padStart(4, ' ') + '  ', 'term-dim'), entry]);
      });
    }

    function commandSudo() {
      printError(promptUser + ' is not in the sudoers file. This incident will be reported.');
    }

    var commandTable = {
      help: commandHelp,
      ls: commandLs,
      ll: commandLs,
      dir: commandLs,
      cd: commandCd,
      cat: function (args) { commandCat(args, 'cat'); },
      open: function (args) { commandCat(args, 'open'); },
      vim: function (args) { commandCat(args, 'vim'); },
      code: function (args) { commandCat(args, 'code'); },
      tree: commandTree,
      find: commandFind,
      grep: commandFind,
      tags: commandTags,
      graph: function () { navigateTo(siteData.graphPage, 'graph.view'); },
      whoami: commandWhoami,
      neofetch: commandNeofetch,
      pwd: function () { printLine(currentPath.replace('~', '/home/' + promptUser)); },
      echo: function (args) { printLine(args.join(' ')); },
      date: function () { printLine(new Date().toString()); },
      history: commandHistory,
      clear: function () { outputNode.textContent = ''; },
      exit: function () { setPanelHidden(ideNode, true); },
      sudo: commandSudo
    };

    function run(rawCommand) {
      var trimmed = rawCommand.trim();
      printEcho(rawCommand);
      if (!trimmed) {
        scrollToBottom();
        return;
      }
      history.push(trimmed);
      historyIndex = history.length;

      var words = trimmed.split(/\s+/);
      var name = words[0].toLowerCase();
      var args = normalizeArgs(name, words.slice(1));
      var handler = commandTable[name];

      if (!handler) {
        printError(name + ': command not found. try \'help\'');
        scrollToBottom();
        return;
      }
      var result;
      try {
        result = handler(args);
      } catch (error) {
        console.error('[vsblog] command failed', error);
        printError(name + ': internal error');
      }
      scrollToBottom();
      if (result && typeof result.then === 'function') {
        result
          .catch(function (error) {
            console.error('[vsblog] async command failed', error);
            printError(name + ': ' + (error && error.message ? error.message : 'internal error'));
          })
          .then(scrollToBottom);
      }
    }

    function stripQuotes(text) {
      return text.replace(/^(["'])([\s\S]*)\1$/, '$2');
    }

    function normalizeArgs(name, rawArgs) {
      if (rawArgs.length === 0) {
        return [];
      }
      if (SINGLE_TARGET_COMMANDS.indexOf(name) !== -1) {
        return [stripQuotes(rawArgs.join(' '))];
      }
      if (DIR_THEN_NAME_COMMANDS.indexOf(name) !== -1) {
        var flags = rawArgs.filter(function (arg) { return arg.indexOf('--') === 0; });
        var plain = rawArgs.filter(function (arg) { return arg.indexOf('--') !== 0; });
        var rebuilt = plain.length > 1 ? [plain[0], stripQuotes(plain.slice(1).join(' '))] : plain;
        return rebuilt.concat(flags);
      }
      return rawArgs.map(stripQuotes);
    }

    function registerCommand(name, handler, usage, description) {
      commandTable[name] = handler;
      if (usage) {
        COMMAND_LIST.push([usage, description || '']);
      }
    }

    /* ----- input handling ----- */

    var completionState = null;

    function startsWithIgnoreCase(text, prefix) {
      return text.toLowerCase().indexOf(prefix.toLowerCase()) === 0;
    }

    function uniqueList(items) {
      return items.filter(function (item, index) { return items.indexOf(item) === index; });
    }

    function getFolderCandidates() {
      return siteData.folders.map(function (folder) { return folder.slug + '/'; });
    }

    function getFileCandidates(word) {
      var slashIndex = word.lastIndexOf('/');
      if (slashIndex !== -1) {
        var folderPart = word.slice(0, slashIndex);
        var folder = findFolder(siteData, folderPart);
        if (!folder) {
          return [];
        }
        return getPostsInFolder(siteData, folder).map(function (post) {
          return folderPart + '/' + post.slug + '.md';
        });
      }
      var here = currentFolder ? getPostsInFolder(siteData, currentFolder) : [];
      var hereNames = here.map(function (post) { return post.slug + '.md'; });
      var allNames = siteData.posts.map(function (post) { return post.slug + '.md'; });
      return uniqueList(hereNames.concat(allNames, ['about.txt', 'tags.json'], getFolderCandidates()));
    }

    function getTagCandidates() {
      var tags = [];
      siteData.posts.forEach(function (post) { tags = tags.concat(post.tags); });
      return uniqueList(tags).sort();
    }

    function getCandidatesForKind(kind, word) {
      if (kind === 'dir') {
        return getFolderCandidates();
      }
      if (kind === 'tag') {
        return getTagCandidates();
      }
      return getFileCandidates(word);
    }

    function getCompletionKind(commandName) {
      var kinds = Object.keys(COMPLETION_KIND);
      for (var i = 0; i < kinds.length; i += 1) {
        if (COMPLETION_KIND[kinds[i]].indexOf(commandName) !== -1) {
          return kinds[i];
        }
      }
      return null;
    }

    /* which part of the input is being completed: { head, word, candidates } */
    function getCompletionTarget(raw) {
      var firstWord = /^(\s*)(\S*)$/.exec(raw);
      if (firstWord) {
        return { head: firstWord[1], word: firstWord[2], candidates: Object.keys(commandTable), isCommand: true };
      }
      var commandMatch = /^(\s*(\S+)\s+)([\s\S]*)$/.exec(raw);
      if (!commandMatch) {
        return null;
      }
      var head = commandMatch[1];
      var commandName = commandMatch[2].toLowerCase();
      var rest = commandMatch[3];

      if (DIR_THEN_NAME_COMMANDS.indexOf(commandName) !== -1) {
        if (/\s/.test(rest)) {
          return null;
        }
        return { head: head, word: rest, candidates: getFolderCandidates() };
      }
      var kind = getCompletionKind(commandName);
      if (!kind) {
        return null;
      }
      var word = rest.replace(/^["']/, '');
      return { head: head, word: word, candidates: getCandidatesForKind(kind, word) };
    }

    function getCommonPrefix(items) {
      var prefix = items[0];
      items.forEach(function (item) {
        while (!startsWithIgnoreCase(item, prefix)) {
          prefix = prefix.slice(0, -1);
        }
      });
      return prefix;
    }

    function applyCompletion(target, text, addSpace) {
      inputNode.value = target.head + text + (addSpace ? ' ' : '');
    }

    function cycleCompletion() {
      completionState.index = (completionState.index + 1) % completionState.candidates.length;
      applyCompletion(completionState.target, completionState.candidates[completionState.index], false);
      completionState.lastValue = inputNode.value;
    }

    function completeInput() {
      if (completionState && inputNode.value === completionState.lastValue) {
        cycleCompletion();
        return;
      }
      completionState = null;

      var target = getCompletionTarget(inputNode.value);
      if (!target) {
        return;
      }
      var candidates = target.candidates.filter(function (candidate) {
        return startsWithIgnoreCase(candidate, target.word);
      });
      if (candidates.length === 0) {
        return;
      }
      if (candidates.length === 1) {
        var only = candidates[0];
        applyCompletion(target, only, target.isCommand || false);
        return;
      }
      var prefix = getCommonPrefix(candidates);
      if (prefix.length > target.word.length) {
        applyCompletion(target, prefix, false);
        return;
      }
      printEcho(inputNode.value);
      printLine(createSpan(candidates.join('  '), 'term-dim'));
      scrollToBottom();
      completionState = { target: target, candidates: candidates, index: -1, lastValue: null };
      cycleCompletion();
    }

    function moveHistory(step) {
      if (history.length === 0) {
        return;
      }
      historyIndex = Math.min(Math.max(historyIndex + step, 0), history.length);
      inputNode.value = historyIndex === history.length ? '' : history[historyIndex];
    }

    formNode.addEventListener('submit', function (event) {
      event.preventDefault();
      var value = inputNode.value;
      inputNode.value = '';
      run(value);
    });

    inputNode.addEventListener('keydown', function (event) {
      if (event.key === 'Tab') {
        event.preventDefault();
        completeInput();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        moveHistory(-1);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        moveHistory(1);
      } else if (event.key === 'l' && event.ctrlKey) {
        event.preventDefault();
        outputNode.textContent = '';
      }
    });

    if (terminalNode) {
      terminalNode.addEventListener('click', function (event) {
        var chip = event.target.closest('[data-command]');
        if (chip) {
          run(chip.getAttribute('data-command'));
          inputNode.focus();
          return;
        }
        if (!event.target.closest('a') && !window.getSelection().toString()) {
          inputNode.focus();
        }
      });
    }

    printLine(createSpan(siteData.user + ' os 1.0 — security research archive', 'term-ok'));

    return {
      inputNode: inputNode,
      run: run,
      registerCommand: registerCommand,
      printLine: printLine,
      printError: printError,
      createSpan: createSpan,
      createLink: createLink,
      scrollToBottom: scrollToBottom,
      setPromptUser: setPromptUser,
      showPanel: function () { setPanelHidden(ideNode, false); },
      prefill: function (text) {
        inputNode.value = text;
        inputNode.focus();
      }
    };
  }

  /* other scripts (vscode-scm.js) attach through this object */
  function exposeApi(siteData, terminal) {
    window.vsblog = {
      siteData: siteData,
      terminal: terminal,
      findPost: function (name) { return findPost(siteData, name); },
      findFolder: function (name) { return findFolder(siteData, name); },
      enhanceMarkdown: enhanceMarkdown,
      resolveWikilink: resolveWikilink,
      normalizeLinkKey: normalizeLinkKey,
      showToast: showToast,
      refreshZoomableImages: refreshZoomableImages
    };
    document.dispatchEvent(new CustomEvent('vsblog:ready', { detail: window.vsblog }));
  }

  /* ---------- boot ---------- */

  function init() {
    var ideNode = document.getElementById('ide');
    if (!ideNode) {
      return;
    }
    var siteData = loadSiteData();
    linkIndex = buildLinkIndex(siteData);
    restoreLayoutState(ideNode);

    var markdownNode = document.getElementById('md');
    if (markdownNode) {
      enhanceMarkdown(markdownNode);
    }

    var editorNode = document.getElementById('editor');
    if (editorNode) {
      trackLineNumber(editorNode, document.getElementById('status-line'));
    }

    var terminal = createTerminal(siteData, ideNode);
    bindLayoutActions(ideNode, terminal);
    initPanelResize(ideNode);
    initSidebarResize(ideNode);
    renderBacklinks(siteData);
    bindMissingWikilinks(siteData);
    bindImageZoom();
    exposeApi(siteData, terminal);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
