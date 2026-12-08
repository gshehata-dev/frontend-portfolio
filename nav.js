// Mobile navigation toggle.
// One script for every language: the two labels come from the page itself,
// data-open-label and data-close-label on the button, so nothing here is English.
(function () {
  var toggle = document.getElementById('menu-toggle') || document.querySelector('[class$="-toggle"]');
  var nav = toggle && document.getElementById(toggle.getAttribute('aria-controls'));
  if (!toggle || !nav) return;

  var openLabel = toggle.getAttribute('data-open-label') || toggle.getAttribute('aria-label') || 'Open menu';
  var closeLabel = toggle.getAttribute('data-close-label') || openLabel;

  function setState(open) {
    nav.classList.toggle('is-open', open);
    toggle.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? closeLabel : openLabel);
  }

  toggle.addEventListener('click', function () {
    setState(!nav.classList.contains('is-open'));
  });

  // Close the menu after choosing a link on small screens
  nav.addEventListener('click', function (event) {
    if (event.target.tagName === 'A' && nav.classList.contains('is-open')) {
      setState(false);
    }
  });
})();
