(function () {
    var page = location.pathname.split('/').pop() || 'index.html';

    var links = [
        ['about.html', 'About Us'],
        ['sermons.html', 'Sermons'],
        ['give.html', 'Give'],
        ['events.html', 'Events'],
        ['contact.html', 'Contact Us'],
    ];

    function menuItems(markActive) {
        return links.map(function (l) {
            var cls = markActive && page === l[0] ? ' class="active" ' : '';
            return '<li><a href="' + l[0] + '"' + cls + '>' + l[1] + '</a></li>';
        }).join('');
        }
    
class SiteNav extends HTMLElement {
    connectedCallback() {
        this.innerHTML =
            '<nav class="top-nav" id="navbar">' +
              '<div class="nav-logo"><a href="index.html"><img src="favicon.png" alt="Sound of the Trumpet logo"></a></div>' +
              '<ul>' + menuItems(true) + '</ul>' +
            '</nav>';
    }
}

class SiteFooter extends HTMLElement {
    connectedCallback() {
        this.innerHTML =
          '<footer>' +
            '<div class="footer-container">' +
              '<div class="footer-column">' +
                '<h3>Sound of the Trumpet Global Ministry</h3>' +
                '<p><i class="fas fa-map-marker-alt"></i> Kikuyu, Kenya</p>' +
                '<p><i class="fas fa-phone"></i> 020 353 6189</p>' +
                '<p><i class="fas fa-envelope"></i> Soundofthetrumpet@gmail.com</p>' +
              '</div>' +
              '<div class="footer-column">' +
                '<h3>Quick Links</h3>' +
                '<ul>' + menuItems(false) + '</ul>' +
            '</div>' +
            '<div class="footer-column">' +
                '<h3>Service Times</h3>' +
                '<p><strong>Sunday Service:</strong> 9:00 AM \u2013 12:45 PM</p>' +
                '<p><strong>Sunday School:</strong> 10:00 AM \u2013 11:30 AM</p>' +
                '<p><strong>Office Hours:</strong><br>Tuesdays &amp; Fridays<br>9:00 AM \u2013 5:00 PM</p>' +
            '</div>' +
            '<div class="footer-column">' +
              '<h3>Connect With Us</h3>' +
              '<div class="footer-social">' +
                '<a href="https://www.facebook.com/Oracle.prophecy" target="_blank" rel="noopener" aria-label="Facebook"><i class="fab fa-facebook-f"></i></a>' +
                '<a href="https://www.instagram.com/sot_church/" target="_blank" rel="noopener" aria-label="Instagram"><i class="fab fa-instagram"></i></a>' +
                '<a href="https://www.youtube.com/@soundofthetrumpetglobalmin9400" target="_blank" rel="noopener" aria-label="YouTube"><i class="fab fa-youtube"></i></a>' +
                '<a href="https://www.tiktok.com/@sotchurch" target="_blank" rel="noopener" aria-label="TikTok"><i class="fab fa-tiktok"></i></a>' +
            '</div>' +
        '</div>' +
    '</div>' +
    '<div class="copyright">' +
      '<div class="gold-line"></div>' +
      '<p>&copy; ' + new Date().getFullYear() + ' Sound of the Trumpet Global Ministry. All rights reserved.</p>' +
     '</div>' +
    '</footer>';
    }
}

customElements.define('site-nav', SiteNav);
customElements.define('site-footer', SiteFooter);

function updateNav() {
    var nav = document.getElementById('navbar');
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 50);
}
window.addEventListener('scroll', updateNav);
window.addEventListener('DOMContentLoaded', updateNav);
})();
