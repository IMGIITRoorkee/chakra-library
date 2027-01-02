var src = "https://cmsredesign.channeli.in/";
const rightArrow = src + "library/assets/icons/carouselright.svg";
const leftArrow = src + "library/assets/icons/carouselleft.svg";

// Hash function
function makeHash(length) {
  let result = "";
  const characters =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const charactersLength = characters.length;
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
  }
  return result;
}

const intervalIDs = {};
const sliderMap = {};
const sliderHeights = {};
const sliderAutoState = {};
const SLIDER_PAUSE_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor"></rect><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor"></rect></svg>';
const SLIDER_PLAY_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><polygon points="4,2 14,8 4,14" fill="currentColor"></polygon></svg>';
const sliderMatchMedia = (typeof window !== "undefined" && window.matchMedia) || (typeof matchMedia === "function" ? matchMedia : null);
const sliderMotionQuery = sliderMatchMedia
  ? sliderMatchMedia("(prefers-reduced-motion: reduce)")
  : { matches: false };

const updateSliderPauseButton = (sliderHash) => {
  const state = sliderAutoState[sliderHash];
  if (!state || !state.button) return;
  const paused = state.userPaused || state.isHovered || state.hasFocus;
  state.button.setAttribute("aria-label", state.userPaused ? "Play slider" : "Pause slider");
  state.button.innerHTML = state.userPaused ? SLIDER_PLAY_ICON : SLIDER_PAUSE_ICON;
  state.button.classList.toggle("is-paused", paused);
};

const stopAutoSlide = (sliderHash) => {
  if (intervalIDs[sliderHash]) {
    clearInterval(intervalIDs[sliderHash]);
    intervalIDs[sliderHash] = null;
  }
};

const calculateMaxSliderHeight = (sliderHash) => {
  const sliderElement = document.getElementById(sliderHash);
  if (!sliderElement) return 0;

  const container = sliderElement.getElementsByClassName("container")[0];
  if (!container) return 0;

  const cards = Array.from(container.children);
  if (cards.length === 0) return 0;

  let maxHeight = 0;

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card) continue;

    // Release flex stretch constraint to measure real intrinsic height
    const originalAlign = card.style.alignSelf;
    card.style.alignSelf = "flex-start";

    const cardHeight = card.scrollHeight || card.offsetHeight || 0;

    card.style.alignSelf = originalAlign;

    if (cardHeight === 0) {
      continue;
    }

    const computedStyles = window.getComputedStyle(card);
    const marginTop = parseFloat(computedStyles.marginTop) || 0;
    const marginBottom = parseFloat(computedStyles.marginBottom) || 0;

    maxHeight = Math.max(maxHeight, cardHeight + marginTop + marginBottom);
  }

  return maxHeight || 200;
};

const setFixedSliderHeight = (sliderHash) => {
  const sliderElement = document.getElementById(sliderHash);
  if (!sliderElement) return;

  const outer = sliderElement.querySelector(".outer-container");
  const container = sliderElement.getElementsByClassName("container")[0];

  // 1. Temporarily clear previously forced inline heights to allow exact CSS measurement
  if (outer) outer.style.height = "";
  if (container) {
    Array.from(container.children).forEach((card) => {
      card.style.height = "";
      card.style.minHeight = "";
    });
  }

  const maxHeight = calculateMaxSliderHeight(sliderHash);

  const appliedHeight = Math.ceil(maxHeight + 16);

  if (!outer) return;

  outer.style.transition = "none";
  outer.style.height = appliedHeight + "px";

  sliderHeights[sliderHash] = appliedHeight;

  if (container) {
    Array.from(container.children).forEach((card) => {
      card.style.height = appliedHeight + "px";
      card.style.minHeight = appliedHeight + "px";
      card.style.removeProperty("align-items");
      card.style.removeProperty("justify-content");
    });
  }
};

const sliderAnimatingMap = {};

const ANIMATION_DURATION_MS = 550;
const ANIMATION_EASING = "cubic-bezier(0.22, 0.61, 0.36, 1)";

