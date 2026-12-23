// Giving page: "Copy" buttons and the M-Pesa prompt (STK Push) form.
(function () {
    // ---------- Copy buttons ----------
    function copyText(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
      }
      return new Promise(function (resolve, reject) {
        var box = document.createElement('textarea');
        box.value = text;
        box.style.position = 'fixed';
        box.style.opacity = '0';
        document.body.appendChild(box);
        box.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(box);
        ok ? resolve() : reject();
      });
    }
  
    document.querySelectorAll('[data-copy]').forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'copy-btn';
      button.textContent = 'Copy';
      button.setAttribute('aria-label', 'Copy ' + item.getAttribute('data-copy'));
  
      button.addEventListener('click', function () {
        copyText(item.getAttribute('data-copy')).then(function () {
          button.textContent = 'Copied!';
          setTimeout(function () { button.textContent = 'Copy'; }, 2000);
        }, function () {
          button.textContent = 'Copy failed';
          setTimeout(function () { button.textContent = 'Copy'; }, 2000);
        });
      });
  
      item.appendChild(button);
    });
  
    // ---------- M-Pesa prompt (STK Push) ----------
    var stkBox = document.getElementById('stkBox');
    var stkForm = document.getElementById('stkForm');
    var status = document.getElementById('stkStatus');
    if (!stkBox || !stkForm || !status) return;
  
    var pageLoaded = Date.now();
    var button = stkForm.querySelector('button[type="submit"]');
  
    function say(text, color) {
      status.textContent = text;
      status.style.color = color || '#4b0082';
    }
  
    // Only show the form when online giving has been switched on at the server.
    fetch('give-api.php?action=available')
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.available) { stkBox.hidden = false; } })
      .catch(function () {});
  
    function poll(id, tries) {
      fetch('give-api.php?action=status&id=' + encodeURIComponent(id))
        .then(function (r) { return r.json(); })
        .then(function (s) {
          if (s.status === 'success') {
            say('Thank you! Your transaction of KES ' + Number(s.amount).toLocaleString() + ' was received. M-Pesa receipt: ' + s.receipt + '. God bless you.', '#1a7f37');
            stkForm.reset();
            button.disabled = false;
          } else if (s.status === 'failed') {
            say((s.message || 'The payment was not completed.') + ' You can try again.', '#b42318');
            button.disabled = false;
          } else if (tries < 25) {
            setTimeout(function () { poll(id, tries + 1); }, 3000);
          } else {
            say('We have not received a confirmation yet. If M-Pesa sent you a confirmation SMS, your gift reached us. Thank you!', '#4b0082');
            button.disabled = false;
          }
        })
        .catch(function () {
          if (tries < 25) { setTimeout(function () { poll(id, tries + 1); }, 3000); }
          else { button.disabled = false; }
        });
    }
  
    stkForm.addEventListener('submit', function (e) {
      e.preventDefault();
      button.disabled = true;
      say('Sending the M-Pesa prompt to your phone...');
  
      var data = new FormData(stkForm);
      data.append('elapsed', Date.now() - pageLoaded);
  
      fetch(stkForm.getAttribute('action'), { method: 'POST', body: data })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (result) {
          if (result.ok && result.id) {
            say(result.message || 'Check your phone and enter your M-Pesa PIN.');
            poll(result.id, 0);
          } else {
            say(result.message || 'Sorry, something went wrong. Please try again, or use the Till Number below.', '#b42318');
            button.disabled = false;
          }
        })
        .catch(function () {
          say('Sorry, we could not connect. Please check your internet and try again.', '#b42318');
          button.disabled = false;
        });
    });
  })();