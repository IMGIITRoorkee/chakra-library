# Component Structure

## Layout and containers

### Full Width Container
- **Main class:** `.ui.full-width-container`
- **CSS:** [`library/css/components/full-width-container.css`](library/css/components/full-width-container.css)
- **Script:** None
- **Gallery:** [`test/components/full-width-container.html`](test/components/full-width-container.html)
- **Contains:** Description, Slider, Typography, Flexbox, Link, List, Table, Carousel, Tabs, Divider

### Half Width Container
- **Main class:** `.ui.half-width-container`
- **CSS:** [`library/css/components/half-width-container.css`](library/css/components/half-width-container.css)
- **Script:** None
- **Gallery:** [`test/components/half-width-container.html`](test/components/half-width-container.html)
- **Contains:** List, Flexbox, Iframe

### Sixty Forty Container
- **Main class:** `.ui.sixty-forty-container` (variant: `.ui.forty-sixty-container`)
- **CSS:** [`library/css/components/sixty-forty-container.css`](library/css/components/sixty-forty-container.css)
- **Script:** None
- **Gallery:** [`test/components/sixty-forty-container.html`](test/components/sixty-forty-container.html)
- **Contains:** Slider, Iframe

### Eighty Twenty Container
- **Main class:** `.ui.eighty-twenty-container` (variant: `.ui.twenty-eighty-container`)
- **CSS:** [`library/css/components/eighty-twenty-container.css`](library/css/components/eighty-twenty-container.css)
- **Script:** None
- **Gallery:** [`test/components/eighty-twenty-container.html`](test/components/eighty-twenty-container.html)
- **Contains:** Contact Card, Description, Slider

### Flexbox
- **Main class:** `.ui.flexbox`
- **CSS:** [`library/css/components/flexbox.css`](library/css/components/flexbox.css)
- **Script:** None
- **Gallery:** [`test/components/flexbox.html`](test/components/flexbox.html)
- **Contains:** Cards, Images

### Iframe
- **Main class:** `.ui.iframe`
- **CSS:** [`library/css/components/iframe.css`](library/css/components/iframe.css)
- **Script:** None
- **Gallery:** [`test/components/iframe.html`](test/components/iframe.html)
- **Contains:** Embedded iframe content (plus `.ui.iframe-pdf-link` fallback)

---

## Cards and items

### Complete Info Card
- **Main class:** `.ui.complete-info-card`
- **CSS:** [`library/css/components/complete-info-card.css`](library/css/components/complete-info-card.css)
- **Script:** None
- **Gallery:** [`test/components/complete-info-card.html`](test/components/complete-info-card.html)
- **Contains:** Leaf component (title, subtitle, description, icon, link)

### Contact Card
- **Main class:** `.ui.contact-card`
- **CSS:** [`library/css/components/contact-card.css`](library/css/components/contact-card.css)
- **Script:** None
- **Gallery:** [`test/components/contact-card.html`](test/components/contact-card.html)
- **Contains:** Leaf component (name, phone number, email)

### Description Card
- **Main class:** `.ui.description-card` (wrapper: `.ui.description-card-container`)
- **CSS:** [`library/css/components/description-card.css`](library/css/components/description-card.css)
- **Script:** [`library/javascript/components/description-card.js`](library/javascript/components/description-card.js), [`library/javascript/components/link.js`](library/javascript/components/link.js)
- **Gallery:** [`test/components/description-card.html`](test/components/description-card.html)
- **Contains:** Leaf component (heading, description, link)

### Faculty Card
- **Main class:** `.ui.faculty-card`
- **CSS:** [`library/css/components/faculty-card.css`](library/css/components/faculty-card.css)
- **Script:** None
- **Gallery:** [`test/components/faculty-card.html`](test/components/faculty-card.html)
- **Contains:** Leaf component (image, name, designation, contact details, links)

### Faculty Profile
- **Main class:** `.ui.faculty-profile`
- **CSS:** [`library/css/components/faculty-profile.css`](library/css/components/faculty-profile.css)
- **Script:** None
- **Gallery:** [`test/components/faculty-profile.html`](test/components/faculty-profile.html)
- **Contains:** Leaf component (faculty biography, photo, contact details, links)

### Icon Card
- **Main class:** `.ui.icon-card`
- **CSS:** [`library/css/components/icon-card.css`](library/css/components/icon-card.css)
- **Script:** None
- **Gallery:** [`test/components/icon-card.html`](test/components/icon-card.html)
- **Contains:** Leaf component (icon, description)

