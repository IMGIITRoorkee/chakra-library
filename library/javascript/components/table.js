function makeid (length) {
  var result = ''
  var characters =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  var charactersLength = characters.length
  for (var i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength))
  }
  return result
}

const tableMap = new Map()

function Pager (tableName, itemsPerPage, container) {
  this.tableName = tableName
  this.currentPage = 1
  this.pages = 0
  this.inited = false
  this.num_pages = itemsPerPage
  this.secretHash = makeid(24) + '-' + makeid(6)
  this.container = container
  let table = container.querySelector(".ui.table")
  this.isInverted = table.classList.contains("inverted")

  this.showRecords = function (from, to) {
    let rows = this.container.querySelector(`.${tableName}`).rows
    for (var i = 1; i < rows.length; i++) {
      if (i < from || i > to) rows[i].style.display = 'none'
      else rows[i].style.display = ''
    }
  }

  this.showPage = function (pageNumber) {
    if (!this.inited) {
      alert('not inited')
      return
    }

    this.currentPage = pageNumber
    let newPageAnchor = this.container.querySelector(
      '#pg' + this.secretHash + this.currentPage
    )
    newPageAnchor.className = 'ui pg-selected'


    let from = (pageNumber - 1) * Number(this.num_pages) + 1
    let to = from + Number(this.num_pages) - 1

    this.showRecords(from, to)
    let pgNext = this.container.querySelector(`.${this.pagerName}pgNext`)

    let pgPrev = this.container.querySelector(`.${this.pagerName}pgPrev`)

    if (pgNext != null) {
      if (this.currentPage === this.pages) pgNext.style.display = 'none'
      else pgNext.style.display = ''
    }
    if (pgPrev != null) {
      if (this.currentPage === 1) pgPrev.style.display = 'none'
      else pgPrev.style.display = ''
    }
  }
  this.pressPage = function (pageNumber) {
    this.createPager(
      Math.max(pageNumber - 1, 1),
      Math.min(pageNumber + 1, this.pages)
    )
    this.showPage(pageNumber)
  }
  this.prev = function () {
    if (this.currentPage > 1) {
      this.createPager(Math.max(this.currentPage - 2, 1), this.currentPage) // it  used to move the cursor to privious index.
      this.showPage(this.currentPage - 1)
    }
  }

  this.next = function () {
    if (this.currentPage < this.pages) {
      this.createPager(
        this.currentPage,
        Math.min(this.pages, this.currentPage + 2)
      )
      this.showPage(this.currentPage + 1)
    }
  }

  this.init = function () {
    const records = table.rows.length - 1
    if (this.num_pages === 'all') this.num_pages = table.rows.length
    // A table with no records still gets page 1, which showPage(1) needs.
    this.pages = Math.max(1, Math.ceil(records / this.num_pages))

    this.inited = true
  }

  this.createPager = function (startEle, EndEle) {
    let pagerName = 'pager'
    let inverted = this.isInverted ? 'inverted' : ''
    let pagerHtml = `<span id="${pagerName}pgPrev" class="ui pg-normal ${inverted}" onclick="call(this, 'prev')"> &#171 Prev</span>&nbsp;`
    if (startEle === 2) {
      let pgg = 1
      pagerHtml += `<span id="pg${this.secretHash}${pgg}" class="ui pg-normal ${inverted}" onclick="call(this,'pressPage', '${pgg}')">${pgg}</span>&nbsp;`
    }

    if (startEle > 2) {
      let pgg = 1
      pagerHtml += `<span id="pg${this.secretHash}${pgg}" class="ui pg-normal ${inverted}" onclick="call(this,'pressPage', '${pgg}')">${pgg}</span>&nbsp;`
      pagerHtml +=
        ' <span id="pgbuffer' +
        this.secretHash +
        `" class="ui pg-normal ${inverted}">...</span> &nbsp;`
    }
    let element = this.container.querySelector('.pageNavPosition')
    for (var page = startEle; page <= EndEle; page++)
      pagerHtml += `<span id="pg${this.secretHash}${page}" class="ui pg-normal ${inverted}" onclick="call(this,'pressPage', '${page}')">${page}</span>&nbsp;`

    if (EndEle === this.pages - 1) {
      let pgg = this.pages
      pagerHtml += `<span id="pg${this.secretHash}${pgg}" class="ui pg-normal ${inverted}" onclick="call(this,'pressPage', '${pgg}')">${pgg}</span>&nbsp;`
    }
    if (EndEle < this.pages - 1) {
      let pgg = this.pages
      pagerHtml += ` <span id="pgbuffer" class="ui pg-normal ${inverted}">...</span> &nbsp;`
      pagerHtml += `<span id="pg${this.secretHash}${pgg}" class="ui pg-normal ${inverted}" onclick="call(this,'pressPage', '${pgg}')">${pgg}</span>&nbsp;`
    }
    pagerHtml += `<span id="${pagerName}pgNext" class="ui pg-normal ${inverted}" onclick="call(this, 'next')"> Next &#187;</span>`
    element.innerHTML = pagerHtml
  }

  this.showPageNav = function (pagerName, positionId) {
    if (!this.inited) {
      alert('not inited')
      return
    }
    let element = this.container.querySelector('.' + positionId)
    let inverted = ''
    if (this.isInverted) {inverted='inverted'} 
    let pagerHtml = `<span id="${pagerName}pgPrev" class="ui pg-normal ${inverted}" onclick="call(this, 'prev')"> &#171 Prev</span>&nbsp;`

    let totPages
    totPages = this.pages
    if (this.pages > 3) {
      totPages = 3
    } else {
      totPages = this.pages
    }

    for (let page = 1; page <= totPages; page++) {
      pagerHtml += `<span id="pg${this.secretHash}${page}" class="ui pg-normal ${inverted}" onclick="call(this,'pressPage', '${page}')">${page}</span>&nbsp;`
    }

    if (this.pages === 4) {
      pagerHtml += `<span id="pg${
        this.secretHash
      }4" class="ui pg-normal ${inverted}" onclick="call(this,'pressPage', '${4}')">${4}</span>&nbsp;`
    }
    if (this.pages > 4) {
      pagerHtml += ` <span id="pgbuffer" class="ui pg-normal ${inverted}">...</span> &nbsp;`
      pagerHtml += `<span id="pg${this.pages}" class="ui pg-normal ${inverted}" onclick="call(this,'pressPage', '${this.pages}')">${this.pages}</span>&nbsp;`
    }
    pagerHtml += `<span id="${pagerName}pgNext" class="ui pg-normal ${inverted}" onclick="call(this, 'next')"> Next &#187;</span>`
    element.innerHTML = pagerHtml
  }
}

