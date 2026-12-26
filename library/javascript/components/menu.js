let mq = window.matchMedia("(max-width: 1024px)");

let special_node_list = document.querySelectorAll(
  ".menuContainer div.flexbox>.menuItem>a"
);
let menu_containers_list = document.querySelectorAll(
  "div.flexbox>.menuItem>ul"
);
let menu_container_items = document.querySelectorAll(
  "div.flexbox>.menuItem>ul div"
);
let menu_parent_nodes_ul = document.querySelectorAll(
  "div.flexbox>.menuItem>ul div>ul"
);
menu_parent_nodes_ul.forEach((element) => {
  element.parentElement.classList.add("menuParentNode");
});
let nav = document.querySelector(".menuContainer div.flexbox");
let active_parent_node = null;
let active_sp_index = null;
let controller = new AbortController();
performChange(mq);

let menuNodes = document.querySelectorAll(".ui.flexbox>.menuItem");
menuNodes.forEach((node) => {
  let textLink = node.querySelector(".ui.intro-text");
  if (textLink && textLink.textContent.includes("More")) {
    node.classList.add("more");
  }
});

function handleSpClick(element, index) {
  if (active_sp_index !== null) {
    const prev_sp_element = special_node_list[active_sp_index];
    if (prev_sp_element.nextElementSibling) {
      prev_sp_element.nextElementSibling.classList.remove("visible");
    }
    prev_sp_element.classList.remove("activeParentNode");
  }
  active_sp_index = index;
  if (element.nextElementSibling) {
    element.nextElementSibling.classList.add("visible");
  }
  element.classList.add("activeParentNode");
  menu_parent_nodes_ul.forEach((ele) => {
    ele.classList.remove("parentVisible");
  });
  menu_container_items.forEach((ele) => {
    ele.classList.remove("activeParentNode");
  });
  updateExpanded();
}

function updateExpanded() {
  menu_containers_list.forEach((ele) => {
    ele.previousElementSibling?.setAttribute(
      "aria-expanded",
      ele.classList.contains("visible")
    );
  });
  menu_parent_nodes_ul.forEach((ele) => {
    ele.previousElementSibling?.setAttribute(
      "aria-expanded",
      ele.classList.contains("parentVisible")
    );
  });
}

// Open a nested menu to the right, or to the left when it would leave the screen.
// No gap is left on either side: crossing one closes the whole menu.
function placeNestedMenu(parent) {
  const nested = parent.childNodes[3];
  const right = parent.getBoundingClientRect().right + nested.offsetWidth;
  const overflows = right > document.documentElement.clientWidth;
  nested.style.left = overflows ? "-100%" : "100%";
}

function closeNestedMenu() {
  if (active_parent_node !== null) {
    active_parent_node.childNodes[3].classList.remove("parentVisible");
    active_parent_node.classList.remove("activeParentNode");
    active_parent_node.childNodes[1].childNodes[1].childNodes[3].classList.remove(
      "activeParentNode"
    );
    active_parent_node = null;
  }
  updateExpanded();
}

function menuContainerCallBack(element, index) {
  closeNestedMenu();
  if (element.classList.contains("menuParentNode")) {
    element.childNodes[1].childNodes[1].childNodes[3].classList.add(
      "activeParentNode"
    );
    active_parent_node = element;
    placeNestedMenu(element);
    element.childNodes[3].classList.add("parentVisible");
    element.classList.add("activeParentNode");
    updateExpanded();
  }
}
function navCallBack() {
  // Closing a submenu that holds keyboard focus would drop that focus.
  if (!nav.querySelector("ul a:focus-visible")) {
    flushClasses();
  }
}

function focusOutCallBack(e) {
  // A click on a gap in the menu also blurs the link, but the mouse is still using the menu.
  const usingMouse = e.relatedTarget === null && nav.matches(":hover");
  if (!nav.contains(e.relatedTarget) && !usingMouse) {
    flushClasses();
  }
}

