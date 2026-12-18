// Sends the contact and prayer forms without leaving the page.
(function () {
    var pageLoaded = Date.now();
  
    function setup(form) {
      if (!form) return;
      var button = form.querySelector('button[type="submit"]');
      var status = document.createElement('p');
      status.setAttribute('role', 'status');
      status.style.cssText = 'margin-top:15px;font-weight:bold;';
      button.insertAdjacentElement('afterend', status);
  
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        status.style.color = '#4B0082';
        status.textContent = 'Sending...';
        button.disabled = true;
  
        var data = new FormData(form);
        data.append('elapsed', Date.now() - pageLoaded);
  
        fetch(form.getAttribute('action'), {
          method: 'POST',
          body: data,
          headers: { 'Accept': 'application/json' }
        })
          .then(function (response) {
            return response.json().catch(function () { return {}; });
          })
          .then(function (result) {
            if (result.ok) {
              form.reset();
              status.style.color = '#1a7f37';
              status.textContent = result.message || 'Thank you! Your message has been sent.';
              var modal = document.getElementById('prayerModal');
              if (modal && modal.contains(form)) {
                setTimeout(function () {
                  modal.style.display = 'none';
                  document.body.style.overflow = '';
                  status.textContent = '';
                }, 4000);
              }
            } else {
              status.style.color = '#b42318';
              status.textContent = result.message || 'Sorry, something went wrong. Please try again or call us on 020 353 6189.';
            }
          })
          .catch(function () {
            status.style.color = '#b42318';
            status.textContent = 'Sorry, something went wrong. Please check your connection or call us on 020 353 6189.';
          })
          .then(function () {
            button.disabled = false;
          });
      });
    }
  
    setup(document.getElementById('contactForm'));
    setup(document.getElementById('prayerForm'));
  })();