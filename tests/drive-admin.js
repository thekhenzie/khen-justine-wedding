// Clicks through admin.html and writes the outcome into the page title.
(function () {
  var asked = [];
  window.confirm = function (m) { asked.push(m); return true; };
  function wait(test, what) {
    return new Promise(function (done, fail) {
      var tries = 0;
      (function look() {
        if (test()) return done();
        if (++tries > 200) return fail(new Error('Timed out: ' + what));
        setTimeout(look, 10);
      })();
    });
  }
  function idle() { return wait(function () { return !panel.disabled && !/…$/.test($('notice').textContent); }, 'idle'); }
  function check(ok, what) { if (!ok) throw new Error(what + ' | notice: ' + $('notice').textContent); }
  function box(label) { return document.querySelector('[aria-label="' + label + '"]'); }
  function totals() { return ['invited', 'sent', 'yes', 'no', 'waiting'].map(function (t) { return $('total-' + t).textContent; }).join(); }
  function choose(select, v) { select.value = v; select.dispatchEvent(new Event('change')); }

  wait(function () { return guests.length; }, 'first load').then(function () {
    check(totals() === '7,1,1,1,5', 'first totals ' + totals());
    check(!document.querySelector('#list b'), 'name was treated as HTML');
    check(box('Invitation sent to Peña Family').indeterminate, 'partly sent group');
    check(document.querySelectorAll('.flag').length === 3, 'flags');
    box('Invitation sent to Peña Family').click();
    return idle();
  }).then(function () {
    check(totals() === '7,3,1,1,5', 'group sent ' + totals());
    choose(box('RSVP for Ben Peña'), 'NO');
    check(panel.disabled, 'controls locked while saving');
    return idle();
  }).then(function () {
    check(totals() === '7,3,1,2,4', 'rsvp by hand ' + totals());
    box('Select Carl Reyes Jr.').click();
    $('search').value = 'tess'; $('search').dispatchEvent(new Event('input'));
    box('Select Tess <b>Bold</b>').click();
    check(/^2 selected/.test($('pick-names').textContent), 'selection kept while searching');
    $('search').value = ''; $('search').dispatchEvent(new Event('input'));
    $('pick-group').click();
    $('group-label').value = 'Reyes';
    $('group-form').querySelector('button').click();
    return idle();
  }).then(function () {
    check(box('Invitation sent to Reyes') && !$('group-dialog').open && $('pick-bar').hidden, 'grouped');
    document.querySelectorAll('[aria-label="Select Same Name"]')[0].click();
    $('pick-group').click();
    $('group-label').value = 'reyes';
    $('group-form').querySelector('button').click();
    return wait(function () { return asked.length; }, 'join question').then(idle);
  }).then(function () {
    check(/already an invitation called "Reyes"/.test(asked[0]), 'join question');
    check(guests.filter(function (g) { return g.invitation === 'Reyes'; }).length === 3, 'joined');
    $('add-btn').click();
    $('guest-name').value = 'New Person';
    $('guest-form').querySelector('button').click();
    return idle();
  }).then(function () {
    check(totals().split(',')[0] === '8' && !$('guest-dialog').open, 'added');
    box('Edit New Person').click();
    $('guest-remove').click();
    return idle();
  }).then(function () {
    check(totals().split(',')[0] === '7' && asked.length === 2, 'removed');
    guests[0].name = 'Old Name'; render(); // as if the sheet changed meanwhile
    box('Invitation sent to Old Name').click();
    return wait(function () { return /nothing was saved/.test($('notice').textContent); }, 'stale notice');
  }).then(function () {
    check(guests[0].name === 'Ana Peña' && guests[0].sent, 'stale reload');
    document.title = 'PASS';
  }).catch(function (err) { document.title = 'FAIL ' + err.message; });
})();
