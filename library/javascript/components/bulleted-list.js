const bulletedLists = document.querySelectorAll('.ui.bulleted-list')

for (let i = 0; bulletedLists !== null && i < bulletedLists.length; i++) {
  if ((bulletedLists[i].tagName === 'UL' || bulletedLists[i].tagName === 'OL') && !bulletedLists[i].hasAttribute('role')) {
    bulletedLists[i].setAttribute('role', 'list')
  }
  let icon
  if (bulletedLists[i].hasAttribute('data-icon')) {
    icon = bulletedLists[i].getAttribute('data-icon')
  } else {
    bulletedLists[i].setAttribute('data-icon', 'blue_arrow')
    icon = 'blue_arrow'
  }
  let bulletedItems = bulletedLists[i].getElementsByClassName('listItem')
  for (let j = 0; bulletedItems !== null && j < bulletedItems.length; j++) {
    const image = document.createElement('img')
    image.setAttribute('data-icon', icon)
    image.alt = ''
    image.setAttribute('aria-hidden', 'true')
    image.className = 'ui icon'
    image.classList.add('icon_image')
    const link = bulletedItems[j].querySelector(':scope > a.listItem-link')
    if (link) {
      link.prepend(image)
    } else {
      bulletedItems[j].prepend(image)
    }
  }
}