const SORT_ARROWS = { ascending: '\u25B2', descending: '\u25BC', none: '' }

// Puts the header's name in a button, so Tab reaches it and Enter and Space click it.
function makeHeaderSortable (header) {
  if (header.querySelector('.ui.table-sort')) return
  let button = document.createElement('button')
  // The table sits in a form, which any other kind of button would submit.
  button.type = 'button'
  button.className = 'ui table-sort'
  while (header.firstChild) button.appendChild(header.firstChild)
  let arrow = document.createElement('span')
  arrow.className = 'ui table-sort-arrow'
  arrow.setAttribute('aria-hidden', 'true')
  button.appendChild(arrow)
  header.appendChild(button)
  // aria-sort is only read on a column header, and published pages use <td>.
  if (header.tagName === 'TD') header.setAttribute('role', 'columnheader')
  header.setAttribute('aria-sort', 'none')
}

function showSortOrder (sorted, order) {
  for (let header of sorted.parentNode.children) {
    let arrow = header.querySelector('.ui.table-sort-arrow')
    if (!arrow) continue
    let state = header === sorted ? order : 'none'
    header.setAttribute('aria-sort', state)
    arrow.textContent = SORT_ARROWS[state]
  }
}

for (let header of document.querySelectorAll('.ui.table-head[onclick*="sortTable"]')) {
  makeHeaderSortable(header)
}

let tables = document.querySelectorAll('.ui.table-container')

for (let table of tables) {
  let mango = table.querySelector('.listDisplayPerPg')
  if (!mango) continue
  let reportsPerPage = mango.options[mango.selectedIndex].value
  let pager = new Pager('tadminViewReport', reportsPerPage, table)
  tableMap.set(table, pager)
  pager.init()
  pager.showPageNav('pager', 'pageNavPosition')
  pager.showPage(1)
}

function changeNumberOfPages (select) {
  const table = select.closest('.ui.table-container')
  const pager = tableMap.get(table)
  pager.num_pages = select.value
  pager.init()
  pager.showPageNav('pager', 'pageNavPosition')
  pager.showPage(1)
}