function keyDownCallBack(e) {
  const link = e.target.closest(".menuItem > a");
  if (!link) return;
  const own = link.nextElementSibling;
  const expanded = link.getAttribute("aria-expanded") === "true";
  if (e.key === "ArrowDown" && own && !expanded) {
    e.preventDefault();
    const index = Array.from(special_node_list).indexOf(link);
    if (index === -1) {
      menuContainerCallBack(link.parentElement);
    } else {
      handleSpClick(link, index);
    }
  } else if (e.key === "Escape") {
    const open = expanded ? own : link.closest(".menuItem > ul");
    if (!open) return;
    // Focusing the trigger opens its submenu, so close it afterwards.
    open.previousElementSibling.focus();
    if (open.classList.contains("visible")) {
      flushClasses();
    } else {
      closeNestedMenu();
    }
  }
}

function clickCallBack(element, index) {
  if (element.classList[1] === "menuParentNode") {
    element.childNodes[1].childNodes[1].childNodes[3].classList.toggle(
      "activeParentNode"
    );
    element.childNodes[3].classList.toggle("parentVisible");
    element.classList.toggle("activeParentNode");
    updateExpanded();
  }
}

function flushEvents() {
  controller.abort();
  controller = new AbortController();
}

function flushClasses() {
  menu_containers_list.forEach((ele) => {
    ele.classList.remove("visible");
  });
  menu_parent_nodes_ul.forEach((ele) => {
    ele.classList.remove("parentVisible");
  });
  menu_container_items.forEach((ele) => {
    ele.classList.remove("activeParentNode");
  });
  special_node_list.forEach((ele) => {
    ele.classList.remove("activeParentNode");
  });
  updateExpanded();
}

function performChange(mq) {
  if (!nav) return;
  flushClasses();
  flushEvents();
  const signal = controller.signal;
  if (mq.matches === false) {
    nav.style.display = "";
    ["mouseover", "focusin"].forEach((type) => {
      special_node_list.forEach((element, index) => {
        element.addEventListener(
          type,
          handleSpClick.bind(null, element, index),
          { signal }
        );
      });

      menu_container_items.forEach((element, index) => {
        element.addEventListener(
          type,
          menuContainerCallBack.bind(null, element, index),
          { signal }
        );
      });
    });

    nav.addEventListener("mouseleave", navCallBack, { signal });
    nav.addEventListener("focusout", focusOutCallBack, { signal });
    nav.addEventListener("keydown", keyDownCallBack, { signal });
  } else {
    nav.style.display = "none";
    nav.classList.remove("navbarVisible");

    let hamburger = document.getElementById("hamBurger");
    let open = false;

    let anchors = document.querySelectorAll("a");
    anchors.forEach((el) => {
      if (
        el.hasChildNodes() &&
        el.firstElementChild &&
        el.firstElementChild.firstElementChild !== null
      ) {
        let clicked = false;
        el.addEventListener(
          "click",
          function (e) {
            if (!clicked) {
              clicked = true;
              clearTimeout(id);
              var id = setTimeout(function () {
                clicked = false;
              }, 500);
              e.preventDefault();
            }
          },
          { signal }
        );
      }
    });
    hamburger?.addEventListener("click", (e) => {
      nav.style.display = "";
      if (open === false) {
        open = true;
        nav.classList.add("navbarVisible");
      } else {
        nav.classList.remove("navbarVisible");
        open = false;
      }
      flushClasses();
    }, { signal });
    special_node_list.forEach((element, index) => {
      element.addEventListener(
        "click",
        handleSpClick.bind(null, element, index),
        { signal }
      );
    });
    menu_container_items.forEach((element, index) => {
      element.addEventListener(
        "click",
        clickCallBack.bind(null, element, index),
        { signal }
      );
    });
  }
}

mq.addEventListener("change", () => {
  performChange(mq);
});