### Image Card
- **Main class:** `.ui.image-card` (variant: `.ui.mini-image-card`)
- **CSS:** [`library/css/components/image-card.css`](library/css/components/image-card.css)
- **Script:** [`library/javascript/components/image-card.js`](library/javascript/components/image-card.js)
- **Gallery:** [`test/components/image-card.html`](test/components/image-card.html)
- **Contains:** Leaf component (image, heading, intro text, button)

### Image Description Card
- **Main class:** `.ui.image-description-card`
- **CSS:** [`library/css/components/image-desc-card.css`](library/css/components/image-desc-card.css)
- **Script:** None
- **Gallery:** [`test/components/image-desc-card.html`](test/components/image-desc-card.html)
- **Contains:** Leaf component (image, heading, description)

### Numbered Card
- **Main class:** `.ui.numbered-card` (wrapper: `.ui.numbered-card-container`)
- **CSS:** [`library/css/components/numbered-card.css`](library/css/components/numbered-card.css)
- **Script:** [`library/javascript/components/numbered-card.js`](library/javascript/components/numbered-card.js)
- **Gallery:** [`test/components/numbered-card.html`](test/components/numbered-card.html)
- **Contains:** Description

### Quote Card
- **Main class:** `.ui.quote-card`
- **CSS:** [`library/css/components/quote-card.css`](library/css/components/quote-card.css)
- **Script:** None
- **Gallery:** [`test/components/quote-card.html`](test/components/quote-card.html)
- **Contains:** Leaf component (image, quote text, attribution)

### Stats Card
- **Main class:** `.ui.stats-card`
- **CSS:** [`library/css/components/stats-card.css`](library/css/components/stats-card.css)
- **Script:** None
- **Gallery:** [`test/components/stats-card.html`](test/components/stats-card.html)
- **Contains:** Leaf component (icon, stat figure, subtitle)

### Text Card (Text Box)
- **Main class:** `.ui.text-card`
- **CSS:** [`library/css/components/text-card.css`](library/css/components/text-card.css)
- **Script:** None
- **Gallery:** [`test/components/text-card.html`](test/components/text-card.html)
- **Contains:** Leaf component (sub-heading, intro text)

### Event Item
- **Main class:** `.listItem`
- **CSS:** [`library/css/components/event-item.css`](library/css/components/event-item.css)
- **Script:** None
- **Gallery:** [`test/components/event-item.html`](test/components/event-item.html)
- **Contains:** `.info` (event date, title, details)

### Notice Item
- **Main class:** `.listItem.notice-item`
- **CSS:** [`library/css/components/notice-item.css`](library/css/components/notice-item.css)
- **Script:** None
- **Gallery:** [`test/components/notice-item.html`](test/components/notice-item.html)
- **Contains:** Typography text, Title Bar

### Profile Placeholder
- **Main class:** `.ui.profile-placeholder`
- **CSS:** [`library/css/components/profile-paceholder.css`](library/css/components/profile-paceholder.css)
- **Script:** None
- **Gallery:** [`test/components/profile-placeholder.html`](test/components/profile-placeholder.html)
- **Contains:** Icon, `.info`

---

## Text, lists and tables

### Typography
- **Main class:** `.ui.section-heading`, `.ui.sub-heading`, `.ui.intro-text`, `.ui.one-liner-captions`, `.ui.icon-typography`
- **CSS:** [`library/css/components/typography.css`](library/css/components/typography.css)
- **Script:** None
- **Gallery:** [`test/components/typography.html`](test/components/typography.html)
- **Contains:** Leaf text and heading elements

### Description
- **Main class:** `.ui.description`
- **CSS:** [`library/css/components/description.css`](library/css/components/description.css)
- **Script:** None
- **Gallery:** [`test/components/description.html`](test/components/description.html)
- **Contains:** Leaf rich-text block (supports left/center alignment)

### Link
- **Main class:** `.ui.link` (variants: `.ui.link.arrow-link`, `.ui.button`, `.ui.group-button`)
- **CSS:** [`library/css/components/link.css`](library/css/components/link.css)
- **Script:** [`library/javascript/components/link.js`](library/javascript/components/link.js)
- **Gallery:** [`test/components/link.html`](test/components/link.html)
- **Contains:** Button (inside `.ui.group-button`); otherwise leaf element

