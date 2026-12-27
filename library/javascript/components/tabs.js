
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

    var tabsContainers = document.querySelectorAll('.ui.tabs-container');
    for (var i = 0; (tabsContainers !== null) && (i < tabsContainers.length); i++) {
        (function (container) {
            const tabsHash = makeid(15);
            if (container.children && container.children.length >= 2) {
                const tabsIDAssignment = container.children[0];
                const contentsIDAssignment = container.children[1];

                for (var j = 0; j < tabsIDAssignment.children.length; j++) {
                    tabsIDAssignment.children[j].id = `tabs-${tabsHash}-tab-${j}`;
                }

                for (var j = 0; j < contentsIDAssignment.children.length; j++) {
                    contentsIDAssignment.children[j].id = `tabs-${tabsHash}-content-${j}`;
                }
            }

            const tabsList = container.getElementsByClassName('tabs');
            const contentsList = container.getElementsByClassName('contents');

            if ((tabsList !== null) && (contentsList !== null)) {
                const tabs = tabsList[0];
                const contents = contentsList[0];

                if (tabs && contents && (tabs.length === contents.length)) {
                    const tabList = tabs.querySelectorAll(':scope > .tab');
                    const contentList = contents.querySelectorAll(':scope > .content');
                    const size = tabList.length;

                    if (size > 0 && contentList.length > 0) {
                        tabs.setAttribute('role', 'tablist');

                        for (var k = 0; k < size; k++) {
                            const panel = document.getElementById(`tabs-${tabsHash}-content-${k}`);
                            tabList[k].setAttribute('role', 'tab');
                            tabList[k].setAttribute('aria-selected', k === 0 ? 'true' : 'false');
                            tabList[k].setAttribute('tabindex', k === 0 ? '0' : '-1');
                            if (panel) {
                                tabList[k].setAttribute('aria-controls', panel.id);
                                panel.setAttribute('role', 'tabpanel');
                                panel.setAttribute('aria-labelledby', tabList[k].id);
                            }
                        }

                        tabList[0].classList += " active";
                        contentList[0].style.display = "block";

                        function selectTab(targetTab, shouldFocus) {
                            if (!targetTab.classList.contains("active")) {
                                const activeTabs = targetTab.parentElement.querySelectorAll(':scope > .tab.active');
                                if (activeTabs && activeTabs[0]) {
                                    const activeTab = activeTabs[0];
                                    activeTab.classList.toggle("active", false);
                                    activeTab.setAttribute('aria-selected', 'false');
                                    activeTab.setAttribute('tabindex', '-1');
                                    const tabDetail = activeTab.id.split('-');
                                    const activeContent = document.getElementById(`tabs-${tabDetail[1]}-content-${tabDetail[3]}`);
                                    if (activeContent) {
                                        activeContent.style.display = "none";
                                    }
                                }

                                targetTab.classList += " active";
                                targetTab.setAttribute('aria-selected', 'true');
                                targetTab.setAttribute('tabindex', '0');
                                const targetDetail = targetTab.id.split('-');
                                const targetContent = document.getElementById(`tabs-${targetDetail[1]}-content-${targetDetail[3]}`);
                                if (targetContent) {
                                    targetContent.style.display = "block";
                                }
                            }
                            if (shouldFocus) {
                                targetTab.focus();
                            }
                        }

                        for (var j = 0; j < size; j++) {
                            (function (index) {
                                tabList[index].addEventListener('click', function (e) {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    selectTab(tabList[index], false);
                                });

                                tabList[index].addEventListener('keydown', function (e) {
                                    var nextIndex = null;
                                    if (e.key === 'ArrowRight') {
                                        nextIndex = (index + 1) % size;
                                    } else if (e.key === 'ArrowLeft') {
                                        nextIndex = (index - 1 + size) % size;
                                    } else if (e.key === 'Home') {
                                        nextIndex = 0;
                                    } else if (e.key === 'End') {
                                        nextIndex = size - 1;
                                    } else if (e.key === 'Enter' || e.key === ' ') {
                                        nextIndex = index;
                                    }

                                    if (nextIndex !== null) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        selectTab(tabList[nextIndex], true);
                                    }
                                });
                            })(j);
                        }
                    } else {
                        console.error("List of tabs or content is NULL for ", container);
                    }
                } else {
                    console.error("Tabs and content don't match up in ", container);
                }
            }
        })(tabsContainers[i]);
    }
})();

