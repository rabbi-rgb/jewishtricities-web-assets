(function () {
  'use strict';

  var page = document.getElementById('torah-v2');
  var frame = document.getElementById('torah-native-form');
  if (!page || !frame) return;

  var months = Array.from(page.querySelectorAll('[data-month]'));
  var lessons = Array.from(page.querySelectorAll('[data-lesson]'), function (row) {
    var time = row.querySelector('time');
    return {
      row: row,
      date: time && time.getAttribute('datetime'),
      title: row.querySelector('h3').textContent.trim(),
      description: row.querySelector('.class-subtitle'),
      image: row.querySelector('.class-thumb img')
    };
  }).filter(function (lesson) {
    return /^\d{4}-\d{2}-\d{2}$/.test(lesson.date) && !Number.isNaN(Date.parse(lesson.date));
  }).sort(function (first, second) {
    return first.date.localeCompare(second.date);
  });

  var vancouverClock = new Intl.DateTimeFormat('en-CA', {
    // Southern British Columbia uses UTC-7 year-round starting in 2026.
    // Use the fixed offset for visitors whose browser timezone data predates that change.
    timeZone: 'Etc/GMT+7', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  var nextDateFormat = new Intl.DateTimeFormat('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC'
  });
  var signupDateFormat = new Intl.DateTimeFormat('en-CA', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  });
  var classEndInMinutes = 20 * 60 + 30;
  var nextCard = page.querySelector('[data-next-lesson]');
  var nextTime = nextCard.querySelector('time');
  var nextTitle = nextCard.querySelector('h2');
  var nextDescription = nextCard.querySelector('.next-description');
  var nextArtwork = nextCard.querySelector('.next-art');
  var nextImage = nextArtwork.querySelector('img');
  var registerLink = page.querySelector('[data-register-link]');
  var registration = page.querySelector('#registration-view');
  var registrationClosed = page.querySelector('[data-registration-closed]');
  var noUpcoming = page.querySelector('[data-no-upcoming]');
  var breakNotice = page.querySelector('[data-break-until]');
  var picker = null;
  var lastAvailability = null;

  function dateObject(isoDate) {
    return new Date(isoDate + 'T12:00:00Z');
  }

  function vancouverToday(now) {
    var parts = Object.fromEntries(vancouverClock.formatToParts(now).map(function (part) {
      return [part.type, part.value];
    }));
    return {
      date: parts.year + '-' + parts.month + '-' + parts.day,
      minutes: Number(parts.hour) * 60 + Number(parts.minute)
    };
  }

  function isUpcoming(lesson, local) {
    return lesson.date > local.date ||
      (lesson.date === local.date && local.minutes < classEndInMinutes);
  }

  function updateSchedule() {
    var now = vancouverToday(new Date());
    var upcoming = lessons.filter(function (lesson) { return isUpcoming(lesson, now); });
    var showBreak = breakNotice && now.date < breakNotice.dataset.breakUntil;
    var availability = upcoming.map(function (lesson) { return lesson.date; }).join(',') + '|' + showBreak;
    if (availability === lastAvailability) return;
    lastAvailability = availability;

    var availableDates = new Set(upcoming.map(function (lesson) { return lesson.date; }));
    lessons.forEach(function (lesson) {
      var hidden = !availableDates.has(lesson.date);
      lesson.row.hidden = hidden;
      lesson.row.classList.toggle('is-featured-lesson', lesson === upcoming[0]);
    });
    months.forEach(function (month) {
      month.hidden = !month.querySelector('[data-lesson]:not([hidden])');
    });
    if (breakNotice) breakNotice.hidden = !showBreak;

    var next = upcoming[0];
    nextCard.hidden = !next;
    registerLink.hidden = !next;
    registration.hidden = !next;
    registrationClosed.hidden = !!next;
    noUpcoming.hidden = !!next;
    page.classList.toggle('has-no-upcoming', !next);
    if (next) {
      nextTime.dateTime = next.date;
      nextTime.textContent = nextDateFormat.format(dateObject(next.date));
      nextTitle.textContent = next.title;
      nextDescription.textContent = next.description ? next.description.textContent.trim() : 'Topic coming soon.';
      nextDescription.hidden = false;
      nextArtwork.hidden = !next.image;
      if (next.image) {
        nextImage.src = next.image.getAttribute('src');
        nextImage.alt = next.image.alt;
      }
    }
    if (picker) picker.updateDates();
  }

  function streamlineForm(doc) {
    var title = doc.querySelector('.form-html .reg-title');
    if (title) title.textContent = 'Choose your dates';
    var introduction = doc.querySelectorAll('.form-html .reg-intro');
    if (introduction[0]) {
      introduction[0].textContent = 'Pick as many as you like. Address and Zoom details are provided after registering.';
    }
    if (introduction[1]) introduction[1].hidden = true;
    var kicker = doc.querySelector('.form-html .reg-kicker');
    if (kicker) kicker.hidden = true;

    var submit = doc.querySelector('button#input_2[type="submit"]');
    if (submit) submit.textContent = 'Save my seat';
  }

  function installPicker() {
    var doc = frame.contentDocument;
    if (!doc || doc.getElementById('torah-class-dates')) return;
    picker = null;

    var form = doc.getElementById('7537433');
    var attendance = doc.getElementById('id_4');
    var notes = doc.getElementById('input_8');
    var notesRow = doc.getElementById('id_8');
    if (!form || !attendance || !notes || !notesRow || notes.form !== form) return;
    streamlineForm(doc);

    var row = doc.createElement('li');
    row.id = 'torah-class-dates';
    row.className = 'form-line';
    var fieldset = doc.createElement('fieldset');
    var legend = doc.createElement('legend');
    legend.textContent = 'Class dates';
    var options = doc.createElement('div');
    options.className = 'torah-class-date-options';
    var choices = lessons.map(function (lesson) {
      var label = doc.createElement('label');
      var checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = lesson.date;
      var text = doc.createElement('span');
      text.textContent = signupDateFormat.format(dateObject(lesson.date));
      label.append(checkbox, text);
      options.append(label);
      return { lesson: lesson, label: label, checkbox: checkbox };
    });
    fieldset.append(legend, options);
    row.append(fieldset);
    attendance.after(row);

    // Keep the native notes field for submission and give the visitor a separate dedication editor.
    var message = notes.cloneNode(false);
    message.id = 'torah-dedication-message';
    message.removeAttribute('name');
    message.value = notes.value;
    var notesLabel = notesRow.querySelector('label[for="input_8"]');
    if (notesLabel) notesLabel.htmlFor = message.id;
    else message.setAttribute('aria-label', 'Dedication message and preferred class date');
    notes.hidden = true;
    notes.style.setProperty('display', 'none', 'important');
    notes.after(message);

    function syncNotes() {
      var selected = choices.filter(function (choice) {
        return choice.checkbox.checked && !choice.checkbox.disabled;
      }).map(function (choice) {
        return signupDateFormat.format(dateObject(choice.lesson.date));
      });
      var dateNote = selected.length ? 'Class dates: ' + selected.join(' | ') : '';
      notes.value = [message.value, dateNote].filter(Boolean).join('\n\n');
    }

    function updateDates() {
      choices.forEach(function (choice) {
        var expired = choice.lesson.row.hidden;
        choice.label.hidden = expired;
        choice.checkbox.disabled = expired;
        if (expired) choice.checkbox.checked = false;
      });
      syncNotes();
    }

    options.addEventListener('change', syncNotes);
    message.addEventListener('input', syncNotes);
    form.addEventListener('submit', syncNotes, true);
    form.addEventListener('reset', function () { setTimeout(updateDates, 0); });
    picker = { updateDates: updateDates };

    var style = doc.createElement('style');
    style.textContent = [
      '.form-html [hidden],#torah-class-dates [hidden]{display:none!important}',
      '#torah-class-dates fieldset{border:0;margin:0;padding:0;min-inline-size:0}',
      '#torah-class-dates legend{color:#292824;font-size:15px;font-weight:700;padding:0;margin-bottom:6px}',
      '#torah-class-dates .torah-class-date-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:7px}',
      '#torah-class-dates label{display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 10px;border:1px solid #ded8ce;border-radius:6px;color:#292824;cursor:pointer;box-sizing:border-box;font-size:14px}',
      '#torah-class-dates label:has(:checked){background:#f4e9ec;border-color:#60303b}',
      '#torah-class-dates input{flex:none;appearance:auto;width:16px;height:16px;margin:0;accent-color:#60303b}',
      '#torah-class-dates input:focus-visible{outline:2px solid #60303b;outline-offset:3px}',
      '.cco_templatelates_content #id_5{border-top:1px solid #ded8ce!important;margin-top:10px!important}'
    ].join('\n');
    doc.head.append(style);
    updateDates();
  }

  updateSchedule();
  frame.addEventListener('load', installPicker);
  installPicker();
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) updateSchedule();
  });
  setInterval(updateSchedule, 30000);
})();