const reorderSlides = (sliderHash, numCards, isLeft) => {
  if (sliderAnimatingMap[sliderHash]) return;

  const sliderElement = document.getElementById(sliderHash);
  if (!sliderElement) return;
  const container = sliderElement.getElementsByClassName("container")[0];
  if (!container) return;
  const cards = container.children;
  const totalNumberOfCards = cards.length;

  if (numCards < 1 || totalNumberOfCards <= numCards) return;

  sliderAnimatingMap[sliderHash] = true;

  const parentRect = container.getBoundingClientRect();
  const firstCardRect = cards[0].getBoundingClientRect();
  const leftOffset = firstCardRect.left - parentRect.left;

  const computedStyles = window.getComputedStyle(cards[0]);
  const marginX = (parseFloat(computedStyles.marginLeft) || 0) + (parseFloat(computedStyles.marginRight) || 0);

  let pxGap = 0;
  if (numCards > 1 && cards[1]) {
    pxGap = cards[1].getBoundingClientRect().left - firstCardRect.right;
  } else {
    pxGap = marginX > 0 ? marginX : 40;
  }

  const originalLayout = {
    justifyContent: container.style.justifyContent,
    gap: container.style.gap,
    paddingLeft: container.style.paddingLeft
  };

  // Convert to fixed linear strip so reorder doesn't trigger flex redistribution
  container.style.justifyContent = "flex-start";
  container.style.gap = pxGap + "px";
  container.style.paddingLeft = leftOffset + "px";

  const uniformWidth = cards[0].offsetWidth;

  const cardStates = new Map();
  for (let i = 0; i < cards.length; i++) {
    cardStates.set(cards[i], {
      marginLeft: cards[i].style.marginLeft,
      marginRight: cards[i].style.marginRight,
      flexShrink: cards[i].style.flexShrink,
      width: cards[i].style.width
    });
    cards[i].style.marginLeft = "0px";
    cards[i].style.marginRight = "0px";
    cards[i].style.flexShrink = "0";
    cards[i].style.width = uniformWidth + "px";
  }

  const shiftDistance = uniformWidth + pxGap;

  if (isLeft) {
    const lastCard = cards[totalNumberOfCards - 1];
    lastCard.style.display = lastCard.classList.contains("image-description-card") ? "flex" : "block";
    container.insertBefore(lastCard, container.firstChild);

    container.style.transition = "none";
    container.style.transform = `translateX(-${shiftDistance}px)`;
  } else {
    if (cards[numCards]) {
      cards[numCards].style.display = cards[numCards].classList.contains("image-description-card") ? "flex" : "block";
    }
    container.style.transition = "none";
    container.style.transform = "translateX(0px)";
  }

  void container.offsetHeight;

  container.style.transition = `transform ${ANIMATION_DURATION_MS}ms ${ANIMATION_EASING}`;
  container.style.transform = isLeft
    ? "translateX(0px)"
    : `translateX(-${shiftDistance}px)`;

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    container.removeEventListener("transitionend", onTransitionEnd);
    clearTimeout(safetyTimer);

    container.style.transition = "none";

    container.style.justifyContent = originalLayout.justifyContent;
    container.style.gap = originalLayout.gap;
    container.style.paddingLeft = originalLayout.paddingLeft;

    for (let i = 0; i < cards.length; i++) {
      const state = cardStates.get(cards[i]);
      if (!state) continue;
      cards[i].style.marginLeft = state.marginLeft;
      cards[i].style.marginRight = state.marginRight;
      cards[i].style.flexShrink = state.flexShrink;
      cards[i].style.width = state.width;
    }

    if (isLeft) {
      if (totalNumberOfCards > numCards) {
        cards[numCards].style.display = "none";
      }
    } else {
      const firstChild = cards[0];
      if (totalNumberOfCards > numCards) {
        firstChild.style.display = "none";
      }
      container.appendChild(firstChild);
    }

    container.style.transform = "translateX(0px)";
    sliderAnimatingMap[sliderHash] = false;
  };

  const onTransitionEnd = (e) => {
    if (e.target !== container || e.propertyName !== "transform") return;
    cleanup();
  };
  container.addEventListener("transitionend", onTransitionEnd);
  // Safety net in case transitionend doesn't fire (tab backgrounded, transform interrupted, etc.)
  const safetyTimer = setTimeout(cleanup, ANIMATION_DURATION_MS + 80);
};

