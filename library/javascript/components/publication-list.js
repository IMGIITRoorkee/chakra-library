const publicationLists = document.querySelectorAll('.ui.publication-list')

for (let i=0; (publicationLists !== null) && (i < publicationLists.length); i++){
    let listItems = publicationLists[i].getElementsByClassName('publicationListItem');
    for (let j=0; (listItems !== null) && (j < listItems.length); j++){
        const divider = document.createElement('hr')
        listItems[j].appendChild(divider);
    }
}
