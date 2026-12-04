// Telugu Song Timeline: music-app choice + card redirect. No server needed:
// the card links live in songs.js, the player's app choice lives on their phone.
(function () {
  var APPS = [
    { id: "spotify", name: "Spotify", color: "#1ed760" },
    { id: "youtube_music", name: "YouTube Music", color: "#ff0033" },
    { id: "jiosaavn", name: "JioSaavn", color: "#2bc5b4" },
    { id: "apple_music", name: "Apple Music", color: "#fa2d48" },
    { id: "amazon_music", name: "Amazon Music", color: "#25d1da" }
  ];
  var KEY = "tst-app", GAME_HOURS = 6;
  var songs = window.SONGS || [];

  // An app is offered once at least one card has a link for it.
  function enabled(id) { return songs.some(function (s) { return s.links && s.links[id]; }); }
  function appById(id) { return APPS.filter(function (a) { return a.id === id; })[0]; }

  function load() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || "null"); return v && appById(v.id) ? v : null; }
    catch (e) { return null; }
  }
  function save(id) { try { localStorage.setItem(KEY, JSON.stringify({ id: id, t: Date.now() })); } catch (e) {} }
  // A choice made in this game session (last few hours) is reused without asking.
  function current() {
    var v = load();
    return v && Date.now() - v.t < GAME_HOURS * 3600e3 ? v.id : null;
  }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }

  // Renders the app buttons into `box`; calls onPick(id) when one is chosen.
  function picker(box, selected, onPick) {
    box.textContent = "";
    APPS.forEach(function (a) {
      var on = enabled(a.id);
      var b = el("button", { type: "button", "class": "btn app", "aria-pressed": String(a.id === selected) });
      var dot = el("span", { "class": "dot" }); dot.style.background = a.color;
      b.appendChild(dot); b.appendChild(document.createTextNode(a.name));
      if (!on) { b.disabled = true; b.appendChild(el("small", {}, "coming soon")); }
      b.addEventListener("click", function () { save(a.id); onPick(a.id); });
      box.appendChild(b);
    });
  }

  window.TST = { APPS: APPS, picker: picker, current: current, load: load, appById: appById };

  // ----- Card page: /c/NN/ -----
  if (window.CARD == null) return;
  var card = songs.filter(function (s) { return s.n === window.CARD; })[0];
  var main = document.getElementById("main");
  var num = String(window.CARD).padStart(2, "0");

  function go(id) {
    var url = card.links[id], app = appById(id), note = "";
    if (!url) { url = card.links.spotify; app = appById("spotify"); note = "Not on " + appById(id).name + " yet, so opening Spotify."; }
    var deep = appLink(app.id, url);          // opens the installed app, or null
    var browserOnly = prefersBrowser(app.id);  // player chose "play in browser" this game
    main.textContent = "";
    main.appendChild(el("span", { "class": "card-num" }, "Card " + num));
    main.appendChild(el("div", { "class": "spin", "aria-hidden": "true" }));
    main.appendChild(el("h1", { "class": "big" }, "Opening " + app.name + "…"));
    if (note) main.appendChild(el("p", { "class": "small" }, note));
    if (/\/search\?/.test(url)) main.appendChild(el("p", { "class": "small" }, "Opens a search in " + app.name + ". Play the first result."));
    var btns = el("div", { "class": "apps" });
    var ch = el("p", { "class": "small", style: "margin-top:18px" });
    ch.appendChild(el("a", { href: "?pick" }, "Change music app"));

    // iPhone: Apple only opens an app from a website after a tap. A tap on the
    // normal https link opens the installed app directly (no pop-up) and the
    // web player when the app is missing. So: one big button, no auto-jump.
    if (IS_IOS) {
      main.querySelector(".spin").remove();
      main.querySelector("h1").textContent = "Tap to play";
      var big = el("a", { "class": "btn go", href: url, style: "min-height:96px;font-size:22px;justify-content:center" }, "▶  Play in " + app.name);
      big.style.background = app.color; big.style.color = app.id === "spotify" ? "#0b2a12" : "#fff";
      btns.appendChild(big);
      main.appendChild(btns);
      if (deep) {
        var alt = el("p", { "class": "small", style: "margin-top:14px" });
        alt.appendChild(document.createTextNode("Opens the web player instead of the app? "));
        alt.appendChild(el("a", { href: deep }, "Try this link"));
        main.appendChild(alt);
      }
      main.appendChild(ch);
      return;
    }

    if (deep) btns.appendChild(el("a", { "class": "btn go", href: deep }, "Open the " + app.name + " app"));
    var web = el("a", { "class": "btn app", href: url, style: "justify-content:center" }, "No app? Play in the browser");
    web.addEventListener("click", function () { setBrowser(app.id); });
    btns.appendChild(web);
    main.appendChild(btns);
    main.appendChild(ch);

    // Android: jump into the app automatically (falls back to the web by itself).
    if (deep && !browserOnly) location.href = deep;
    else location.replace(url);
  }

  // ----- App links -----
  var UA = navigator.userAgent || "";
  var IS_ANDROID = /android/i.test(UA);
  var IS_IOS = /iphone|ipad|ipod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);

  // Spotify: iPhone gets the spotify: link (opens the app directly).
  // Android gets an intent that targets the Spotify app and falls back to the
  // web page by itself when Spotify isn't installed. Computers use the web link.
  // JioSaavn and YouTube Music work the same way on Android: an intent that
  // targets the app's package with the normal https link, web as fallback.
  // On iPhone they rely on the tap on the https link (see go()).
  var PACKAGES = { spotify: "com.spotify.music", youtube_music: "com.google.android.apps.youtube.music", jiosaavn: "com.jio.media.jiobeats" };
  function appLink(id, url) {
    if (id === "spotify") {
      var m = /open\.spotify\.com\/track\/([A-Za-z0-9]+)/.exec(url);
      if (!m) return null;
      if (IS_IOS) return "spotify:track:" + m[1];
    }
    if (IS_ANDROID && PACKAGES[id] && /^https:\/\//.test(url)) {
      return "intent://" + url.slice(8) + "#Intent;scheme=https;package=" + PACKAGES[id] +
        ";S.browser_fallback_url=" + encodeURIComponent(url) + ";end";
    }
    return null;
  }
  function prefersBrowser(id) {
    try { var v = JSON.parse(localStorage.getItem("tst-web-" + id) || "null"); return v && Date.now() - v < GAME_HOURS * 3600e3; }
    catch (e) { return false; }
  }
  function setBrowser(id) { try { localStorage.setItem("tst-web-" + id, JSON.stringify(Date.now())); } catch (e) {} }

  if (!card) {
    main.appendChild(el("h1", { "class": "big" }, "Card not found"));
    var p = el("p", { "class": "small" }); p.appendChild(el("a", { href: "../../" }, "How to play")); main.appendChild(p);
    return;
  }

  var chosen = current();
  if (chosen && location.search.indexOf("pick") === -1) { go(chosen); return; }

  main.appendChild(el("span", { "class": "card-num" }, "Card " + num));
  var h = el("h1", { "class": "big", style: "margin-top:14px" }); h.textContent = "Which music app are you playing with?";
  main.appendChild(h);
  main.appendChild(el("p", { "class": "small" }, "Pick once per game. Every card after this opens straight in that app."));
  var box = el("div", { "class": "apps" }); main.appendChild(box);
  var prev = load();
  picker(box, prev ? prev.id : "spotify", go);
})();
