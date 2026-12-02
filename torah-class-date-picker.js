(function () {
  'use strict';

  var page = document.getElementById('torah-v2');
  var frame = document.getElementById('torah-native-form');
  if (!page || !frame) return;

  var dateFormat = new Intl.DateTimeFormat('en-CA', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  });

  function installDatePicker() {
    var doc = frame.contentDocument;
    if (!doc || doc.getElementById('torah-class-dates')) return;

    var form = doc.getElementById('7537433');
    var attendance = doc.getElementById('id_4');
    var notes = doc.getElementById('input_8');
    var notesRow = doc.getElementById('id_8');
    if (!form || !attendance || !notes || !notesRow || notes.form !== form) return;

    var hasNativePicker = Array.from(form.querySelectorAll('.form-line')).some(function (row) {
      var label = row.querySelector('.form-label-left, .form-label-top');
      return label && /class dates/i.test(label.textContent) &&
        row.querySelectorAll('input[type="checkbox"]').length > 1;
    });
    if (hasNativePicker) return;

    var dates = Array.from(page.querySelectorAll('#season time[datetime]'), function (time) {
      return time.getAttribute('datetime');
    }).filter(function (value) {
      return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
    });
    if (!dates.length) return;

    var row = doc.createElement('li');
    row.id = 'torah-class-dates';
    row.className = 'form-line';
    var fieldset = doc.createElement('fieldset');
    var legend = doc.createElement('legend');
    legend.textContent = 'Which classes will you join?';
    var hint = doc.createElement('p');
    hint.id = 'torah-class-dates-hint';
    hint.textContent = 'Select as many dates as you like.';
    fieldset.setAttribute('aria-describedby', hint.id);
    var options = doc.createElement('div');
    options.className = 'torah-class-date-options';

    dates.forEach(function (date) {
      var option = doc.createElement('label');
      var checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = date;
      var label = doc.createElement('span');
      label.textContent = dateFormat.format(new Date(date + 'T12:00:00Z'));
      option.append(checkbox, label);
      options.append(option);
    });

    fieldset.append(legend, hint, options);
    row.append(fieldset);
    attendance.after(row);

    // ChabadOne keeps this native field in the submission even when dedication is off.
    // Keep the original field name and let the attendee edit only their dedication message.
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
      var chosen = Array.from(options.querySelectorAll('input:checked'), function (choice) {
        return dateFormat.format(new Date(choice.value + 'T12:00:00Z'));
      });
      var classDates = chosen.length ? 'Class dates: ' + chosen.join(' | ') : '';
      notes.value = [message.value, classDates].filter(Boolean).join('\n\n');
    }

    options.addEventListener('change', syncNotes);
    message.addEventListener('input', syncNotes);
    form.addEventListener('submit', syncNotes, true);
    form.addEventListener('reset', function () { setTimeout(syncNotes, 0); });
    syncNotes();

    var style = doc.createElement('style');
    style.textContent = [
      '#torah-class-dates fieldset{border:0;margin:0;padding:0;min-inline-size:0}',
      '#torah-class-dates legend{color:#292824;font-size:16px;font-weight:700;padding:0}',
      '#torah-class-dates-hint{color:#5d5a53;font-size:14px;margin:3px 0 10px}',
      '#torah-class-dates .torah-class-date-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:7px}',
      '#torah-class-dates label{display:flex;align-items:center;gap:8px;min-height:42px;padding:6px 10px;border:1px solid #ded8ce;border-radius:6px;color:#292824;cursor:pointer;box-sizing:border-box;font-size:14px}',
      '#torah-class-dates label:has(:checked){background:#f4eee4;border-color:#8e7960}',
      '#torah-class-dates input{flex:none;appearance:auto;width:16px;height:16px;margin:0;accent-color:#504230}',
      '#torah-class-dates input:focus-visible{outline:2px solid #504230;outline-offset:3px}'
    ].join('\n');
    doc.head.append(style);
  }

  frame.addEventListener('load', installDatePicker);
  installDatePicker();
})();