function call (container, action, page) {
  let table = container.parentNode.parentNode.parentNode.parentNode
  let pager = tableMap.get(table)
  if (action === 'prev') {
    pager.prev()
  } else if (action === 'next') {
    pager.next()
  } else if (action === 'pressPage') {
    pager.pressPage(parseInt(page))
  }
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december']

// 25, -3.5, 1,20,000, ₹500 and 80% are numbers. Returns NaN for any other text.
function numberIn (text) {
  if (!/^[₹$]?\s?-?(\d+|\d{1,3}(,\d{2,3})+)(\.\d+)?\s?%?$/.test(text)) return NaN
  return Number(text.replace(/[^\d.-]/g, ''))
}

// 3-2025, 15/3/2025, 2025-03-15, 15 Mar 2025, March 15, 2025 and March 2025 are dates, day first as in India.
function dateIn (text) {
  let day, month, year, found
  if ((found = text.match(/^(?:(\d{1,2})[-/.])?(\d{1,2})[-/.](\d{4})$/))) [, day, month, year] = found
  else if ((found = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [, year, month, day] = found
  else if ((found = text.match(/^(?:(\d{1,2})(?:st|nd|rd|th)?[ -])?([a-z]{3,9})\.?,?[ -](\d{4})$/))) [, day, month, year] = found
  else if ((found = text.match(/^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/))) [, month, day, year] = found
  else return NaN
  if (/[a-z]/.test(month)) month = MONTHS.findIndex(name => name.startsWith(month)) + 1
  if (month < 1 || month > 12 || day < 1 || day > 31) return NaN
  return year * 10000 + month * 100 + Number(day || 0)
}

// Returns what to compare a row by: a number or date if the whole column has only those, else the text people see.
function columnSortKey (table, n) {
  let textOf = row => {
    let cell = row.getElementsByTagName('TD')[n]
    return cell ? cell.textContent.trim().replace(/\s+/g, ' ').toLowerCase() : ''
  }
  let texts = Array.from(table.rows).slice(1).map(textOf).filter(text => text !== '')
  let valueIn = [numberIn, dateIn].find(read => texts.every(text => !isNaN(read(text))))
  if (!texts.length || !valueIn) return textOf
  return row => {
    let text = textOf(row)
    return text === '' ? -Infinity : valueIn(text)
  }
}

function sortTable (container) {
  let table,
    rows,
    switching,
    i,
    x,
    y,
    shouldSwitch,
    dir,
    switchcount = 0,
    n
  let parentContainer = container.parentNode.children
  for (i = 0; i < parentContainer.length; i++) {
    if (parentContainer[i] === container) {
      n = i
      break
    }
  }
  table = container.parentNode.parentNode
  makeHeaderSortable(container)
  switching = true
  dir = 'asc'
  let sortKey = columnSortKey(table, n)
  while (switching) {
    switching = false
    rows = table.rows
    for (i = 1; i < rows.length - 1; i++) {
      shouldSwitch = false
      x = sortKey(rows[i])
      y = sortKey(rows[i + 1])
      if (dir === 'asc') {
        if (x > y) {
          shouldSwitch = true
          break
        }
      } else if (dir === 'desc') {
        if (x < y) {
          shouldSwitch = true
          break
        }
      }
    }
    if (shouldSwitch) {
      rows[i].parentNode.insertBefore(rows[i + 1], rows[i])
      switching = true
      switchcount++
    } else {
      if (switchcount === 0 && dir === 'asc') {
        dir = 'desc'
        switching = true
      }
    }
  }
  // Visibility follows the row nodes when they move, so reapply the current page.
  const pager = tableMap.get(container.closest('.ui.table-container'))
  if (pager) pager.showPage(pager.currentPage)

  showSortOrder(container, dir === 'asc' ? 'ascending' : 'descending')
}

// Shows the edge fade on the sides with more columns. Only a box that scrolls needs Tab to reach it.
function updateTableScroll (box) {
  const hidden = box.scrollWidth - box.clientWidth
  box.classList.toggle('more-left', box.scrollLeft > 1)
  box.classList.toggle('more-right', hidden - box.scrollLeft > 1)
  if (hidden > 1) {
    box.tabIndex = 0
    box.setAttribute('role', 'group')
    box.setAttribute('aria-label', 'Table, scrolls sideways')
  } else {
    for (let name of ['tabindex', 'role', 'aria-label']) box.removeAttribute(name)
  }
}

// Published pages have no box around the table, so add it here. The page buttons stay outside it.
function makeTableScroll (table) {
  const box = document.createElement('div')
  box.className = 'ui table-scroll'
  table.before(box)
  box.append(table)
  box.addEventListener('scroll', () => updateTableScroll(box), { passive: true })
  const sizes = new ResizeObserver(() => updateTableScroll(box))
  sizes.observe(box)
  sizes.observe(table)
}

for (let table of document.querySelectorAll('.ui.table-container .ui.table')) makeTableScroll(table)
