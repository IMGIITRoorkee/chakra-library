const whitelist = [
  // This is blacklist actually
  'description-card',
  'faculty-card',
  'floating-button',
  'iframe',
  'image-accordion',
  'image-card',
  'image',
  'list-bluebg',
  'profile-placeholder',
  'quote-card',
  'image-card',
  'mini-image-card',
]

const toInvertClasses = [
  'intro-text',
  'sub-heading',
  'section-heading',
  'one-liner-captions',
  'description',
  'link',
  'divider',
  'title',
  'number',
  'numbered-list',
  'button',
  'link',
  // 'table-head',
  // 'table-value',
  'table',
  'pg-normal',
  'tabs-container',
  'date'
]

function applyContrast(dark) {
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  document.body.classList.remove('dark', 'light')
  const selector = '.darkmode button, .accessibility-hamburger .ABox, .accessibility-hamburger .ABoxFilled'
  document.querySelectorAll(selector).forEach(button => {
    button.setAttribute('aria-pressed', button.matches('.dark-button, .ABoxFilled') === dark)
  })
  if (typeof loadIcons === 'function') loadIcons()
}

function setContrast(dark) {
  applyContrast(dark)
  try {
    localStorage.setItem('chakra-theme', dark ? 'dark' : 'light')
  } catch {
    // The theme has already been applied.
  }
}

function contrast_light() {
  setContrast(false)
}

function contrast_dark() {
  setContrast(true)
}

function flipIcon (iconElement) {
  if (iconElement.hasAttribute('data-icon') === false) {
    return
  }
  let icon = iconElement.getAttribute('data-icon')

  if (icon.includes('dark')) return
  icon = icon + '_dark'

  iconElement.setAttribute('data-icon', icon)
}

function addClassToTree (element) {
  let isWhiteListed = false

  element.classList.forEach((value, key) => {
    if (whitelist.includes(value)) {
      isWhiteListed = true
    }
  })

  if (isWhiteListed) {
    return
  }

  if (element.classList.contains('icon')) {
    flipIcon(element)
  }

  element.classList.forEach((value, key) => {
    if (toInvertClasses.includes(value)) {
      element.classList.add('inverted')
    }
  })

  for (let i = 0; i < element.children.length; ++i) {
    addClassToTree(element.children[i])
  }
}

const fullWidthContainers = document.getElementsByClassName('gradient-blue')

for (let i = 0; i < fullWidthContainers.length; ++i) {
  const container = fullWidthContainers[i]

  for (let i = 0; i < container.children.length; ++i) {
    addClassToTree(container.children[i])
  }
}
