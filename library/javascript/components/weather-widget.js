// Builds the weatherwidget.io iframe here so none of the vendor's JavaScript runs in the page's origin.
(function () {
  var ORIGIN = 'https://weatherwidget.io';
  var MAX_WIDGETS = 10;
  var OPTION_NAMES = [
    'label_1', 'label_2', 'font', 'icons', 'mode', 'days', 'theme', 'basecolor', 'accent',
    'textcolor', 'textAccent', 'highcolor', 'lowcolor', 'suncolor', 'mooncolor', 'cloudcolor',
    'cloudfill', 'raincolor', 'snowcolor', 'windcolor', 'fogcolor', 'thundercolor', 'hailcolor',
    'dayscolor', 'tempcolor', 'desccolor', 'label1color', 'label2color', 'shadow', 'scale',
  ];
  var frames = {};

  if (window.__chakraWeatherWidget) return;
  window.__chakraWeatherWidget = true;

  function embed(anchor, index) {
    var options = { id: 'weatherwidget-io-' + index, href: anchor.href };
    OPTION_NAMES.forEach(function (name) {
      options[name] = anchor.getAttribute('data-' + name);
    });

    var frame = document.createElement('iframe');
    frame.id = options.id;
    frame.className = 'weatherwidget-io-frame';
    frame.title = 'Weather Widget';
    frame.setAttribute('scrolling', 'no');
    frame.setAttribute('frameBorder', '0');
    frame.setAttribute('width', '100%');
    // Popups are for its forecast7.com links; without allow-top-navigation it cannot redirect the page.
    frame.setAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'
    );
    frame.src = ORIGIN + '/w/';
    frame.style.display = 'block';
    frame.style.position = 'absolute';
    frame.style.top = '0';
    frame.onload = function () {
      frame.contentWindow.postMessage(options, ORIGIN);
    };

    anchor.style.display = 'block';
    anchor.style.position = 'relative';
    anchor.style.height = '150px';
    anchor.style.padding = '0';
    anchor.style.overflow = 'hidden';
    anchor.style.textAlign = 'left';
    anchor.style.textIndent = '-299rem';
    anchor.appendChild(frame);
    frames[options.id] = frame;
  }

  window.addEventListener('message', function (event) {
    if (event.origin !== ORIGIN || !event.data) return;
    var frame = frames[event.data.wwId];
    var height = Number(event.data.wwHeight);
    if (!frame || !frame.parentNode || !isFinite(height) || height < 0) return;
    frame.style.height = height + 'px';
    frame.parentNode.style.height = height + 'px';
  });

  function init() {
    var anchors = document.getElementsByClassName('weatherwidget-io');
    for (var i = 0; i < Math.min(anchors.length, MAX_WIDGETS); i++) {
      embed(anchors[i], i);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