### List
- **Main class:** `.ui.list` (variant: `.ui.list.list-bluebg`)
- **CSS:** [`library/css/components/list.css`](library/css/components/list.css)
- **Script:** [`library/javascript/components/list.js`](library/javascript/components/list.js)
- **Gallery:** [`test/components/list.html`](test/components/list.html)
- **Contains:** List items (`.listItem`)

### Bulleted List
- **Main class:** `.ui.bulleted-list`
- **CSS:** [`library/css/components/bulleted-list.css`](library/css/components/bulleted-list.css)
- **Script:** [`library/javascript/components/bulleted-list.js`](library/javascript/components/bulleted-list.js)
- **Gallery:** [`test/components/bulleted-list.html`](test/components/bulleted-list.html)
- **Contains:** List items (`.listItem`)

### Numbered List
- **Main class:** `.ui.numbered-list`
- **CSS:** [`library/css/components/numbered-list.css`](library/css/components/numbered-list.css)
- **Script:** [`library/javascript/components/numbered-list.js`](library/javascript/components/numbered-list.js)
- **Gallery:** [`test/components/numbered-list.html`](test/components/numbered-list.html)
- **Contains:** List items (`.listItem`)


### Nested Vertical List
- **Main class:** `.ui.faculty-vertical-list`
- **CSS:** [`library/css/components/nested-vertical-list.css`](library/css/components/nested-vertical-list.css)
- **Script:** [`library/javascript/components/nested-vertical-list.js`](library/javascript/components/nested-vertical-list.js), [`library/javascript/components/table.js`](library/javascript/components/table.js)
- **Gallery:** [`test/components/nested-vertical-list.html`](test/components/nested-vertical-list.html)
- **Contains:** Section navigation items and nested tables/panels (used on faculty profile pages)

### Publication List
- **Main class:** `.ui.publication-list`
- **CSS:** [`library/css/components/publication-list.css`](library/css/components/publication-list.css)
- **Script:** [`library/javascript/components/publication-list.js`](library/javascript/components/publication-list.js)
- **Gallery:** [`test/components/publication-list.html`](test/components/publication-list.html)
- **Contains:** List items (`.listItem` / `.publicationListItem`)

### Project List
- **Main class:** `.ui.project-list` (a `<ul>` with `role="list"`)
- **CSS:** [`library/css/components/project-list.css`](library/css/components/project-list.css)
- **Gallery:** [`test/components/project-list.html`](test/components/project-list.html)
- **Contains:** ProjectItem (`li.projectItem`) -> Meta (`.meta`, `.period`), Title (`h3.title`, `.department`), People (`.people`), Description (`.description`), Links (`.links`, optional)

### Table
- **Main class:** `.ui.table` (wrapper: `.ui.table-container`)
- **CSS:** [`library/css/components/table.css`](library/css/components/table.css)
- **Script:** [`library/javascript/components/table.js`](library/javascript/components/table.js)
- **Gallery:** [`test/components/table.html`](test/components/table.html)
- **Contains:** Table Row (`.ui.table-row`) -> Table Head Cell (`.ui.table-head`), Table Value Cell (`.ui.table-value`)

### Title Bar
- **Main class:** `.ui.title-bar`
- **CSS:** [`library/css/components/title-bar.css`](library/css/components/title-bar.css)
- **Script:** None
- **Gallery:** [`test/components/title-bar.html`](test/components/title-bar.html)
- **Contains:** Typography text, optional link

### Page Title Box
- **Main class:** `.ui.title-box`
- **CSS:** [`library/css/components/page-title-box.css`](library/css/components/page-title-box.css)
- **Script:** None
- **Gallery:** [`test/components/page-title-box.html`](test/components/page-title-box.html)
- **Contains:** Breadcrumbs, section heading

### Bread Crumbs
- **Main class:** `.ui.breadcrumb`
- **CSS:** [`library/css/components/bread-crumbs.css`](library/css/components/bread-crumbs.css)
- **Script:** [`library/javascript/components/breadcrumb.js`](library/javascript/components/breadcrumb.js)
- **Gallery:** [`test/components/bread-crumbs.html`](test/components/bread-crumbs.html)
- **Contains:** Breadcrumb links (`.ui.link`)

---

## Interactive

### Normal Accordion
- **Main class:** `.ui.accordion`
- **CSS:** [`library/css/components/normal-accordion.css`](library/css/components/normal-accordion.css)
- **Script:** [`library/javascript/components/accordion.js`](library/javascript/components/accordion.js)
- **Gallery:** [`test/components/normal-accordion.html`](test/components/normal-accordion.html)
- **Contains:** `.category` -> `.item` -> Typography text, Fluid Image, `.content`

