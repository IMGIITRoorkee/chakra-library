function activateCarousel(carousel) {
  var slideIndex = 1
  var slides = carousel.querySelectorAll('.ui.image')
  var parentContainer = carousel.parentElement
  // GOT TO REMOVE PADDING AND MARGIN FROM FULL WIDTH CONTAINER MANUALLY
  // HERE! Don't change
  parentContainer.className = ''
  var matchMediaFn = (typeof window !== 'undefined' && window.matchMedia) || (typeof matchMedia === 'function' ? matchMedia : null)
  var motionQuery = matchMediaFn ? matchMediaFn('(prefers-reduced-motion: reduce)') : { matches: false }
  var prefersReducedMotion = Boolean(motionQuery.matches)
  var userPaused = prefersReducedMotion
  var isHovered = false
  var hasFocus = false
  var timerId = null
  var pauseButton = null
  var PAUSE_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor"></rect><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor"></rect></svg>'
  var PLAY_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><polygon points="4,2 14,8 4,14" fill="currentColor"></polygon></svg>'

  generateNavigator()
  generateDots(slides.length)
  showSlides(slideIndex)
  generateNumber(slides)

  function updatePauseButton() {
    if (!pauseButton) return
    var paused = userPaused || isHovered || hasFocus
    pauseButton.setAttribute('aria-label', userPaused ? 'Play carousel' : 'Pause carousel')
    pauseButton.innerHTML = userPaused ? PLAY_ICON : PAUSE_ICON
    pauseButton.classList.toggle('is-paused', paused)
  }

  function stopAutoPlay() {
    if (timerId !== null) {
      clearInterval(timerId)
      timerId = null
    }
  }

  function startAutoPlay() {
    stopAutoPlay()
    if (userPaused || isHovered || hasFocus || slides.length < 2) return
    timerId = setInterval(function () {
      plusSlides(1)
    }, 4000)
  }

  function syncAutoPlay() {
    updatePauseButton()
    if (userPaused || isHovered || hasFocus) stopAutoPlay()
    else startAutoPlay()
  }

  function bindActionKey(el, fn) {
    el.setAttribute('role', 'button')
    el.setAttribute('tabindex', '0')
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        fn()
      }
    })
  }

  // This function adds the navigator arrows to the carousel
  function generateNavigator() {
    var flexbox = document.createElement('div')
    flexbox.classList.add('ui')
    flexbox.classList.add('flexbox')
    var prevArrow = document.createElement('img')
    prevArrow.setAttribute('data-icon', 'carouselleft')
    prevArrow.setAttribute('aria-label', 'Previous slide')
    prevArrow.className = 'ui icon prev'
    prevArrow.onclick = function () {
      plusSlides(-1)
      startAutoPlay()
    }
    bindActionKey(prevArrow, function () {
      plusSlides(-1)
      startAutoPlay()
    })
    // prevArrow.innerHTML = '&#10094;'
    flexbox.appendChild(prevArrow)

    var nextArrow = document.createElement('img')
    nextArrow.className = 'ui icon next'
    nextArrow.setAttribute('data-icon', 'carouselright')
    nextArrow.setAttribute('aria-label', 'Next slide')
    nextArrow.onclick = function () {
      plusSlides(1)
      startAutoPlay()
    }
    bindActionKey(nextArrow, function () {
      plusSlides(1)
      startAutoPlay()
    })
    // nextArrow.innerHTML = '&#10095;'
    flexbox.appendChild(nextArrow)

    carousel.appendChild(flexbox)
  }

  function generateDots(count) {
    var dotContainer = document.createElement('div')
    dotContainer.classList.add('dot-container')
    carousel.appendChild(dotContainer)

    pauseButton = document.createElement('button')
    pauseButton.type = 'button'
    pauseButton.className = 'carousel-pause'
    pauseButton.addEventListener('click', function (e) {
      e.stopPropagation()
      userPaused = !userPaused
      if (!userPaused) hasFocus = false
      syncAutoPlay()
    })
    dotContainer.appendChild(pauseButton)

    for (var i = 1; i <= count; i++) {
      var ele = document.createElement('span')
      ele.classList.add('dot')
      dotContainer.appendChild(ele)
      var bgDiv = document.createElement('div')
      bgDiv.classList.add('bg-image')
      bgDiv.style.backgroundImage =
        "url('" + slides[i - 1].querySelector('img').src + "')"
      slides[i - 1].appendChild(bgDiv)
    }
    var dots = carousel.querySelectorAll('.dot')
    dots.forEach((span, index) => {
      span.addEventListener('click', () => {
        currentSlide(index + 1)
        startAutoPlay()
      })
    })
  }

  function generateNumber(slides) {
    for (var i = 0; i < slides.length; i++) {
      var ele = document.createElement('div')
      ele.classList.add('numbertext')
      ele.innerHTML = `${i + 1}/${slides.length}`
      slides[i].appendChild(ele)
    }
  }

  function plusSlides(n) {
    showSlides((slideIndex += n))
  }

  function currentSlide(n) {
    showSlides((slideIndex = n))
  }

  function showSlides(n) {
    var i
    var dots = carousel.querySelectorAll('.dot')
    if (n > slides.length) {
      slideIndex = 1
    } else if (n < 1) {
      slideIndex = slides.length
    } else {
      slideIndex = n
    }
    for (i = 0; i < slides.length; i++) {
      slides[i].style.display = 'none'
    }
    for (i = 0; i < dots.length; i++) {
      dots[i].classList.remove('active')
    }
    if (slides[slideIndex - 1]) slides[slideIndex - 1].style.display = 'contents'
    if (dots[slideIndex - 1]) dots[slideIndex - 1].classList.add('active')
  }

  carousel.addEventListener('mouseenter', function () {
    isHovered = true
    syncAutoPlay()
  })
  carousel.addEventListener('mouseleave', function () {
    isHovered = false
    syncAutoPlay()
  })
  carousel.addEventListener('focusin', function (e) {
    if (e.target === pauseButton) return
    // Focus from a mouse click must not keep autoplay paused after the pointer leaves.
    hasFocus = e.target.matches(':focus-visible')
    syncAutoPlay()
  })
  carousel.addEventListener('focusout', function (e) {
    if (e.relatedTarget && carousel.contains(e.relatedTarget)) return
    hasFocus = false
    syncAutoPlay()
  })

  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', function (e) {
      prefersReducedMotion = Boolean(e.matches)
      userPaused = prefersReducedMotion
      syncAutoPlay()
    })
  }

  syncAutoPlay()
}

var carousels = document.querySelectorAll('.ui.carousel')
carousels.forEach((carousel) => activateCarousel(carousel))
var fluidImageContainers = document.querySelectorAll('.ui.image.fluid')
fluidImageContainers.forEach((element) => {
  let fluidImage = element.querySelector('img[contentlink]')
  if (!fluidImage) return
  let fluidImageLink = fluidImage.getAttribute('contentlink')
  if (fluidImageLink != '') {
    fluidImage.addEventListener('click', (e) => {
      openContentLink(fluidImageLink)
    })
  }
})
