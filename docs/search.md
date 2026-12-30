# Site search

How the search box on iitr.ac.in pages works, what it sends where, and what maintainers still need to deploy to finish locking it down.

## How it works

1. Every header fragment loads `library/javascript/components/search.js`. Activating the search icon calls `open_search()`, which opens a native `<dialog>` and focuses the search input. Escape and Go back close the dialog, cancel any pending request and restore focus and scroll position.
2. Pressing Enter or clicking Search submits the form. On the first submission, `loadSearchScript()` loads `search_function.js?v=2` from `cmsredesign.channeli.in`. The dialog calls `searchPages(words, page, signal)` to POST an Elasticsearch query to the search endpoint. A search for “library” starts with this request body.

   ```json
   {
     "sort": [{ "_score": { "order": "desc" } }],
     "size": 10,
     "from": 0,
     "query": { "simple_query_string": { "fields": ["search_keywords"], "query": "library" } }
   }
   ```

3. `renderSearchResults` fills the dialog’s `#results-list` region with `.publicationListItem` rows or a “No search results” message. Each page button requests the same query with a different `from` offset. The dialog ignores late responses after the visitor edits the query, starts another request or closes the dialog.

There is no build step: whatever is on `staging` is what every page runs a minute after merge.

### Safety rules the code follows

- Every value from Elasticsearch, and the visitor's own query echoed in "Showing search results for …", is HTML-escaped before it goes into `innerHTML`. Titles and descriptions are therefore plain text: any HTML stored in the index shows up literally instead of rendering.
- `page_link` must parse as an `http:` or `https:` URL (relative links are resolved against the page). Anything else, such as `javascript:` or `data:`, becomes `#`.
- The query is cut to 200 characters and sent as `simple_query_string`, which ignores Lucene syntax errors and has no regex or field-targeting syntax, so visitors cannot run expensive regex queries or query other fields.
- The request is sent with `credentials: 'omit'`, so no cookies go to the search host.

`tests/security/search.test.mjs` checks all of the above (`npm test`).

### History

Until December 2026 the script concatenated `title`, `description`, `page_link` and the query straight into `innerHTML`, so a crafted index entry or search term could run script on iitr.ac.in. It also sent `credentials: 'include'`, set an `Origin` header by hand (browsers ignore that), and used `query_string`. The results markup also ended with a `<script src=".../publication-list.js">` tag; scripts inserted through `innerHTML` never execute, so it was dead. That script only adds an `<hr>` to each `.publicationListItem`, and the search rows already include their own `<hr>`, so the tag was removed with no visible change.

## Changing the endpoint

The default endpoint is `https://elastic.channeli.in/xmlpages-000001/_search`. A page can point search somewhere else by defining a string before the visitor searches:

```html
<script>window.CHAKRA_SEARCH_ENDPOINT = 'https://cmsredesign.channeli.in/search/_search';</script>
```

Only a string is accepted, so an element that happens to have `id="CHAKRA_SEARCH_ENDPOINT"` cannot redirect searches. The override is useful for local development and for trying a proxy on one page. Once a proxy is live for everyone, change `DEFAULT_SEARCH_ENDPOINT` in `search_function.js` instead, since every page loads that one file.

## Recommended: a server-side proxy

Browsers should not talk to Elasticsearch directly. Put a small nginx location in front of it that only allows POST to `_search` on this one index, drops every incoming header except the body's content type, and strips the cluster's CORS and cookie headers. Below is an example for the `cmsredesign.channeli.in` server block. It passes `nginx -t`, and against a mock upstream it rejects other methods (405), query strings (400), other paths and bodies over 4 KB, and forwards no cookies, `Origin` or `Authorization` from the visitor. **It has not been deployed. Review it before use.**

```nginx
# http {} block
map $http_origin $search_cors_origin {
    default "";
    "~^https://([a-z0-9-]+\.)*iitr\.ac\.in$" $http_origin;
}
limit_req_zone $binary_remote_addr zone=site_search:10m rate=5r/s;

# server {} block for cmsredesign.channeli.in
location = /search/_search {
    if ($request_method = OPTIONS) {
        add_header Access-Control-Allow-Origin  $search_cors_origin always;
        add_header Access-Control-Allow-Methods "POST" always;
        add_header Access-Control-Allow-Headers "Content-Type, Accept" always;
        add_header Access-Control-Max-Age       86400 always;
        add_header Vary Origin always;
        return 204;
    }
    if ($request_method != POST) { return 405; }
    if ($args != "") { return 400; }

    limit_req zone=site_search burst=20 nodelay;
    client_max_body_size 4k;

    proxy_pass_request_headers off;
    proxy_set_header Host elastic.channeli.in;
    proxy_set_header Content-Type "application/json";
    # proxy_set_header Authorization "ApiKey <read-only key for xmlpages-*>";
    proxy_ssl_server_name on;
    proxy_pass https://elastic.channeli.in/xmlpages-000001/_search;

    proxy_hide_header Access-Control-Allow-Origin;
    proxy_hide_header Access-Control-Allow-Credentials;
    proxy_hide_header Set-Cookie;
    add_header Access-Control-Allow-Origin $search_cors_origin always;
    add_header Vary Origin always;
}
```

Then set `DEFAULT_SEARCH_ENDPOINT` to `https://cmsredesign.channeli.in/search/_search`, check search works on a few pages, and lock the cluster down:

- Require authentication on the cluster and give the proxy a read-only API key scoped to `xmlpages-*` (the commented `Authorization` line).
- Turn off browser CORS on the cluster (`http.cors.enabled: false`), since only the proxy should call it.
- Make sure the cluster is reachable only from the proxy host.

The proxy still forwards the request body as is, so callers can still send any search DSL against that one index. To close that gap, replace the proxy with a tiny endpoint that takes only `q` and `page` and builds the `simple_query_string` body on the server.

## Third-party scripts

### Weather widget (Hindi footer)

`Hindi/library/html/footer.html` shows a weatherwidget.io forecast. It used to load `https://weatherwidget.io/js/widget.min.js`, which ran with full access to every Hindi page.

Why it was not pinned with Subresource Integrity:

- SRI on a cross-origin script needs `crossorigin="anonymous"`, and weatherwidget.io does not send `Access-Control-Allow-Origin` for the script. With SRI the browser would block the script and the widget would disappear.
- The URL is not versioned, so the vendor can change the file at any time, and that would break an SRI hash too. It has been unchanged since October 2019, but nothing guarantees that.

What we did instead: the vendor script was only a 2.6 KB loader. It creates an iframe pointing at `https://weatherwidget.io/w/`, posts the widget options into it, and resizes it when the iframe reports its height. `library/javascript/components/weather-widget.js` now does the same thing itself, so none of the vendor's JavaScript runs in the iitr.ac.in origin. The iframe has:

```
sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
```

The vendor iframe is cross-origin, so `allow-same-origin` only lets it keep its own origin, which the widget needs for the options handshake. It still cannot touch the parent page. Popups are allowed for its forecast7.com links. Top-level navigation is not allowed, so it cannot redirect the page. Resize messages are only accepted from `https://weatherwidget.io` and only as numbers.

A real-browser check showed the old and new footers render the same, down to the pixel (same forecast, same 98 px height). If the widget is not wanted, delete the `.weather` anchor and its `<script>` tag from the Hindi footer. Nothing else depends on them.

### Other third-party content

The footers also embed a Google Maps iframe. Iframes are isolated by the browser and are not covered here.
