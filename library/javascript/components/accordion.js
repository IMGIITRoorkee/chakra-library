var src = 'https://cmsredesign.channeli.in/';
var downArrow = src + 'library/assets/icons/dropdown.svg';
var upArrow = src + 'library/assets/icons/up-arrow.svg';
var downArrowDark = src + 'library/assets/icons/dropdown-dark.svg';
var upArrowDark = src + 'library/assets/icons/up-arrow-dark.svg';

(function () {
  var accordionCounter = 0;

  function updateArrow(arrow, isOpen, useDataIcon) {
    var accessibility = document.body.closest('.dark') ? 'accessibility_' : '';
    if (!useDataIcon) {
      arrow.setAttribute('src', isOpen ? upArrow : downArrow);
      return;
    }

    var currentIcon = arrow.getAttribute('data-icon') || '';
    var isDark = currentIcon.indexOf('_dark') !== -1 || Boolean(document.body.closest('.dark'));

    if (isOpen) {
      arrow.setAttribute('src', isDark ? upArrowDark : upArrow);
      arrow.setAttribute('data-icon', accessibility + (isDark ? 'up_arrow_dark' : 'up_arrow'));
    } else {
      arrow.setAttribute('src', isDark ? downArrowDark : downArrow);
      arrow.setAttribute('data-icon', accessibility + (isDark ? 'dropdown_dark' : 'dropdown'));
    }

    if (typeof paths !== 'undefined' && paths !== null && paths[arrow.getAttribute('data-icon')]) {
      arrow.setAttribute('src', src + paths[arrow.getAttribute('data-icon')]);
    }
  }

  function setupAccordionItem(title, panels, arrow, useDataIcon) {
    var itemIndex = accordionCounter++;
    var panelIds = [];

    for (var i = 0; i < panels.length; i++) {
      if (!panels[i].id) {
        panels[i].id = 'accordion-panel-' + itemIndex + '-' + i;
      }
      panelIds.push(panels[i].id);
      panels[i].style.display = 'none';
    }

    title.setAttribute('role', 'button');
    title.setAttribute('tabindex', '0');
    title.setAttribute('aria-expanded', 'false');
    if (panelIds.length > 0) {
      title.setAttribute('aria-controls', panelIds.join(' '));
    }

    var isOpen = false;

    function toggle() {
      isOpen = !isOpen;
      title.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      for (var i = 0; i < panels.length; i++) {
        panels[i].style.display = isOpen ? 'block' : 'none';
      }
      updateArrow(arrow, isOpen, useDataIcon);
    }

    title.addEventListener('click', function (e) {
      e.stopPropagation();
      e.preventDefault();
      toggle();
    });

    title.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        toggle();
      }
    });
  }

  var accordions = document.querySelectorAll('.ui.accordion');
  for (var i = 0; i < accordions.length; i++) {
    var items = accordions[i].querySelectorAll(':scope > .item');
    for (var k = 0; k < items.length; k++) {
      var divider = document.createElement('div');
      divider.className = 'divider';
      items[k].parentNode.insertBefore(divider, items[k].nextSibling);

      var title = items[k].querySelector(':scope > .ui.sub-heading');
      if (title) {
        var arrow = document.createElement('img');
        arrow.setAttribute('data-icon', 'dropdown');
        arrow.className = 'ui icon';
        title.appendChild(arrow);

        var panels = [];
        for (var j = 1; j < items[k].children.length; j++) {
          panels.push(items[k].children[j]);
        }

        setupAccordionItem(title, panels, arrow, true);
      }
    }
  }

  var imageAccordions = document.querySelectorAll('.ui.image-accordion');
  for (var i = 0; i < imageAccordions.length; i++) {
    var items = imageAccordions[i].querySelectorAll(':scope > .item');
    for (var j = 0; j < items.length; j++) {
      var content = items[j].querySelector(':scope > .content');
      if (content) {
        var title = content.querySelector(':scope > .ui.sub-heading');
        if (title) {
          var arrow = document.createElement('img');
          arrow.setAttribute('src', downArrow);
          arrow.className = 'arrow';
          title.appendChild(arrow);

          var divider = document.createElement('div');
          divider.className = 'divider';
          title.parentNode.insertBefore(divider, title.nextSibling);

          var panels = [];
          for (var k = 1; k < content.children.length; k++) {
            panels.push(content.children[k]);
          }

          setupAccordionItem(title, panels, arrow, false);
        }
      }
    }
  }
})();