const renderSlides = (hash, numberOfCards) => {
  const sliderElement = document.getElementById(hash);
  const container = sliderElement.getElementsByClassName("container")[0];
  const cards = container.children;

  for (let i = 0; i < cards.length; ++i) {
    if (i < numberOfCards) {
      if (cards[i].classList.contains("image-description-card")) {
        cards[i].style.display = "flex";
      } else {
        cards[i].style.display = "block";
      }
    } else {
      cards[i].style.display = "none";
    }
  }
};

const numberOfCardsToDisplay = (sliderHash) => {
  const sliderElement = document.getElementById(sliderHash);
  const container = sliderElement.getElementsByClassName("container")[0];
  if (container.children.length === 0) return 0;

  const card = container.firstElementChild;
  
  // Break flex-squish trap by measuring an unconstrained clone
  const clone = card.cloneNode(true);
  clone.style.visibility = 'hidden';
  clone.style.display = card.classList.contains("image-description-card") ? "flex" : "block";
  clone.style.flexShrink = '0';
  
  container.appendChild(clone);
  
  const pristineWidth = clone.offsetWidth;
  const computedStyles = window.getComputedStyle(clone);
  const marginX = (parseFloat(computedStyles.marginLeft) || 0) + (parseFloat(computedStyles.marginRight) || 0);
  const totalCardWidth = pristineWidth + marginX;
  
  container.removeChild(clone);

  const leftArrow = sliderElement.querySelector('.left-arrow-container');
  const rightArrow = sliderElement.querySelector('.right-arrow-container');
  let px = (leftArrow ? leftArrow.offsetWidth : 0) + (rightArrow ? rightArrow.offsetWidth : 0);
  
  if (px === 0) {
    const vw = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
    px = Math.max(88, Math.ceil((vw * 10) / 100));
  }
  
  const availableWidth = sliderElement.clientWidth - px;

  const numberOfCards = totalCardWidth > 0 ? Math.floor(availableWidth / totalCardWidth) : 1;
  return numberOfCards > 1 ? numberOfCards : 1;
};

const AUTO_SLIDE_INTERVAL_MS = 5000;

const startAutoSlide = (sliderHash, numCards) => {
  clearInterval(intervalIDs[sliderHash]);
  intervalIDs[sliderHash] = setInterval(() => {
    reorderSlides(sliderHash, numCards, false);
  }, AUTO_SLIDE_INTERVAL_MS);
};

const syncSliderAutoSlide = (sliderHash) => {
  updateSliderPauseButton(sliderHash);
  const state = sliderAutoState[sliderHash];
  if (!state || state.userPaused || state.isHovered || state.hasFocus) {
    stopAutoSlide(sliderHash);
  } else {
    startAutoSlide(sliderHash, sliderMap[sliderHash]);
  }
};

const layoutSlider = (hash) => {
  renderSlides(hash, sliderMap[hash]);
  sliderMap[hash] = numberOfCardsToDisplay(hash);
  renderSlides(hash, sliderMap[hash]);
  setFixedSliderHeight(hash);
};

// Late images and web fonts resize cards; wait out a running slide so its inline widths are restored.
const relayoutSlider = (hash) => {
  if (sliderAnimatingMap[hash]) {
    setTimeout(() => relayoutSlider(hash), ANIMATION_DURATION_MS);
    return;
  }
  layoutSlider(hash);
  if (intervalIDs[hash]) startAutoSlide(hash, sliderMap[hash]);
};

