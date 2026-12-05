(function () {
  var params = new URLSearchParams(location.search);
  var freeze = params.get("freeze") === "1";
  var phone = document.getElementById("phone");
  var current = "splash";
  var scanning = false;
  var scanToken = 0;
  var journeyTimer = null;
  var journeyIndex = 1;
  var baseTimeline = null;
  var sheetOpen = false;
  var toastTimer = null;

  var TECHS = {
    sultan: { name: "م. سلطان العتيبي", short: "م. سلطان", certs: "CCNA · NSE4", eta: 6, etaLabel: "2:55", km: "1.4", price: "180" },
    rayan: { name: "م. ريان الحربي", short: "م. ريان", certs: "Cisco CCNP", eta: 12, etaLabel: "3:05", km: "2.2", price: "210" },
    nawaf: { name: "م. نواف الشمري", short: "م. نواف", certs: "CCNA", eta: 27, etaLabel: "3:20", km: "6.4", price: "150" }
  };

  var CITIES = {
    "الرياض": ["الملقا", "النرجس", "الياسمين", "العارض", "حطين", "الصحافة", "الربيع", "القيروان", "العليا", "السليمانية", "الملز", "الروضة", "الشفا", "العزيزية", "النسيم"],
    "جدة": ["الشاطئ", "الزهراء", "الحمراء", "الروضة", "أبحر الشمالية"],
    "الدمام": ["الشاطئ", "الفيصلية", "الجلوية", "الناصرية"],
    "الخبر": ["العقربية", "الكورنيش", "الراكة"],
    "مكة": ["العزيزية", "الششة", "النسيم"]
  };
  var STORE_KEY = "fn-bookings-v1";

  var state = {
    theme: "dark",
    tech: "sultan",
    sort: "best",
    rating: 5,
    order: null,
    bookingId: null,
    when: "now",
    journeyDone: false,
    stack: ["splash"]
  };

  var CHECK = '<svg class="i" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  var DOT = '<svg class="i" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/></svg>';
  var SEND = '<svg class="i" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>';

  function storageGet(key) {
    try { return localStorage.getItem(key); } catch (err) { return null; }
  }
  function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch (err) {}
  }
  function esc(value) {
    return String(value).replace(/[&<>]/g, function (ch) {
      return ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : "&gt;";
    });
  }
  function haptic() {
    try { if (window.Finni && Finni.tick) Finni.tick(); } catch (err) {}
  }

  function fit() {
    var box = document.getElementById("fit");
    var wide = window.innerWidth >= 960;
    document.body.classList.toggle("wide", wide);
    if (wide) {
      var scale = Math.min(1, (window.innerHeight - 48) / 844);
      box.style.width = Math.round(390 * scale) + "px";
      box.style.height = Math.round(844 * scale) + "px";
      box.style.transform = "none";
      box.style.left = "auto";
      box.style.top = "auto";
      phone.style.transform = "scale(" + scale + ")";
      phone.style.transformOrigin = "top center";
      return;
    }
    phone.style.transform = "none";
    box.style.width = "390px";
    box.style.height = "844px";
    var scale = Math.min(window.innerWidth / 390, window.innerHeight / 844);
    box.style.transform = "translateX(-50%) scale(" + scale + ")";
    box.style.left = "50%";
    var spare = window.innerHeight - 844 * scale;
    box.style.top = Math.max(0, spare / 2) + "px";
  }

  function applyTheme(theme) {
    state.theme = theme === "light" ? "light" : "dark";
    phone.classList.toggle("light", state.theme === "light");
    document.body.classList.toggle("light-app", state.theme === "light");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", state.theme === "light" ? "#E7EDFF" : "#070B1A");
    storageSet("fn-theme", state.theme);
    syncSwitch();
    try { if (window.Finni && Finni.setTheme) Finni.setTheme(state.theme); } catch (err) {}
  }

  function syncSwitch() {
    var on = state.theme === "light";
    var nodes = document.querySelectorAll(".switch");
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.toggle("on", on);
    var caption = document.getElementById("theme-caption");
    if (caption) caption.textContent = on ? "فاتح" : "داكن";
  }

  function toast(message) {
    var el = document.getElementById("toast");
    document.getElementById("toast-text").textContent = message;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2400);
  }

  function openSheet(title, body) {
    document.getElementById("sheet-title").textContent = title;
    document.getElementById("sheet-body").innerHTML = body;
    document.getElementById("sheet").classList.add("show");
    document.getElementById("sheet").setAttribute("aria-hidden", "false");
    sheetOpen = true;
    syncSwitch();
  }
  function closeSheet() {
    document.getElementById("sheet").classList.remove("show");
    document.getElementById("sheet").setAttribute("aria-hidden", "true");
    sheetOpen = false;
  }

  var SERVICES = {
    outage: { title: "انقطاع الإنترنت", note: "الإنترنت فاصل أو متقطع، والمشكلة بدأت اليوم.", price: "من 120 ر.س" },
    wifi: { title: "الراوتر والواي فاي", note: "ضعف الإشارة أو تغيير القناة أو تركيب Wi-Fi 6.", price: "من 150 ر.س" },
    cctv: { title: "كاميرات المراقبة", note: "تركيب كاميرات أو ربطها بالشبكة المنزلية.", price: "من 200 ر.س" },
    cable: { title: "التمديدات والكابلات", note: "فحص كابل الشبكة واستبداله بكابل Cat6.", price: "من 90 ر.س" },
    server: { title: "السيرفرات والشبكات", note: "ضبط سويتش أو راك أو شبكة المكتب.", price: "من 250 ر.س" }
  };
  var TAB_OF = {
    home: "home", services: "services", orders: "orders", account: "account",
    help: "account", diagnosis: "home", match: "services", book: "services",
    detail: "orders", confirm: "orders", journey: "orders", report: "orders", splash: ""
  };
  var navDepth = 0;
  var hashSkip = 0;

  function syncNav(name) {
    var tab = TAB_OF[name] || "";
    var tabs = document.querySelectorAll("#tabbar [data-tab]");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle("on", tabs[i].getAttribute("data-tab") === tab);
    }
    var bar = document.getElementById("tabbar");
    if (bar) bar.classList.toggle("is-hidden", name === "splash");
  }

  function hashFor(screen, extra) {
    extra = extra || {};
    var service = extra.service || "";
    var id = extra.id || state.bookingId || "";
    if (screen === "splash") return "#/welcome";
    if (screen === "home") return "#/home";
    if (screen === "services") return "#/services";
    if (screen === "orders") return "#/orders";
    if (screen === "account") return "#/account";
    if (screen === "help") return "#/help";
    if (screen === "diagnosis") return "#/diagnosis";
    if (screen === "match") return "#/match";
    if (screen === "book") return service ? "#/book/" + service : "#/book";
    if (screen === "detail") return "#/orders/" + id;
    if (screen === "confirm" || screen === "journey" || screen === "report") return "#/" + screen + "/" + id;
    return "#/home";
  }

  function parseHash() {
    var raw = (location.hash || "").replace(/^#/, "");
    if (raw.charAt(0) === "/") raw = raw.slice(1);
    raw = raw.split("?")[0];
    var parts = raw.split("/");
    var head = decodeURIComponent(parts[0] || "");
    var tail = decodeURIComponent(parts[1] || "");
    if (!head) return { screen: "home", id: "", service: "" };
    if (head === "welcome") return { screen: "splash", id: "", service: "" };
    if (head === "orders" && tail) return { screen: "detail", id: tail, service: "" };
    if (head === "book") return { screen: "book", id: "", service: tail };
    if (head === "confirm" || head === "journey" || head === "report") return { screen: head, id: tail, service: "" };
    if (head === "home" || head === "services" || head === "orders" || head === "account" || head === "help" || head === "diagnosis" || head === "match") {
      return { screen: head, id: "", service: "" };
    }
    return { screen: "home", id: "", service: "" };
  }

  function parentRoute(route) {
    if (route.screen === "help") return { screen: "account" };
    if (route.screen === "detail" || route.screen === "confirm" || route.screen === "journey" || route.screen === "report") return { screen: "orders" };
    if (route.screen === "book" || route.screen === "match" || route.screen === "services") return route.screen === "services" ? { screen: "home" } : { screen: "services" };
    if (route.screen === "orders" || route.screen === "account" || route.screen === "diagnosis" || route.screen === "splash") return { screen: "home" };
    if (route.screen !== "home") return { screen: "home" };
    return null;
  }

  function renderRoute(route) {
    if (route.id) {
      state.bookingId = route.id;
      storageSet("fn-active-booking", route.id);
      var found = activeBooking();
      if (found) state.tech = found.tech;
    }
    if (route.screen === "book") state.service = route.service || "";
    show(route.screen);
  }

  function navigate(screen, extra, replace) {
    var hash = hashFor(screen, extra || {});
    if (location.hash === hash) {
      renderRoute(parseHash());
      return;
    }
    hashSkip++;
    if (replace) location.replace(hash);
    else {
      location.hash = hash;
      navDepth++;
    }
    renderRoute(parseHash());
  }

  function show(name) {
    current = name;
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) {
      var on = screens[i].getAttribute("data-screen") === name;
      screens[i].classList.toggle("active", on);
    }
    syncNav(name);
    if (name !== "home") cancelScan(true);
    if (name === "journey") {
      if (!freeze) startJourney();
    } else {
      stopJourney();
    }
    if (name === "report") prepareReport();
    if (name === "orders") renderOrders();
    if (name === "match") paintFilters(state.sort);
    if (name === "book") prepareBook();
    if (name === "confirm") paintConfirm();
    if (name === "detail") paintDetail();
    if (name === "account") paintAccount();
    syncSwitch();
  }

  function go(name) { navigate(name); }
  function goTab(name) { navigate(name); }

  function back() {
    if (sheetOpen) { closeSheet(); return true; }
    if (current === "journey") state.journeyDone = false;
    if (navDepth > 0) {
      history.back();
      return true;
    }
    var parent = parentRoute(parseHash());
    if (parent && parent.screen !== current) navigate(parent.screen, parent, true);
    else if (current !== "home") navigate("home", {}, true);
    return true;
  }
  window.handleBack = back;

  function setScore(score) {
    var circumference = 2 * Math.PI * 104;
    var dash = (circumference * score / 100).toFixed(1) + " " + circumference.toFixed(1);
    document.getElementById("ring-glow").setAttribute("stroke-dasharray", dash);
    document.getElementById("ring-main").setAttribute("stroke-dasharray", dash);
    document.getElementById("score-num").textContent = String(Math.round(score));
    var angle = -Math.PI / 2 + 2 * Math.PI * score / 100;
    var x = (135 + 104 * Math.cos(angle)).toFixed(1);
    var y = (135 + 104 * Math.sin(angle)).toFixed(1);
    document.getElementById("ring-dot").setAttribute("cx", x);
    document.getElementById("ring-dot").setAttribute("cy", y);
    document.getElementById("ring-halo").setAttribute("cx", x);
    document.getElementById("ring-halo").setAttribute("cy", y);
  }

  function setMetrics(progress) {
    document.getElementById("m-down").textContent = String(Math.round(148 * progress));
    document.getElementById("m-up").textContent = String(Math.round(34 * progress));
    document.getElementById("m-ping").textContent = String(Math.round(80 - 42 * progress));
  }

  function restoreScanChrome() {
    var label = document.getElementById("scan-label");
    if (label) label.textContent = "شخّص المشكلة بالذكاء الاصطناعي";
    var live = document.getElementById("live-label");
    if (live) live.textContent = "فحص مباشر · Abad_Home_5G";
    var health = document.getElementById("health-label");
    if (health) health.textContent = "متوسطة";
    var chip = document.getElementById("health-chip");
    if (chip) {
      chip.style.background = "";
      chip.style.color = "";
    }
    setScore(62);
    setMetrics(1);
  }

  function cancelScan(keepVisual) {
    scanToken += 1;
    scanning = false;
    phone.classList.remove("scanning");
    if (!keepVisual) restoreScanChrome();
    else restoreScanChrome();
  }

  function startScan() {
    if (scanning) return;
    scanning = true;
    var token = ++scanToken;
    phone.classList.add("scanning");
    document.getElementById("scan-label").textContent = "جارٍ فحص الشبكة…";
    document.getElementById("live-label").textContent = "جارٍ الفحص · Abad_Home_5G";
    document.getElementById("health-label").textContent = "جارٍ الفحص";
    var chip = document.getElementById("health-chip");
    chip.style.background = "rgba(34,211,238,.16)";
    chip.style.color = "#22D3EE";
    var chipDot = chip.querySelector("i");
    if (chipDot) chipDot.style.background = "#22D3EE";
    setScore(0);
    setMetrics(0);
    haptic();
    var started = performance.now();
    var duration = 2100;
    function frame(now) {
      if (token !== scanToken) return;
      var progress = Math.min(1, (now - started) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      setScore(62 * eased);
      setMetrics(eased);
      if (progress < 1) requestAnimationFrame(frame);
      else {
        scanning = false;
        phone.classList.remove("scanning");
        restoreScanChrome();
        setTimeout(function () {
          if (token === scanToken && current === "home") go("diagnosis");
        }, 380);
      }
    }
    requestAnimationFrame(frame);
  }

  function paintFilters(key) {
    state.sort = key;
    var chips = document.querySelectorAll(".filter-chip");
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute("data-sort") === key;
      chips[i].style.background = on ? "var(--grad2)" : "var(--chipbg)";
      chips[i].style.color = on ? "#fff" : "var(--muted)";
      chips[i].style.boxShadow = on ? "0 6px 16px rgba(123,92,255,.45)" : "none";
    }
  }

  function closestCard() {
    var scroller = document.getElementById("tech-scroller");
    var cards = scroller.querySelectorAll(".tech-card");
    var rect = scroller.getBoundingClientRect();
    var mid = rect.left + rect.width / 2;
    var best = cards[0];
    var bestDistance = 1e9;
    for (var i = 0; i < cards.length; i++) {
      var box = cards[i].getBoundingClientRect();
      var distance = Math.abs(box.left + box.width / 2 - mid);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = cards[i];
      }
    }
    return best;
  }

  function highlightTech(card) {
    card = card || closestCard();
    if (!card) return;
    var cards = document.querySelectorAll("#tech-scroller .tech-card");
    var dots = document.querySelectorAll("#tech-dots i");
    for (var i = 0; i < cards.length; i++) {
      var on = cards[i] === card;
      cards[i].classList.toggle("is-focus", on);
      cards[i].classList.toggle("is-side", !on);
      if (dots[i]) dots[i].classList.toggle("on", on);
    }
  }

  function sortTechs(key) {
    var order = {
      best: ["sultan", "rayan", "nawaf"],
      fast: ["rayan", "sultan", "nawaf"],
      cheap: ["nawaf", "sultan", "rayan"],
      rated: ["sultan", "rayan", "nawaf"]
    }[key];
    var scroller = document.getElementById("tech-scroller");
    for (var i = 0; i < order.length; i++) {
      scroller.appendChild(scroller.querySelector('[data-tech="' + order[i] + '"]'));
    }
    paintFilters(key);
    var first = scroller.querySelector(".tech-card");
    highlightTech(first);
    if (first && first.scrollIntoView) {
      first.scrollIntoView({ inline: "center", block: "nearest" });
    }
  }

  function tech() { return TECHS[state.tech] || TECHS.sultan; }

  function loadBookings() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return list && list.length !== undefined ? list : [];
    } catch (err) { return []; }
  }
  function saveBookings(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (err) {}
  }
  function activeBooking() {
    var list = loadBookings();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === state.bookingId) return list[i];
    }
    return null;
  }
  function updateBooking(id, patch) {
    var list = loadBookings();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        for (var key in patch) if (Object.prototype.hasOwnProperty.call(patch, key)) list[i][key] = patch[key];
      }
    }
    saveBookings(list);
  }
  function newBookingId() {
    var list = loadBookings();
    var id = "";
    var guard = 0;
    while (!id && guard < 20) {
      guard += 1;
      id = "FN-" + String(10000 + Math.floor(Math.random() * 90000));
      for (var i = 0; i < list.length; i++) if (list[i].id === id) id = "";
    }
    return id || ("FN-" + Date.now());
  }
  function fieldValue(id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  }
  function visitLine() {
    var booking = activeBooking();
    if (!booking) return "يصل إلى فيلا 14 · حي الملقا";
    return "يصل إلى " + booking.address + " · " + booking.district;
  }
  function formatWhen(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return value || "";
    var months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    var hour = date.getHours();
    var minute = date.getMinutes();
    var suffix = hour < 12 ? "ص" : "م";
    var hour12 = hour % 12;
    if (hour12 === 0) hour12 = 12;
    var mm = minute < 10 ? "0" + minute : String(minute);
    return date.getDate() + " " + months[date.getMonth()] + " · " + hour12 + ":" + mm + " " + suffix;
  }
  function applyBookingChrome() {
    var booking = activeBooking();
    if (!booking) return;
    setText("journey-ref", "#" + booking.id);
    setText("journey-area", booking.city + " · " + booking.district);
    setText("report-ref", "#" + booking.id);
    setText("report-date", formatWhen(booking.createdAt));
    var line = document.getElementById("book-tech-line");
    if (line) line.textContent = "مع " + (TECHS[booking.tech] || tech()).name;
  }
  function fillDistricts() {
    var city = fieldValue("book-city") || "الرياض";
    var select = document.getElementById("book-district");
    if (!select) return;
    var current = select.value;
    var names = CITIES[city] || CITIES["الرياض"];
    select.innerHTML = "";
    for (var i = 0; i < names.length; i++) select.add(new Option(names[i], names[i]));
    if (names.indexOf(current) >= 0) select.value = current;
  }
  function fillCities() {
    var select = document.getElementById("book-city");
    if (!select || select.options.length) return;
    var names = ["الرياض", "جدة", "الدمام", "الخبر", "مكة"];
    for (var i = 0; i < names.length; i++) select.add(new Option(names[i], names[i]));
    select.value = "الرياض";
    fillDistricts();
  }
  function setWhen(mode) {
    state.when = mode === "later" ? "later" : "now";
    var later = document.getElementById("book-later-wrap");
    if (later) later.hidden = state.when !== "later";
    var nowBtn = document.getElementById("when-now");
    var laterBtn = document.getElementById("when-later");
    if (nowBtn) nowBtn.classList.toggle("on", state.when === "now");
    if (laterBtn) laterBtn.classList.toggle("on", state.when === "later");
  }
  function prepareBook() {
    fillCities();
    setWhen(state.when || "now");
    var person = tech();
    var svc = SERVICES[state.service];
    setText("book-tech-line", (svc ? svc.title + " · " : "") + "مع " + person.name + " · خلال " + person.eta + " دقائق");
    var name = document.getElementById("book-name");
    if (name && !name.value) name.value = "أحمد العبدالله";
    var notes = document.getElementById("book-notes");
    if (notes && state.service && state.serviceStamp !== state.service) {
      notes.value = svc ? svc.note : notes.value;
      state.serviceStamp = state.service;
    } else if (notes && !notes.value) {
      notes.value = "تداخل قنوات الواي فاي، راوتر قديم، وكابل تالف محتمل.";
    }
    var district = document.getElementById("book-district");
    if (district && !district.value) district.value = "الملقا";
    var error = document.getElementById("book-error");
    if (error) error.textContent = "";
  }
  function paintConfirm() {
    var booking = activeBooking();
    if (!booking) return;
    state.tech = booking.tech;
    setText("confirm-code", booking.id);
    setText("confirm-tech", (TECHS[booking.tech] || tech()).name);
    setText("confirm-place", booking.city + " · " + booking.district);
    setText("confirm-address", booking.address);
    setText("confirm-when", booking.when === "later" ? formatWhen(booking.scheduledAt) : "الآن · أقرب وقت متاح");
    setText("confirm-notes", booking.notes || "بدون ملاحظات إضافية");
    applyTechChrome();
  }
  function openStoredBooking(id) {
    var list = loadBookings();
    var found = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) found = list[i];
    if (!found) { toast("هذا الحجز غير موجود على الجهاز"); return; }
    state.bookingId = id;
    storageSet("fn-active-booking", id);
    state.tech = found.tech;
    navigate("detail", { id: id });
  }
  function paintDetail() {
    var root = document.getElementById("detail-body");
    if (!root) return;
    var booking = activeBooking();
    if (!booking) {
      root.innerHTML = '<div class="glass order-card" style="text-align:center;padding:22px 16px"><div class="hd" style="font-size:18px;font-weight:800">الحجز غير موجود</div><div style="color:var(--muted);margin:8px 0 14px">ربما تم مسحه من هذا الجهاز.</div><div class="btn" data-action="go-orders">العودة لطلباتي</div></div>';
      return;
    }
    var person = TECHS[booking.tech] || TECHS.sultan;
    var svc = SERVICES[booking.service] || { title: "زيارة فني شبكات" };
    var when = booking.when === "later" ? formatWhen(booking.scheduledAt) : "في أقرب وقت";
    root.innerHTML = '<div class="glass" style="border-radius:26px;padding:16px;text-align:center;background:linear-gradient(150deg,rgba(123,92,255,.28),rgba(34,211,238,.1))"><div style="font-size:12px;color:var(--muted)">رقم الحجز</div><div class="num hd gt" style="font-size:34px;margin-top:4px">' + esc(booking.id) + "</div></div>"
      + '<div class="glass" style="border-radius:22px;padding:14px 16px;display:flex;flex-direction:column;gap:8px">'
      + rowLine("الخدمة", svc.title)
      + rowLine("الفني", person.name)
      + rowLine("العميل", booking.name + " · " + booking.phone)
      + rowLine("الموقع", booking.city + " · " + booking.district)
      + '<div style="font-size:13px;color:var(--muted)">' + esc(booking.address) + "</div>"
      + rowLine("الوقت", when)
      + rowLine("التقدير", "345 ر.س")
      + "</div>"
      + '<div class="glass" style="border-radius:18px;padding:12px 14px;font-size:13px;line-height:1.6;color:var(--muted)">' + esc(booking.notes || "بدون ملاحظات") + "</div>"
      + '<div class="btn" data-action="track">تتبّع الطلب</div>'
      + '<div class="btn gl" data-action="open-report">التقرير والتقييم</div>'
      + '<div class="btn gl" data-action="go-services">احجز خدمة أخرى</div>';
  }
  function rowLine(label, value) {
    return '<div style="display:flex;justify-content:space-between;gap:8px"><span style="color:var(--muted)">' + esc(label) + "</span><b>" + esc(value) + "</b></div>";
  }
  function paintAccount() {
    var profile = {};
    try { profile = JSON.parse(storageGet("fn-profile") || "{}"); } catch (err) { profile = {}; }
    var latest = loadBookings()[0];
    setText("profile-name", profile.name || (latest && latest.name) || "أحمد العبدالله");
    var city = profile.city || (latest && latest.city) || "الرياض";
    var district = profile.district || (latest && latest.district) || "حي الملقا";
    setText("profile-place", city + " · " + district);
    var phone = document.getElementById("profile-phone");
    if (phone && !phone.value) phone.value = profile.phone || (latest && latest.phone) || "";
  }
  function submitBooking() {
    var name = fieldValue("book-name").trim();
    var phone = fieldValue("book-phone").replace(/[\s-]/g, "");
    var city = fieldValue("book-city");
    var district = fieldValue("book-district");
    var address = fieldValue("book-address").trim();
    var notes = fieldValue("book-notes").trim();
    var when = state.when === "later" ? "later" : "now";
    var scheduledAt = fieldValue("book-when");
    var error = "";
    if (name.length < 2) error = "اكتب الاسم الثلاثي أو الثنائي.";
    else if (!/^(\+966|966|0)?5\d{8}$/.test(phone)) error = "رقم الجوال غير مكتمل. مثال: 0551234567";
    else if (!city || !district) error = "اختر المدينة والحي.";
    else if (address.length < 4) error = "اكتب العنوان بالتفصيل.";
    else if (when === "later") {
      if (!scheduledAt) error = "حدد موعد الزيارة.";
      else if (new Date(scheduledAt).getTime() < Date.now()) error = "الموعد لازم يكون بعد الوقت الحالي.";
    }
    var errorEl = document.getElementById("book-error");
    if (error) {
      if (errorEl) errorEl.textContent = error;
      return;
    }
    if (errorEl) errorEl.textContent = "";
    var booking = {
      id: newBookingId(),
      createdAt: new Date().toISOString(),
      name: name,
      phone: phone,
      city: city,
      district: district,
      address: address,
      notes: notes,
      when: when,
      scheduledAt: when === "later" ? scheduledAt : "",
      tech: state.tech,
      service: state.service || "",
      status: "confirmed",
      rating: 0,
      estimate: 345
    };
    var list = loadBookings();
    list.unshift(booking);
    saveBookings(list);
    state.bookingId = booking.id;
    storageSet("fn-active-booking", booking.id);
    state.order = { status: "confirmed", tech: booking.tech };
    haptic();
    go("confirm");
  }

  function applyTechChrome() {
    var person = tech();
    var name = document.getElementById("journey-tech");
    if (name) name.textContent = person.name;
    var certs = document.getElementById("journey-certs");
    if (certs) certs.textContent = "· " + person.certs;
    var rate = document.getElementById("rate-label");
    if (rate) rate.textContent = "قيّم " + person.short;
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
    return el;
  }
  function setEta(num, clock, bar, km) {
    var number = document.getElementById("eta-num");
    if (number) {
      number.style.fontSize = "72px";
      number.textContent = String(num);
    }
    setText("eta-unit", "دقائق");
    setText("eta-caption", "الفني يصل خلال");
    setText("eta-clock", clock);
    setText("eta-km", km);
    var barEl = document.getElementById("eta-bar");
    if (barEl) barEl.style.width = bar + "%";
  }

  function resetJourneyDom() {
    if (!baseTimeline) baseTimeline = document.getElementById("timeline").innerHTML;
    var person = tech();
    var html = baseTimeline.split("م. سلطان بدأ").join(person.short + " بدأ");
    html = html.split("يصل إلى فيلا 14 · حي الملقا").join(esc(visitLine()));
    document.getElementById("timeline").innerHTML = html;
    applyTechChrome();
    applyBookingChrome();
    setEta(person.eta, person.etaLabel, 72, person.km);
  }

  function stepDone(title, sub, time, last) {
    var line = last ? "" : '<div style="position:absolute;top:34px;bottom:-20px;width:2px;background:linear-gradient(180deg,#7B5CFF,#22D3EE);border-radius:1px"></div>';
    return '<div style="display:flex;gap:14px;position:relative;padding-bottom:' + (last ? "0" : "20") + 'px">'
      + '<div style="width:32px;display:flex;flex-direction:column;align-items:center;flex:none;position:relative"><div style="width:32px;height:32px;border-radius:50%;background:var(--grad2);display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 0 16px rgba(123,92,255,.6)">' + CHECK + "</div>" + line + "</div>"
      + '<div style="flex:1;padding-top:3px"><div style="display:flex;justify-content:space-between;gap:8px"><div class="hd" style="font-size:15.5px;font-weight:700">' + title + '</div><span class="num" style="font-size:12px;color:var(--muted);font-weight:500">' + (time || "") + "</span></div>"
      + '<div style="font-size:12px;color:var(--muted)">' + sub + "</div></div></div>";
  }
  function stepPending(title, sub, time, last) {
    var line = last ? "" : '<div style="position:absolute;top:34px;bottom:-20px;width:0;border-right:2px dashed rgba(154,166,200,.35)"></div>';
    return '<div style="display:flex;gap:14px;position:relative;padding-bottom:' + (last ? "0" : "20") + 'px">'
      + '<div style="width:32px;display:flex;flex-direction:column;align-items:center;flex:none;position:relative"><div style="width:32px;height:32px;border-radius:50%;border:1.5px dashed rgba(154,166,200,.5);display:flex;align-items:center;justify-content:center;color:var(--muted)">' + DOT + "</div>" + line + "</div>"
      + '<div style="flex:1;padding-top:3px;opacity:.55"><div style="display:flex;justify-content:space-between;gap:8px"><div class="hd" style="font-size:15.5px;font-weight:700">' + title + '</div><span class="num" style="font-size:12px;color:var(--muted);font-weight:500">' + (time || "") + "</span></div>"
      + '<div style="font-size:12px;color:var(--muted)">' + sub + "</div></div></div>";
  }
  function stepActive(title, sub, extra) {
    return '<div style="display:flex;gap:14px;position:relative;padding-bottom:20px">'
      + '<div style="width:32px;display:flex;flex-direction:column;align-items:center;flex:none;position:relative"><div style="width:40px;height:40px;margin:-4px;border-radius:50%;background:rgba(34,211,238,.18);display:flex;align-items:center;justify-content:center;box-shadow:0 0 30px rgba(34,211,238,.6)"><div style="width:30px;height:30px;border-radius:50%;background:#22D3EE;display:flex;align-items:center;justify-content:center;color:#06102A">' + SEND + '</div></div><div style="position:absolute;top:38px;bottom:-20px;width:2px;background:linear-gradient(180deg,#22D3EE,rgba(154,166,200,.3))"></div></div>'
      + '<div class="glass" style="flex:1;border-radius:20px;padding:12px 14px;background:linear-gradient(135deg,rgba(34,211,238,.16),rgba(123,92,255,.12));border-color:rgba(34,211,238,.35)">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div class="hd" style="font-size:16.5px;font-weight:800">' + title + '</div><span class="chip" style="background:rgba(34,211,238,.18);color:#22D3EE;height:22px;font-size:10.5px"><i class="live" style="width:6px;height:6px;background:#22D3EE;box-shadow:0 0 8px #22D3EE"></i>مباشر</span></div>'
      + '<div style="font-size:12.5px;color:var(--muted);margin-top:2px">' + sub + "</div>" + (extra || "") + "</div></div>";
  }

  function journeySteps() {
    var person = tech();
    return [
      { title: "قَبِل الفني طلبك", sub: person.short + " بدأ التحرك من موقعه", time: "2:41 م" },
      { title: "في الطريق إليك", sub: esc(visitLine()), time: "" },
      { title: "وصل إلى موقعك", sub: "سيتواصل معك برمز التحقق", time: person.etaLabel },
      { title: "التشخيص والإصلاح", sub: "فحص القنوات، الراوتر، والكابلات", time: "45 دقيقة" },
      { title: "تم الإصلاح", sub: "تقرير قبل/بعد وفاتورة رقمية", time: "3:40 م" }
    ];
  }

  function renderJourney(index) {
    var steps = journeySteps();
    var html = "";
    for (var i = 0; i < steps.length; i++) {
      var last = i === steps.length - 1;
      if (index >= 4 || i < index) html += stepDone(steps[i].title, steps[i].sub, steps[i].time, last);
      else if (i === index) {
        var extra = "";
        if (i === 2) extra = '<div style="margin-top:8px;font-size:12.5px">رمز التحقق <b class="num" style="font-size:18px;letter-spacing:3px">4821</b></div>';
        if (i === 3) extra = '<div style="margin-top:10px;height:6px;border-radius:3px;background:var(--line);overflow:hidden"><div style="width:64%;height:100%;border-radius:3px;background:linear-gradient(270deg,#22D3EE,#7B5CFF)"></div></div>';
        html += stepActive(steps[i].title, steps[i].sub, extra);
      } else html += stepPending(steps[i].title, steps[i].sub, steps[i].time, last);
    }
    document.getElementById("timeline").innerHTML = html;
    var person = tech();
    if (index <= 1) setEta(person.eta, person.etaLabel, 72, person.km);
    else if (index === 2) setEta(0, person.etaLabel, 100, "0");
    else if (index === 3) {
      setEta(0, person.etaLabel, 100, "0");
      setText("eta-caption", "الفني في موقعك");
      setText("eta-unit", "");
      var now = setText("eta-num", "الآن");
      if (now) now.style.fontSize = "48px";
      setText("eta-sub", "التشخيص والإصلاح جارٍ");
    } else {
      setText("eta-caption", "حالة الطلب");
      var done = setText("eta-num", "تم");
      if (done) done.style.fontSize = "56px";
      setText("eta-unit", "");
      setText("eta-sub", "الإصلاح اكتمل · جارٍ فتح التقرير");
      var barEl = document.getElementById("eta-bar");
      if (barEl) barEl.style.width = "100%";
    }
  }

  function stopJourney() {
    if (journeyTimer) {
      clearInterval(journeyTimer);
      journeyTimer = null;
    }
  }

  function startJourney() {
    stopJourney();
    state.journeyDone = false;
    state.order = { status: "active", tech: state.tech };
    if (state.bookingId) updateBooking(state.bookingId, { status: "enroute" });
    resetJourneyDom();
    journeyIndex = 1;
    journeyTimer = setInterval(function () {
      if (current !== "journey") { stopJourney(); return; }
      journeyIndex += 1;
      renderJourney(journeyIndex);
      haptic();
      if (journeyIndex >= 4) {
        stopJourney();
        state.journeyDone = true;
        state.order = { status: "done", tech: state.tech };
        if (state.bookingId) updateBooking(state.bookingId, { status: "done" });
        setTimeout(function () {
          if (current === "journey") go("report");
        }, 1700);
      }
    }, 2500);
  }

  function paintStars() {
    var stars = document.querySelectorAll("#star-row svg");
    for (var i = 0; i < stars.length; i++) {
      var on = i < state.rating;
      stars[i].setAttribute("fill", on ? "#FFB547" : "none");
      stars[i].setAttribute("stroke", on ? "#FFB547" : "#9AA6C8");
      stars[i].style.opacity = on ? "1" : ".45";
    }
  }

  function prepareReport() {
    applyTechChrome();
    applyBookingChrome();
    var saved = activeBooking();
    if (saved && saved.rating) state.rating = saved.rating;
    paintStars();
    state.order = { status: saved ? saved.status : "done", tech: state.tech, rating: state.rating };
  }

  function statusChip(status) {
    if (status === "rated") return '<span class="chip" style="background:rgba(52,229,160,.16);color:#34E5A0;height:24px">مكتمل</span>';
    if (status === "done") return '<span class="chip" style="background:rgba(255,181,71,.16);color:#FFB547;height:24px">بانتظار التقييم</span>';
    if (status === "enroute") return '<span class="chip" style="background:rgba(34,211,238,.16);color:#22D3EE;height:24px">في الطريق</span>';
    return '<span class="chip" style="background:rgba(123,92,255,.18);color:#C4B5FF;height:24px">مؤكد</span>';
  }

  function renderOrders() {
    var root = document.getElementById("orders-body");
    var list = loadBookings();
    if (!list.length) {
      root.innerHTML = '<div class="glass order-card" style="text-align:center;padding:22px 16px">'
        + '<div class="hd" style="font-size:18px;font-weight:800">لا توجد حجوزات</div>'
        + '<div style="color:var(--muted);font-size:13px;line-height:1.7;margin:8px 0 16px">بعد تأكيد الزيارة تظهر هنا، ومحفوظة على هذا الجهاز فقط.</div>'
        + '<div class="btn" data-action="go-services">تصفّح الخدمات</div></div>';
      return;
    }
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var person = TECHS[b.tech] || TECHS.sultan;
      var when = b.when === "later" ? formatWhen(b.scheduledAt) : "في أقرب وقت";
      html += '<div class="glass order-card" data-action="open-booking" data-id="' + esc(b.id) + '">'
        + '<div class="row"><div><div class="hd num" style="font-size:16px;font-weight:800;direction:ltr;text-align:right">#' + esc(b.id) + "</div>"
        + '<div style="font-size:12.5px;color:var(--muted);margin-top:3px">' + esc(b.city) + " · " + esc(b.district) + " · " + esc(person.short) + "</div></div>"
        + statusChip(b.status) + "</div>"
        + '<div style="margin-top:8px;font-size:12.5px;color:var(--muted)">' + esc(when) + " · " + esc(b.address) + "</div></div>";
    }
    root.innerHTML = html;
  }

  function openSelfFix(button) {
    var card = button.closest(".glass");
    var heading = card ? card.querySelector(".hd") : null;
    var title = heading ? heading.textContent : "المشكلة";
    openSheet("حل ذاتي", '<div style="font-size:13.5px;line-height:1.7;color:var(--muted)">خطوات مقترحة لـ <b style="color:var(--text)">' + esc(title) + "</b>. نموذج فقط، بدون اتصال بالراوتر.</div>"
      + '<div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;font-size:13.5px"><div>1. افتح صفحة الراوتر 192.168.1.1</div><div>2. غيّر القناة إلى 36 بعرض 80MHz</div><div>3. أعد التشغيل وانتظر دقيقتين</div></div>'
      + '<div style="display:flex;gap:8px;margin-top:14px"><div class="btn gl" data-action="close-sheet" style="flex:1">تم</div><div class="btn" data-action="match" style="flex:1">اطلب فنّي</div></div>');
  }

  function openInbox() {
    openSheet("الإشعارات", '<div class="glass" style="border-radius:16px;padding:12px 14px;font-size:13.5px;line-height:1.65">درجة شبكتك 62 من 100. اكتشفنا 3 مشاكل يمكن لفني معتمد إصلاحها اليوم.</div>'
      + '<div class="set-row"><div><div style="font-weight:800">المظهر</div><div style="font-size:12px;color:var(--muted);margin-top:2px">التبديل بين الداكن والفاتح</div></div>'
      + '<button type="button" class="switch" data-action="toggle-theme" aria-label="تبديل المظهر"><i></i></button></div>');
  }

  function chooseTech(button) {
    var card = button.closest(".tech-card");
    state.tech = card ? card.getAttribute("data-tech") : "sultan";
    state.journeyDone = false;
    haptic();
    go("book");
  }

  phone.addEventListener("click", function (event) {
    var star = event.target.closest("[data-star]");
    if (star) {
      state.rating = parseInt(star.getAttribute("data-star"), 10);
      paintStars();
      haptic();
      return;
    }
    var tab = event.target.closest("[data-tab]");
    if (tab) {
      navigate(tab.getAttribute("data-tab"));
      return;
    }
    var sort = event.target.closest("[data-sort]");
    if (sort) { sortTechs(sort.getAttribute("data-sort")); return; }
    var actionEl = event.target.closest("[data-action]");
    if (!actionEl) {
      var card = event.target.closest(".tech-card");
      if (card) {
        highlightTech(card);
        card.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      }
      return;
    }
    var action = actionEl.getAttribute("data-action");
    if (action === "start") {
      navigate("home");
      toast("أهلًا أحمد");
    } else if (action === "book-service") {
      state.service = actionEl.getAttribute("data-service") || "";
      state.serviceStamp = "";
      navigate("book", { service: state.service });
    } else if (action === "help") {
      navigate("help");
    } else if (action === "go-orders") {
      navigate("orders");
    } else if (action === "go-services") {
      navigate("services");
    } else if (action === "save-profile") {
      storageSet("fn-profile", JSON.stringify({
        name: (document.getElementById("profile-name") || {}).textContent || "أحمد العبدالله",
        phone: fieldValue("profile-phone"),
        city: "الرياض",
        district: "حي الملقا"
      }));
      paintAccount();
      toast("تم حفظ الملف على هذا الجهاز");
    } else if (action === "scan-go") {
      if (current !== "home") goTab("home");
      startScan();
    } else if (action === "back") {
      back();
    } else if (action === "match") {
      closeSheet();
      go("match");
    } else if (action === "self-fix") {
      openSelfFix(actionEl);
    } else if (action === "choose") {
      chooseTech(actionEl);
    } else if (action === "call") {
      openSheet("اتصال", '<div style="text-align:center;padding:8px 0 4px"><div style="font-size:13px;color:var(--muted)">' + esc(tech().name) + '</div><div class="num hd" style="font-size:28px;margin-top:6px;direction:ltr">+966 55 018 2048</div><div style="color:var(--muted);font-size:12.5px;margin-top:8px">رقم تجريبي — لا يتم إجراء اتصال</div></div><div class="btn gl" data-action="close-sheet" style="margin-top:8px">إغلاق</div>');
    } else if (action === "chat") {
      openSheet("محادثة", '<div style="display:flex;flex-direction:column;gap:8px"><div class="glass" style="align-self:flex-start;border-radius:16px;padding:8px 12px;font-size:13.5px;max-width:88%">أنا في الطريق إلى فيلا 14.</div><div style="align-self:flex-end;background:var(--grad2);color:#fff;border-radius:16px;padding:8px 12px;font-size:13.5px;max-width:88%">تمام، البوابة على اليمين.</div><div style="text-align:center;color:var(--muted);font-size:11.5px">محادثة تجريبية</div></div>');
    } else if (action === "map") {
      var booking = activeBooking();
      toast(booking ? booking.city + " · " + booking.district + " · " + booking.address : "حي الملقا · فيلا 14 · خريطة تجريبية");
    } else if (action === "download") {
      var currentBooking = activeBooking();
      toast("تم حفظ تقرير " + (currentBooking ? currentBooking.id : "#AB-20481") + " (نموذج)");
    } else if (action === "when-now") {
      setWhen("now");
    } else if (action === "when-later") {
      setWhen("later");
    } else if (action === "submit-book") {
      submitBooking();
    } else if (action === "track") {
      if (state.bookingId) updateBooking(state.bookingId, { status: "enroute" });
      go("journey");
    } else if (action === "open-booking") {
      openStoredBooking(actionEl.getAttribute("data-id"));
    } else if (action === "rate") {
      if (!state.rating) { toast("اختر عدد النجوم أولًا"); return; }
      state.order = { status: "rated", tech: state.tech, rating: state.rating };
      if (state.bookingId) updateBooking(state.bookingId, { status: "rated", rating: state.rating });
      haptic();
      toast("شكرًا، تم إرسال تقييم " + state.rating + " من 5");
      setTimeout(function () { navigate("orders"); }, 750);
    } else if (action === "toggle-theme") {
      applyTheme(state.theme === "light" ? "dark" : "light");
      haptic();
    } else if (action === "inbox") {
      openInbox();
    } else if (action === "close-sheet") {
      closeSheet();
    } else if (action === "logout") {
      stopJourney();
      cancelScan(true);
      state.tech = "sultan";
      state.journeyDone = false;
      state.order = null;
      state.rating = 5;
      paintStars();
      navigate("home", {}, true);
      toast("تم تسجيل الخروج");
    } else if (action === "go-home") {
      navigate("home");
    } else if (action === "open-journey") {
      navigate("journey", { id: state.bookingId });
    } else if (action === "open-report") {
      navigate("report", { id: state.bookingId });
    }
  });

  var scroller = document.getElementById("tech-scroller");
  var scrollTick = false;
  scroller.addEventListener("scroll", function () {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(function () {
      scrollTick = false;
      highlightTech();
    });
  }, { passive: true });

  var citySelect = document.getElementById("book-city");
  if (citySelect) citySelect.addEventListener("change", fillDistricts);
  window.addEventListener("resize", fit);
  fit();

  var saved = params.get("theme") || storageGet("fn-theme") || "dark";
  applyTheme(saved);
  if (!state.bookingId) state.bookingId = storageGet("fn-active-booking");
  window.addEventListener("hashchange", function () {
    if (hashSkip > 0) { hashSkip--; return; }
    if (navDepth > 0) navDepth--;
    renderRoute(parseHash());
  });
  var boot = location.hash;
  if (!boot || boot === "#" || boot === "#/") {
    var queryScreen = params.get("screen");
    var bootHash = queryScreen ? hashFor(queryScreen, { id: params.get("id") || state.bookingId || "", service: params.get("service") || "" }) : "#/home";
    hashSkip++;
    location.replace(bootHash);
    renderRoute(parseHash());
  } else {
    renderRoute(parseHash());
  }
  paintStars();
  highlightTech(document.querySelector('#tech-scroller [data-tech="sultan"]'));

  function markReady() { window.__FINNI_READY = true; }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(markReady);
  else markReady();
})();
