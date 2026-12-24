var DEFAULT_SEARCH_ENDPOINT = 'https://elastic.channeli.in/xmlpages-000001/_search';
var SEARCH_QUERY_MAX_LENGTH = 200;
var HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

// Result links come from the index, so anything but http(s) is dropped to stop javascript: URLs.
function safeLink(value) {
  try {
    var link = new URL(String(value == null ? '' : value).trim(), document.baseURI);
    if (link.protocol === 'http:' || link.protocol === 'https:') return link.href;
  } catch (e) {
    return '#';
  }
  return '#';
}

// typeof check so an element with that id (DOM clobbering) cannot redirect searches.
function searchEndpoint() {
  var override = window.CHAKRA_SEARCH_ENDPOINT;
  return typeof override === 'string' && override ? override : DEFAULT_SEARCH_ENDPOINT;
}

var SEARCH_PAGE_SIZE = 10;

async function searchPages(words, page, signal) {
  const response = await fetch(searchEndpoint(), {
    signal,
    mode: 'cors',
    credentials: 'omit',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sort: [{ _score: { order: 'desc' } }],
      size: SEARCH_PAGE_SIZE,
      from: (page - 1) * SEARCH_PAGE_SIZE,
      query: {
        simple_query_string: {
          fields: ['search_keywords'],
          query: String(words).slice(0, SEARCH_QUERY_MAX_LENGTH),
        },
      },
    }),
  });
  if (!response.ok) throw new Error('Search request failed');
  return (await response.json()).hits;
}

function renderSearchResults(results, words, page, hits, search) {
  if (!hits.total.value) {
    results.innerHTML = '<div role="status" class="ui description center">No search results</div>';
    return;
  }

  const items = hits.hits.map(({ _source: item }) => `
    <div class="publicationListItem">
      <div class="title-bar">
        <div class="ui intro-text">${escapeHtml(item.title)}</div>
        <a href="${escapeHtml(safeLink(item.page_link))}" class="ui button" target='_blank'>View</a>
      </div>
      <div class="ui intro-text">${escapeHtml(item.description)}</div>
      <hr>
    </div>`).join('');

  results.innerHTML = `
    <div class="ui section-heading">
      Showing search results for <span>${escapeHtml(words.slice(0, SEARCH_QUERY_MAX_LENGTH))}</span>
    </div>
    <div class="ui publication-list" id="paginated-list">${items}</div>
    <nav class="pagination-container" aria-label="Search results">
      <button class="pagination-button" id="prev-button" aria-label="Previous page">&lt;</button>
      <div id="pagination-numbers"></div>
      <button class="pagination-button" id="next-button" aria-label="Next page">&gt;</button>
    </nav>`;

  const last = Math.ceil(hits.total.value / SEARCH_PAGE_SIZE);
  const prev = results.querySelector('#prev-button');
  const next = results.querySelector('#next-button');
  prev.disabled = page === 1;
  next.disabled = page === last;
  prev.onclick = () => search(words, page - 1);
  next.onclick = () => search(words, page + 1);

  const numbers = results.querySelector('#pagination-numbers');
  const start = Math.max(1, Math.min(page - 4, last - 9));
  for (let i = start; i <= Math.min(last, start + 9); i++) {
    const button = document.createElement('button');
    button.className = 'pagination-number';
    button.textContent = i;
    button.setAttribute('aria-label', 'Page ' + i);
    if (i === page) {
      button.classList.add('paginated-active');
      button.setAttribute('aria-current', 'page');
    }
    button.onclick = () => search(words, i);
    numbers.appendChild(button);
  }
}
