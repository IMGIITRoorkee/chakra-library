
(function () {
    function makeid(length) {
        var result = '';
        var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        var charactersLength = characters.length;
        for (var i = 0; i < length; i++) {
            result += characters.charAt(Math.floor(Math.random() * charactersLength));
        }
        return result;
    }

    function initTabsContainer(container) {
        var tabs = container.getElementsByClassName('tabs')[0];
        var contents = container.getElementsByClassName('contents')[0];

        if (!tabs || !contents) {
            console.error("List of tabs or content is NULL for ", container);
            return;
        }

        var tabList = tabs.querySelectorAll(':scope > .tab');
        var contentList = contents.querySelectorAll(':scope > .content');

        if (tabList.length === 0 || contentList.length === 0) {
            console.error("Tabs and content don't match up in ", container);
            return;
        }

        var tabsHash = makeid(15);
        tabs.setAttribute('role', 'tablist');

        function activateTab(index, shouldFocus) {
            for (var k = 0; k < tabList.length; k++) {
                var isSelected = k === index;
                tabList[k].classList.toggle('active', isSelected);
                tabList[k].setAttribute('aria-selected', isSelected ? 'true' : 'false');
                tabList[k].setAttribute('tabindex', isSelected ? '0' : '-1');
            }
            for (var m = 0; m < contentList.length; m++) {
                contentList[m].style.display = m === index ? 'block' : 'none';
            }
            if (shouldFocus) {
                tabList[index].focus();
            }
        }

        for (var j = 0; j < tabList.length; j++) {
            var tab = tabList[j];
            var panel = contentList[j];
            var tabId = 'tabs-' + tabsHash + '-tab-' + j;
            var panelId = 'tabs-' + tabsHash + '-content-' + j;

            tab.id = tabId;
            tab.setAttribute('role', 'tab');

            if(panel){
                tab.setAttribute('aria-controls', panelId);
                panel.id = panelId;
                panel.setAttribute('role', 'tabpanel');
                panel.setAttribute('aria-labelledby', tabId);
            }
            (function (index) {
                tab.addEventListener('click', function (e) {
                    e.stopPropagation();
                    e.preventDefault();
                    activateTab(index, false);
                });

                tab.addEventListener('keydown', function (e) {
                    var targetIndex = null;
                    if (e.key === 'ArrowRight') {
                        targetIndex = (index + 1) % tabList.length;
                    } else if (e.key === 'ArrowLeft') {
                        targetIndex = (index - 1 + tabList.length) % tabList.length;
                    } else if (e.key === 'Home') {
                        targetIndex = 0;
                    } else if (e.key === 'End') {
                        targetIndex = tabList.length - 1;
                    } else if (e.key === 'Enter' || e.key === ' ') {
                        targetIndex = index;
                    }

                    if (targetIndex !== null) {
                        e.preventDefault();
                        e.stopPropagation();
                        activateTab(targetIndex, true);
                    }
                });
            })(j);
        }

        activateTab(0, false);
    }

    var tabsContainers = document.querySelectorAll('.ui.tabs-container');
    for (var i = 0; i < tabsContainers.length; i++) {
        initTabsContainer(tabsContainers[i]);
    }
})();
