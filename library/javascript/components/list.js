const lists = document.querySelectorAll('.ui.list')

for (let i=0; (lists !== null) && (i < lists.length); i++){
    if ((lists[i].tagName === 'UL' || lists[i].tagName === 'OL') && !lists[i].hasAttribute('role')) {
        lists[i].setAttribute('role', 'list');
    }
    let listItems = lists[i].getElementsByClassName('listItem');
    for (let j=0; (listItems !== null) && (j < listItems.length); j++){
        const divider = document.createElement('div')
        divider.className = "divider";
        divider.setAttribute('aria-hidden', 'true');
        listItems[j].appendChild(divider);
    }
}
