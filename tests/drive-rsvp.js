// Clicks through the RSVP form in index.html and writes the outcome into the page title.
(function () {
  function $(id) { return document.getElementById(id); }
  function wait(test, what) {
    return new Promise(function (done, fail) {
      var tries = 0;
      (function look() {
        if (test()) return done();
        if (++tries > 200) return fail(new Error('Timed out: ' + what + ' | ' + $('rsvp-status').textContent));
        setTimeout(look, 10);
      })();
    });
  }
  function check(ok, what) { if (!ok) throw new Error(what); }
  function find(name) { $('r-name').value = name; $('rsvp-find-btn').click(); }
  function says(text) { return function () { return $('rsvp-status').textContent.indexOf(text) !== -1; }; }
  function confirming() { return $('rsvp-confirm').style.display === '' && $('rsvp-seat-list').children.length; }
  function toggles() { return Array.from(document.querySelectorAll('.seat-toggle-input')); }

  find('nobody here');
  wait(says('couldn’t find that name'), 'not found').then(function () {
    find('same name');
    return wait(says('More than one invitation'), 'ambiguous');
  }).then(function () {
    find('ana pena');
    return wait(confirming, 'found');
  }).then(function () {
    check($('rsvp-seat-count').textContent === '3', 'seat count');
    toggles()[2].click();
    document.querySelectorAll('.seat-name-input')[1].value = 'Benjamin Peña';
    $('rsvp-confirm-btn').click();
    return wait(function () { return $('rsvp-thanks').classList.contains('show'); }, 'thanks');
  }).then(function () {
    return fetch('/cells').then(function (r) { return r.json(); });
  }).then(function (cells) {
    check([18, 19, 20].map(function (r) { return cells[r][10]; }).join() === 'YES,YES,NO', 'sheet answers');
    check(cells[19][2] === 'Ben Peña' && cells[19][12] === 'Benjamin Peña', 'changed name');
    $('rsvp-back-btn').click();
    find('Peña Family');
    return wait(confirming, 'found again');
  }).then(function () {
    check(toggles().map(function (t) { return t.checked; }).join() === 'true,true,false', 'saved answers shown');
    check(document.querySelectorAll('.seat-name-input')[1].value === 'Benjamin Peña', 'saved name shown');
    $('rsvp-back-btn').click();
    find('lia pena');
    return wait(confirming, 'found by another name on the invitation');
  }).then(function () {
    check(toggles().map(function (t) { return t.disabled; }).join() === 'true,true,false', 'only their own switch works');
    check($('rsvp-confirm-sub').textContent.indexOf('Ana Peña can reply for everyone') !== -1, 'says who the main guest is');
    toggles()[2].click();
    $('rsvp-confirm-btn').click();
    return wait(function () { return $('rsvp-thanks').classList.contains('show'); }, 'thanks again');
  }).then(function () {
    return fetch('/cells').then(function (r) { return r.json(); });
  }).then(function (cells) {
    check([18, 19, 20].map(function (r) { return cells[r][10]; }).join() === 'YES,YES,YES', 'only their own answer changed');
    document.title = 'PASS';
  }).catch(function (err) { document.title = 'FAIL ' + err.message; });
})();