### Image Accordion
- **Main class:** `.ui.image-accordion`
- **CSS:** [`library/css/components/image-accordion.css`](library/css/components/image-accordion.css)
- **Script:** [`library/javascript/components/accordion.js`](library/javascript/components/accordion.js)
- **Gallery:** [`test/components/image-accordion.html`](test/components/image-accordion.html)
- **Contains:** `.item` -> Typography text, Fluid Image, `.content`

### Tabs
- **Main class:** `.ui.tabs-container`
- **CSS:** [`library/css/components/tabs.css`](library/css/components/tabs.css)
- **Script:** [`library/javascript/components/tabs.js`](library/javascript/components/tabs.js)
- **Gallery:** [`test/components/tabs.html`](test/components/tabs.html)
- **Contains:** Tab strip and `.tab` -> `.content`

### Slider
- **Main class:** `.ui.slider`
- **CSS:** [`library/css/components/slider.css`](library/css/components/slider.css)
- **Script:** [`library/javascript/components/slider.js`](library/javascript/components/slider.js)
- **Gallery:** [`test/components/slider.html`](test/components/slider.html)
- **Contains:** Cards

### Carousel
- **Main class:** `.ui.carousel`
- **CSS:** [`library/css/components/carousel.css`](library/css/components/carousel.css)
- **Script:** [`library/javascript/components/carousel.js`](library/javascript/components/carousel.js)
- **Gallery:** [`test/components/carousel.html`](test/components/carousel.html)
- **Contains:** Fluid Image (`.ui.image.fluid`)

### Gallery
- **Main class:** `.ui.gallery`
- **CSS:** [`library/css/components/gallery.css`](library/css/components/gallery.css)
- **Script:** None
- **Gallery:** [`test/components/gallery.html`](test/components/gallery.html)
- **Contains:** Fluid Image (`.ui.image.fluid`)

### Floating Button
- **Main class:** `.ui.floating-btn`
- **CSS:** [`library/css/components/floating-button.css`](library/css/components/floating-button.css)
- **Script:** [`library/javascript/components/floating-button.js`](library/javascript/components/floating-button.js)
- **Gallery:** [`test/components/floating-button.html`](test/components/floating-button.html)
- **Contains:** Image

---

## Images and icons

### Image
- **Main class:** `.ui.image` (variant: `.ui.image.fluid`)
- **CSS:** [`library/css/components/image.css`](library/css/components/image.css)
- **Script:** [`library/javascript/components/image.js`](library/javascript/components/image.js)
- **Gallery:** [`test/components/image.html`](test/components/image.html)
- **Contains:** Leaf image element

### Social Icon
- **Main class:** `.ui.social-icon` (wrapper: `.ui.social`)
- **CSS:** [`library/css/components/social-icon.css`](library/css/components/social-icon.css)
- **Script:** [`library/javascript/components/social-icon.js`](library/javascript/components/social-icon.js)
- **Gallery:** [`test/components/social-icon.html`](test/components/social-icon.html)
- **Contains:** Leaf social link icon

---

## Headers, menus and footers

### Header
- **Main class:** `.ui.header`
- **CSS:** [`library/css/components/header.css`](library/css/components/header.css)
- **Script:** [`library/javascript/components/header.js`](library/javascript/components/header.js), [`library/javascript/components/color_change.js`](library/javascript/components/color_change.js), [`library/javascript/components/search.js`](library/javascript/components/search.js)
- **Gallery:** [`test/components/header.html`](test/components/header.html)
- **Contains:** Institute/department/centre/school header fragment, utility bar, Menu

### Menu
- **Main class:** `.menuContainer`
- **CSS:** [`library/css/components/menu.css`](library/css/components/menu.css)
- **Script:** [`library/javascript/components/menu.js`](library/javascript/components/menu.js)
- **Gallery:** [`test/components/menu.html`](test/components/menu.html)
- **Contains:** Navigation menu items (`.menuItem`)

### Footer
- **Main class:** Site footer fragment ([`library/html/footer.html`](library/html/footer.html))
- **CSS:** [`library/css/components/footer.css`](library/css/components/footer.css)
- **Script:** None
- **Gallery:** [`test/components/footer.html`](test/components/footer.html)
- **Contains:** Institute contact details, quick links, social icons
