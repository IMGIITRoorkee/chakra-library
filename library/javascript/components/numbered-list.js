const numberedLists = document.querySelectorAll('.ui.numbered-list')

for (let i=0; (numberedLists !== null) && (i < numberedLists.length); i++){
    const isOrdered = numberedLists[i].tagName === 'OL';
    if ((isOrdered || numberedLists[i].tagName === 'UL') && !numberedLists[i].hasAttribute('role')) {
        numberedLists[i].setAttribute('role', 'list');
    }
    let currNo = 1;
    let lists = numberedLists[i].getElementsByClassName('listItem');
    for (let j=0; (lists !== null) && (j < lists.length); j++) {
        let title = lists[j].getElementsByClassName('ui sub-heading');
        let desc = lists[j].getElementsByClassName('ui one-liner-captions');
        if (desc.length === 0 && title.length > 0){
            title[0].style.marginBottom = 0;
            let contents = lists[j].getElementsByClassName('content')[0];
            if (contents) {
                contents.style.justifyContent = "center";
            }
        }
        const itemNo = document.createElement("div");
        if (currNo <= 9){
            itemNo.innerHTML = "0" + currNo
        } else {
            itemNo.innerHTML = currNo;
        }
        itemNo.className='item-no';
        if (isOrdered) {
            itemNo.setAttribute('aria-hidden', 'true');
        }
        const link = lists[j].querySelector(':scope > a.listItem-link');
        if (link) {
            link.prepend(itemNo);
        } else {
            lists[j].prepend(itemNo);
        }
        currNo++;
    }
}
