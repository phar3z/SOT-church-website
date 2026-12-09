// Builds the event cards and sermon cards from site-data.js
(function () {
  var HOME_EVENT_LIMIT = 3;   // how many events the homepage shows

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function parseDate(str) {
    var p = str.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2], 23, 59, 59);
  }

  function videoEmbed(s) {
    var allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    if (s.facebookUrl) {
      return '<iframe src="https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(s.facebookUrl) + '&amp;show_text=false&amp;width=560" title="' + esc(s.title) + '" loading="lazy" allow="' + allow + '" allowfullscreen></iframe>';
    }
    var start = s.start ? '?start=' + Number(s.start) : '';
    return '<iframe src="https://www.youtube.com/embed/' + esc(s.youtubeId) + start + '" title="' + esc(s.title) + '" loading="lazy" allow="' + allow + '" allowfullscreen></iframe>';
  }

  // Upcoming events: dated events that have not passed, plus events with no date.
  function getUpcoming() {
    if (typeof EVENTS === 'undefined') return [];
    var now = new Date();
    var list = EVENTS.filter(function (e) {
      return !e.date || parseDate(e.endDate || e.date) >= now;
    });
    list.sort(function (a, b) {
      if (a.date && b.date) return parseDate(a.date) - parseDate(b.date);
      if (a.date) return -1;
      if (b.date) return 1;
      return 0;
    });
    return list;
  }

  function whenText(e) {
    if (e.dateText) return e.dateText;
    if (!e.date) return '';
    var start = parseDate(e.date);
    var full = { day: 'numeric', month: 'long', year: 'numeric' };
    if (!e.endDate || e.endDate === e.date) return start.toLocaleDateString('en-GB', full);
    var end = parseDate(e.endDate);
    if (start.getFullYear() !== end.getFullYear()) {
      return start.toLocaleDateString('en-GB', full) + ' \u2013 ' + end.toLocaleDateString('en-GB', full);
    }
    if (start.getMonth() !== end.getMonth()) {
      return start.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) + ' \u2013 ' + end.toLocaleDateString('en-GB', full);
    }
    return start.getDate() + ' \u2013 ' + end.toLocaleDateString('en-GB', full);
  }

  var noEvents = '<p style="text-align:center;width:100%;">No upcoming events right now. Please check back soon.</p>';

  // ---------- Events page ----------
  var eventsGrid = document.getElementById('events-grid');
  if (eventsGrid) {
    var upcoming = getUpcoming();

    if (upcoming.length === 0) {
      eventsGrid.innerHTML = noEvents;
    } else {
      eventsGrid.innerHTML = upcoming.map(function (e) {
        var when = whenText(e);
        var button = '';
        if (e.poster) {
          button = '<button class="view-details-btn" data-poster="' + esc(e.image) + '">See Poster</button>';
        } else if (e.buttonText) {
          button = '<button class="view-details-btn" data-toast="' + esc(e.buttonMessage || '') + '">' + esc(e.buttonText) + '</button>';
        }
        return '' +
          '<div class="event-card">' +
            '<img loading="lazy" decoding="async" src="' + esc(e.image) + '" alt="' + esc(e.title) + '" class="event-image">' +
            (e.tag ? '<span class="event-tag">' + esc(e.tag) + '</span>' : '') +
            '<div class="event-content">' +
              '<h3 class="event-title">' + esc(e.title) + '</h3>' +
              '<div class="event-details">' +
                (when ? '<p><i class="far fa-calendar-alt"></i> ' + esc(when) + '</p>' : '') +
                (e.time ? '<p><i class="far fa-clock"></i> ' + esc(e.time) + '</p>' : '') +
                (e.place ? '<p><i class="fas fa-map-marker-alt"></i> ' + esc(e.place) + '</p>' : '') +
              '</div>' +
              (e.description ? '<p class="event-description">' + esc(e.description) + '</p>' : '') +
              '<div class="event-actions">' + button +
                '<button class="reminder-btn" data-toast="Reminder set for ' + esc(e.title) + '!"><i class="far fa-bell"></i></button>' +
              '</div>' +
            '</div>' +
          '</div>';
      }).join('');

      eventsGrid.addEventListener('click', function (ev) {
        var b = ev.target.closest('button');
        if (!b) return;
        if (b.dataset.poster) openModal(b.dataset.poster);
        else if (b.dataset.toast) showToast(b.dataset.toast);
      });
    }
  }

  // ---------- Homepage events ----------
  var homeEvents = document.getElementById('home-events');
  if (homeEvents) {
    var next = getUpcoming().slice(0, HOME_EVENT_LIMIT);

    if (next.length === 0) {
      homeEvents.innerHTML = noEvents;
    } else {
      homeEvents.innerHTML = next.map(function (e) {
        var line = e.summary || [whenText(e), e.time].filter(Boolean).join(' \u00B7 ');
        var action = e.poster ? 'data-poster="' + esc(e.image) + '"' : 'data-link="events.html"';
        return '' +
          '<div class="event-card">' +
            '<img loading="lazy" decoding="async" src="' + esc(e.image) + '" alt="' + esc(e.title) + '" class="event-image">' +
            '<div class="event-content">' +
              '<div>' +
                '<h3 class="event-title">' + esc(e.title) + '</h3>' +
                '<p class="event-details">' + esc(line) + '</p>' +
              '</div>' +
              '<button class="see-event-btn" ' + action + '>View Details</button>' +
            '</div>' +
          '</div>';
      }).join('');

      homeEvents.addEventListener('click', function (ev) {
        var b = ev.target.closest('button');
        if (!b) return;
        if (b.dataset.poster) openModal(b.dataset.poster);
        else if (b.dataset.link) window.location.href = b.dataset.link;
      });
    }
  }

  // ---------- Sermons page ----------
  var sermonGrid = document.getElementById('sermon-grid');
  var featuredBox = document.getElementById('featured-sermon');
  if ((sermonGrid || featuredBox) && typeof SERMONS !== 'undefined') {
    var sermons = SERMONS.slice().sort(function (a, b) {
      return parseDate(b.date) - parseDate(a.date);
    });

    // The featured sermon is the one marked featured: true, otherwise the newest.
    var featured = null;
    for (var i = 0; i < sermons.length; i++) {
      if (sermons[i].featured) { featured = sermons[i]; break; }
    }
    if (!featured && sermons.length) featured = sermons[0];

    if (featuredBox) {
      if (!featured) {
        featuredBox.style.display = 'none';
      } else {
        var watchLink = featured.facebookUrl || ('https://www.youtube.com/watch?v=' + featured.youtubeId);
        var watchText = featured.facebookUrl ? 'Watch on Facebook' : 'Watch on YouTube';
        featuredBox.innerHTML =
          '<div class="featured-container">' +
            '<div class="featured-video">' + videoEmbed(featured) + '</div>' +
            '<div class="featured-content">' +
              '<span class="featured-label">' + (featured.featured ? 'Featured Sermon' : 'Latest Sermon') + '</span>' +
              '<h2 class="featured-title">' + esc(featured.title) + '</h2>' +
              '<p class="featured-description">' + esc(featured.description) + '</p>' +
              '<a href="' + esc(watchLink) + '" target="_blank" rel="noopener" class="featured-btn">' + watchText + '</a>' +
            '</div>' +
          '</div>';
      }
    }

    if (sermonGrid) {
      var list = sermons.filter(function (s) { return s !== featured; });
      if (list.length === 0) {
        sermonGrid.innerHTML = '<p style="text-align:center;width:100%;">More sermons coming soon.</p>';
      } else {
        sermonGrid.innerHTML = list.map(function (s) {
          var when = parseDate(s.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
          var tags = (s.tags || []).map(function (t) {
            return '<span class="sermon-tag">' + esc(t) + '</span>';
          }).join('');
          return '' +
            '<div class="sermon-card">' +
              '<div class="sermon-video">' +
                videoEmbed(s) +
              '</div>' +
              '<div class="sermon-content">' +
                '<h3 class="sermon-title">' + esc(s.title) + '</h3>' +
                '<div class="sermon-meta">' +
                  '<span><i class="fas fa-calendar-alt"></i> ' + esc(when) + '</span>' +
                  '<span><i class="fas fa-user"></i> ' + esc(s.speaker) + '</span>' +
                '</div>' +
                '<p class="sermon-description">' + esc(s.description) + '</p>' +
                '<div class="sermon-tags">' + tags + '</div>' +
              '</div>' +
            '</div>';
        }).join('');
      }
    }
  }
})();