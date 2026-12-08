// Builds the event cards and sermon cards from site-data.js
(function () {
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
      return '<iframe src="https://www.youtube.com/embed/' + esc(s.youtubeId) + '" title="' + esc(s.title) + '" loading="lazy" allow="' + allow + '" allowfullscreen></iframe>';
    }
  
    // ---------- Events page ----------
    var eventsGrid = document.getElementById('events-grid');
    if (eventsGrid && typeof EVENTS !== 'undefined') {
      var now = new Date();
      var upcoming = EVENTS.filter(function (e) {
        return !e.date || parseDate(e.date) >= now;
      });
      upcoming.sort(function (a, b) {
        if (a.date && b.date) return parseDate(a.date) - parseDate(b.date);
        if (a.date) return -1;
        if (b.date) return 1;
        return 0;
      });
  
      if (upcoming.length === 0) {
        eventsGrid.innerHTML = '<p style="text-align:center;width:100%;">No upcoming events right now. Please check back soon.</p>';
      } else {
        eventsGrid.innerHTML = upcoming.map(function (e) {
          var when = e.dateText || parseDate(e.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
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
                  '<p><i class="far fa-calendar-alt"></i> ' + esc(when) + '</p>' +
                  '<p><i class="far fa-clock"></i> ' + esc(e.time) + '</p>' +
                  '<p><i class="fas fa-map-marker-alt"></i> ' + esc(e.place) + '</p>' +
                '</div>' +
                '<p class="event-description">' + esc(e.description) + '</p>' +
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
  
    // ---------- Sermons page ----------
    var sermonGrid = document.getElementById('sermon-grid');
    if (sermonGrid && typeof SERMONS !== 'undefined') {
      var list = SERMONS.slice().sort(function (a, b) {
        return parseDate(b.date) - parseDate(a.date);
      });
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
  })();