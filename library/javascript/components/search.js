let searchScript;
let activeSearch;

function loadSearchScript() {
  if (!searchScript) {
    searchScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cmsredesign.channeli.in/library/javascript/components/search_function.js?v=2';
      script.onload = () => resolve();
      script.onerror = () => {
        searchScript = null;
        script.remove();
        reject(new Error('Search failed to load'));
      };
      document.body.appendChild(script);
    });
  }
  return searchScript;
}

function open_search() {
  if (activeSearch) return;

  const dialog = document.createElement('dialog');
  dialog.id = 'search-modal';
  dialog.setAttribute('aria-label', 'Site search');
  dialog.innerHTML = `
    <form role="search">
      <button type="button" aria-label="Go back">← GO BACK</button>
      <input id="search-input" aria-label="Search" placeholder="What are you looking for?" maxlength="200" autofocus>
      <button type="submit">Search</button>
    </form>
    <div role="status"></div>
    <div id="results-list" tabindex="-1" role="region" aria-label="Search results"></div>`;

  const input = dialog.querySelector('input');
  const results = dialog.querySelector('#results-list');
  const status = dialog.querySelector('[role="status"]');
  const trigger = document.activeElement;
  const overflow = document.body.style.overflow;
  const { scrollX, scrollY } = window;
  let request;

  async function search(words, page) {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    status.textContent = 'Searching…';
    try {
      await loadSearchScript();
      if (signal.aborted) return;
      const hits = await searchPages(words, page, signal);
      // A dismissed or superseded request may have already finished reading its response.
      if (signal.aborted) return;
      const paging = results.contains(document.activeElement);
      renderSearchResults(results, words, page, hits, search);
      results.scrollTop = 0;
      status.textContent = hits.total.value ? `Page ${page} of search results` : '';
      if (paging) results.focus();
    } catch {
      if (signal.aborted) return;
      status.textContent = 'Search is unavailable. Please try again.';
    }
  }

  input.addEventListener('input', () => {
    request?.abort();
    results.replaceChildren();
    status.textContent = '';
  });
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    results.replaceChildren();
    search(input.value, 1);
  });
  dialog.querySelector('button').addEventListener('click', close_search);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close_search();
  });
  activeSearch = () => {
    request?.abort();
    dialog.close();
    dialog.remove();
    document.body.style.overflow = overflow;
    trigger.focus({ preventScroll: true });
    window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
  };
  document.body.appendChild(dialog);
  document.body.style.overflow = 'hidden';
  dialog.showModal();
}

function close_search() {
  activeSearch?.();
  activeSearch = null;
}

// Published headers use an image with an inline open_search() handler.
document.querySelectorAll('.page-search img').forEach(trigger => {
  trigger.tabIndex = 0;
  trigger.setAttribute('role', 'button');
  trigger.setAttribute('aria-label', trigger.alt || 'Search');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.addEventListener('click', () => trigger.focus({ preventScroll: true }), true);
  trigger.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      trigger.click();
    }
  });
});