const initSliders = () => {
  const sliders = document.querySelectorAll(".ui.slider");

  for (let i = 0; i < sliders.length; ++i) {
    const hash = makeHash(10);
    sliders[i].id = hash;
    sliderMap[hash] = 1;

    const outerContainer = document.createElement("div");
    outerContainer.className = "outer-container";

    const container = document.createElement("div");
    container.className = "container";

    let card = sliders[i].firstChild;
    while (card) {
      container.appendChild(card);
      card = sliders[i].firstChild;
    }

    const leftArrowContainer = document.createElement("div");
    leftArrowContainer.className = "left-arrow-container";

    const leftArrowElement = document.createElement("img");
    leftArrowElement.className = "arrow";
    leftArrowElement.setAttribute("src", leftArrow);
    leftArrowContainer.appendChild(leftArrowElement);

    const rightArrowContainer = document.createElement("div");
    rightArrowContainer.className = "right-arrow-container";

    const rightArrowElement = document.createElement("img");
    rightArrowElement.className = "arrow";
    rightArrowElement.setAttribute("src", rightArrow);
    rightArrowContainer.appendChild(rightArrowElement);

    const pauseButton = document.createElement("button");
    pauseButton.type = "button";
    pauseButton.className = "slider-pause";
    sliderAutoState[hash] = {
      userPaused: Boolean(sliderMotionQuery.matches),
      isHovered: false,
      hasFocus: false,
      button: pauseButton,
    };

    const bindSliderArrow = (arrowEl, label, isLeft) => {
      arrowEl.setAttribute("role", "button");
      arrowEl.setAttribute("tabindex", "0");
      arrowEl.setAttribute("aria-label", label);
      const trigger = (e) => {
        e.stopPropagation();
        e.preventDefault();
        reorderSlides(hash, sliderMap[hash], isLeft);
        syncSliderAutoSlide(hash);
      };
      arrowEl.addEventListener("click", trigger);
      arrowEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") trigger(e);
      });
    };

    outerContainer.appendChild(container);
    sliders[i].appendChild(leftArrowContainer);
    sliders[i].appendChild(outerContainer);
    sliders[i].appendChild(rightArrowContainer);
    sliders[i].appendChild(pauseButton);

    bindSliderArrow(leftArrowElement, "Previous cards", true);
    bindSliderArrow(rightArrowElement, "Next cards", false);

    pauseButton.addEventListener("click", (e) => {
      e.stopPropagation();
      sliderAutoState[hash].userPaused = !sliderAutoState[hash].userPaused;
      if (!sliderAutoState[hash].userPaused) sliderAutoState[hash].hasFocus = false;
      syncSliderAutoSlide(hash);
    });

    sliders[i].addEventListener("mouseenter", () => {
      sliderAutoState[hash].isHovered = true;
      syncSliderAutoSlide(hash);
    });
    sliders[i].addEventListener("mouseleave", () => {
      sliderAutoState[hash].isHovered = false;
      syncSliderAutoSlide(hash);
    });
    sliders[i].addEventListener("focusin", (e) => {
      if (e.target === pauseButton) return;
      // Focus from a mouse click must not keep autoplay paused after the pointer leaves.
      sliderAutoState[hash].hasFocus = e.target.matches(":focus-visible");
      syncSliderAutoSlide(hash);
    });
    sliders[i].addEventListener("focusout", (e) => {
      if (e.relatedTarget && sliders[i].contains(e.relatedTarget)) return;
      sliderAutoState[hash].hasFocus = false;
      syncSliderAutoSlide(hash);
    });

    container.querySelectorAll("img").forEach((image) => {
      if (!image.complete) image.addEventListener("load", () => relayoutSlider(hash));
    });

    layoutSlider(hash);
    syncSliderAutoSlide(hash);
  }

  if (sliderMotionQuery.addEventListener) {
    sliderMotionQuery.addEventListener("change", (e) => {
      const reduced = Boolean(e.matches);
      for (const hash of Object.keys(sliderAutoState)) {
        sliderAutoState[hash].userPaused = reduced;
        syncSliderAutoSlide(hash);
      }
    });
  }

  document.fonts.ready.then(() => Object.keys(sliderMap).forEach(relayoutSlider));
};

// Waiting for window load leaves the cards unlaid until every image on the page has downloaded.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initSliders);
} else {
  initSliders();
}

window.addEventListener("beforeunload", function () {
  Object.values(intervalIDs).forEach((id) => clearInterval(id));
});

var observer = new MutationObserver(function (mutations) {
  mutations.forEach(function (mutationRecord) {
    // Only sliders that initSliders has built: this can fire before DOMContentLoaded.
    for (const hash of Object.keys(sliderMap)) {
      sliderMap[hash] = numberOfCardsToDisplay(hash);
      renderSlides(hash, sliderMap[hash]);

      if (!sliderHeights[hash]) {
        setFixedSliderHeight(hash);
      }
    }
  });
});

var elements = document.querySelectorAll(".content");
elements.forEach((element) =>
  observer.observe(element, { attributes: true, attributeFilter: ["style"] })
);

window.addEventListener("resize", () => {
  for (const hash of Object.keys(sliderMap)) {
    sliderMap[hash] = numberOfCardsToDisplay(hash);
    renderSlides(hash, sliderMap[hash]);

    setFixedSliderHeight(hash);
  }
});
