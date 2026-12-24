// New pages load this script before the stylesheet. Published pages may still load it after the body.
(function () {
  const root = document.documentElement
  const sizes = { small: '14px', medium: '16px', big: '18px' }
  let theme, size
  try {
    theme = localStorage.getItem('chakra-theme')
    size = localStorage.getItem('chakra-text-size')
  } catch {
    // Storage may be blocked, but the controls still work on this page.
  }

  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  root.classList.toggle('dark', theme === 'dark')
  root.classList.toggle('light', theme === 'light')
  if (Object.hasOwn(sizes, size)) root.style.fontSize = sizes[size]
  else size = 'medium'

  function initHeader() {
    document.body.classList.remove('light', 'dark')
    const controls = document.querySelectorAll('.ui.header .accessibility, .accessibility-hamburger')
    const sizeButtons = []
    const hindi = /^hi(?:-|$)/i.test(root.lang)
    const labels = hindi
      ? { small: 'छोटा पाठ', medium: 'सामान्य आकार का पाठ', big: 'बड़ा पाठ', light: 'लाइट मोड', dark: 'डार्क मोड' }
      : { small: 'Smaller text', medium: 'Default text size', big: 'Larger text', light: 'Light mode', dark: 'Dark mode' }

    function setSize(selected) {
      root.style.fontSize = sizes[selected]
      sizeButtons.forEach(button => {
        button.setAttribute('aria-pressed', button.classList.contains(selected))
      })
      try {
        localStorage.setItem('chakra-text-size', selected)
      } catch {
        // The size has already been applied.
      }
    }

    controls.forEach(toolbar => {
      const selector = '.sizechange > :is(.small, .medium, .big), .light-button, .dark-button, .ABox, .ABoxFilled'
      toolbar.querySelectorAll(selector).forEach(button => {
        const key = Object.keys(sizes).find(k => button.classList.contains(k))
        const dark = button.matches('.dark-button, .ABoxFilled')
        // Older published fragments keep their original markup until republished.
        if (button.tagName === 'DIV') {
          const replacement = document.createElement('button')
          replacement.type = 'button'
          replacement.className = button.className
          replacement.append(...button.childNodes)
          button.replaceWith(replacement)
          button = replacement
          if (!key) button.onclick = () => dark ? contrast_dark() : contrast_light()
        }
        if (!button.hasAttribute('aria-label') || (hindi && toolbar.classList.contains('accessibility-hamburger'))) {
          button.setAttribute('aria-label', labels[key || (dark ? 'dark' : 'light')])
        }
        button.title = button.getAttribute('aria-label')
        if (key) {
          sizeButtons.push(button)
          button.setAttribute('aria-pressed', key === size)
          button.addEventListener('click', () => setSize(key))
        } else {
          button.setAttribute('aria-pressed', dark === root.classList.contains('dark'))
        }
      })
    })

    document.querySelector('.page-search > :first-child')?.setAttribute('onclick', 'open_search()')
    let links = document.querySelectorAll('.language > .link')
    if (!links.length) links = document.querySelectorAll('.language > a')
    links.forEach((link, index) => {
      link.addEventListener('click', index % 2 === 0 ? hindi_navigate : eng_navigate)
    })
  }

  if (document.body) {
    initHeader()
    // Older pages may have loaded the icons before restoring the theme.
    if (typeof loadIcons === 'function') loadIcons()
  } else {
    document.addEventListener('DOMContentLoaded', initHeader)
  }
})()

function hindi_navigate() {
  if (window.location.host === "iitr.ac.in" || window.location.host === "www.iitr.ac.in") {
    let pathArr = window.location.pathname.split("/")
    if (pathArr.indexOf('Hindi') == -1) {
      pathArr.splice(1, 0, 'Hindi')
      let path = pathArr.join("/")
      if (path.charAt(path.length - 1) == "/")
        path = path.substring(0, path.length - 1)
      window.location.assign("https://" + window.location.host + path);
    }
  } else {
    // Short-url subdomain (e.g. ece.iitr.ac.in): use meta tag injected at publish time
    const meta = document.querySelector('meta[name="hindi-url"]')
    if (meta && meta.content) {
      window.location.assign("https://iitr.ac.in" + meta.content)
    }
  }
}

function eng_navigate() {
  if (window.location.host === "iitr.ac.in" || window.location.host === "www.iitr.ac.in") {
    let pathArr = window.location.pathname.split("/")
    let index = pathArr.indexOf('Hindi')
    if (index != -1) {
      pathArr.splice(index, 1)
      let path = pathArr.join("/")
      window.location.assign("https://" + window.location.host + path)
    }
  }
}
