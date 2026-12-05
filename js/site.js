(function () {
  var TECHS = [
    { id: "sultan", name: "م. سلطان العتيبي", city: "الرياض", specs: ["واي فاي", "جدران نارية"], certs: "CCNA · NSE4", rating: 4.9, jobs: 312, price: 180, letter: "س" },
    { id: "rayan", name: "م. ريان الحربي", city: "جدة", specs: ["واي فاي", "كاميرات"], certs: "CCNP", rating: 4.7, jobs: 186, price: 210, letter: "ر" },
    { id: "nawaf", name: "م. نواف الشمري", city: "الدمام", specs: ["كابلات"], certs: "CCNA", rating: 4.6, jobs: 94, price: 150, letter: "ن" },
    { id: "lama", name: "م. لمى القحطاني", city: "الرياض", specs: ["كاميرات", "شبكات مكاتب"], certs: "NSE4", rating: 4.8, jobs: 143, price: 190, letter: "ل" },
    { id: "fahad", name: "م. فهد الدوسري", city: "الخبر", specs: ["جدران نارية", "شبكات مكاتب"], certs: "CCNP · NSE4", rating: 4.5, jobs: 77, price: 240, letter: "ف" }
  ];
  var SERVICES = {
    outage: { title: "انقطاع الإنترنت", price: 120 },
    wifi: { title: "الراوتر والواي فاي", price: 150 },
    cctv: { title: "كاميرات المراقبة", price: 200 },
    cable: { title: "التمديدات والكابلات", price: 90 },
    server: { title: "السيرفرات والشبكات", price: 250 },
    firewall: { title: "الجدران النارية / Fortinet", price: 300 },
    office: { title: "تأسيس شبكة المكاتب", price: 400 }
  };
  var CITIES = {
    "الرياض": ["الملقا", "النرجس", "الياسمين", "العارض", "حطين", "العليا"],
    "جدة": ["الشاطئ", "الزهراء", "الحمراء", "أبحر"],
    "الدمام": ["الشاطئ", "الفيصلية", "الجلوية"],
    "الخبر": ["العقربية", "الكورنيش", "الراكة"],
    "مكة": ["العزيزية", "الششة", "النسيم"]
  };
  var KEY = "fn-site-bookings";

  function load() {
    try { var list = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(list) ? list : []; }
    catch (e) { return []; }
  }
  function save(list) { localStorage.setItem(KEY, JSON.stringify(list)); }
  function qs(name) { return new URLSearchParams(location.search).get(name) || ""; }
  function techById(id) { for (var i = 0; i < TECHS.length; i++) if (TECHS[i].id === id) return TECHS[i]; return TECHS[0]; }

  var toastTimer = null;
  function toast(message) {
    var el = document.getElementById("toast");
    if (!el) return;
    if (toastTimer) clearTimeout(toastTimer);
    el.textContent = message;
    el.classList.add("show");
    el.setAttribute("aria-hidden", "false");
    toastTimer = setTimeout(function () {
      el.classList.remove("show");
      el.setAttribute("aria-hidden", "true");
      el.textContent = "";
    }, 2400);
  }
  window.fnToast = toast;

  var burger = document.querySelector(".burger");
  var menu = document.getElementById("menu");
  if (burger && menu) {
    burger.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        menu.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  document.querySelectorAll("[data-filter]").forEach(function (wrap) {
    var spec = document.getElementById("filter-spec");
    var city = document.getElementById("filter-city");
    function apply() {
      wrap.querySelectorAll("[data-tech]").forEach(function (card) {
        var okS = !spec.value || card.getAttribute("data-specs").indexOf(spec.value) >= 0;
        var okC = !city.value || card.getAttribute("data-city") === city.value;
        card.classList.toggle("hidden", !(okS && okC));
      });
    }
    if (spec) spec.addEventListener("change", apply);
    if (city) city.addEventListener("change", apply);
  });

  var form = document.getElementById("auth-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = (form.querySelector("[name=name]") || {}).value || "أحمد العبدالله";
      var phone = (form.querySelector("[name=phone]") || {}).value || "";
      if (form.getAttribute("data-auth") === "register" && name.trim().length < 2) {
        toast("اكتب الاسم");
        return;
      }
      if (phone && !/^(\+966|966|0)?5\d{8}$/.test(phone.replace(/\s/g, ""))) {
        toast("رقم الجوال غير مكتمل");
        return;
      }
      localStorage.setItem("fn-site-user", JSON.stringify({ name: name.trim() || "أحمد العبدالله", phone: phone }));
      toast(form.getAttribute("data-auth") === "login" ? "تم تسجيل الدخول" : "تم إنشاء الحساب");
      setTimeout(function () { location.href = "my-bookings.html"; }, 500);
    });
  }

  var wizard = document.getElementById("wizard");
  if (wizard) initWizard(wizard);
  var details = document.getElementById("booking-details");
  if (details) initDetails(details);
  var list = document.getElementById("booking-list");
  if (list) renderList(list);

  function initWizard(root) {
    var step = 0;
    var panels = Array.prototype.slice.call(root.querySelectorAll("[data-step]"));
    var dots = Array.prototype.slice.call(document.querySelectorAll("[data-goto]"));
    var data = { service: qs("service") || "", problem: "", scan: "", tech: "", date: "", time: "", city: "الرياض", district: "الملقا", address: "", name: "", phone: "", notes: "" };
    var citySel = document.getElementById("book-city");
    var distSel = document.getElementById("book-district");
    function fillCities() {
      if (!citySel || citySel.options.length) return;
      Object.keys(CITIES).forEach(function (c) { citySel.add(new Option(c, c)); });
      citySel.value = "الرياض";
      fillDist();
    }
    function fillDist() {
      if (!distSel) return;
      var names = CITIES[citySel.value] || [];
      var current = distSel.value;
      distSel.innerHTML = "";
      names.forEach(function (n) { distSel.add(new Option(n, n)); });
      if (names.indexOf(current) >= 0) distSel.value = current;
    }
    fillCities();
    var dateEl = document.getElementById("book-date");
    if (dateEl) dateEl.min = new Date().toISOString().slice(0, 10);
    if (citySel) citySel.addEventListener("change", fillDist);
    if (data.service) markChoice("[data-pick=service]", data.service);
    if (qs("tech")) { data.tech = qs("tech"); markChoice("[data-pick=tech]", data.tech); }

    function markChoice(sel, value) {
      root.querySelectorAll(sel).forEach(function (btn) {
        btn.classList.toggle("on", btn.getAttribute("data-value") === value);
      });
    }
    root.addEventListener("click", function (e) {
      var pick = e.target.closest("[data-pick]");
      if (!pick) return;
      var key = pick.getAttribute("data-pick");
      data[key] = pick.getAttribute("data-value");
      markChoice("[data-pick=" + key + "]", data[key]);
    });

    function show(n) {
      step = n;
      panels.forEach(function (p, i) { p.classList.toggle("hidden", i !== n); });
      dots.forEach(function (d, i) { d.classList.toggle("on", i === n); });
      document.getElementById("next-step").textContent = n === panels.length - 1 ? "تأكيد الحجز" : "التالي";
      if (n === panels.length - 1) paintReview();
    }
    function paintReview() {
      readForm();
      var t = techById(data.tech || "sultan");
      var svc = SERVICES[data.service] || { title: "زيارة فني" };
      document.getElementById("review-body").innerHTML =
        row("الخدمة", svc.title) + row("المشكلة", data.problem || "—") +
        row("الفني", t.name) + row("أجرة الفني", t.price + " ر.س") +
        row("الموعد", (data.date || "—") + " · " + (data.time || "—")) +
        row("العنوان", data.city + " · " + data.district + " · " + (data.address || "—")) +
        row("التواصل", (data.name || "—") + " · " + (data.phone || "—"));
      document.getElementById("review-total").textContent = t.price + ".00 ر.س";
    }
    function row(k, v) { return "<div style=\"display:flex;justify-content:space-between;gap:12px\"><span class=\"muted\">" + k + "</span><b>" + v + "</b></div>"; }
    function readForm() {
      data.problem = val("book-problem");
      data.date = val("book-date");
      data.time = val("book-time");
      data.city = val("book-city") || data.city;
      data.district = val("book-district") || data.district;
      data.address = val("book-address");
      data.name = val("book-name");
      data.phone = val("book-phone").replace(/\s/g, "");
      data.notes = val("book-notes");
    }
    function val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; }
    function valid() {
      readForm();
      if (step === 0 && !data.service) return "اختر الخدمة";
      if (step === 1 && data.problem.length < 4) return "صف المشكلة باختصار";
      if (step === 3 && !data.tech) return "اختر الفني";
      if (step === 4 && (!data.date || !data.time)) return "حدد التاريخ والوقت";
      if (step === 5 && data.address.length < 4) return "اكتب العنوان";
      if (step === 6) {
        if (data.name.length < 2) return "اكتب الاسم";
        if (!/^(\+966|966|0)?5\d{8}$/.test(data.phone)) return "رقم الجوال غير مكتمل. مثال: 0551234567";
      }
      return "";
    }
    document.getElementById("next-step").addEventListener("click", function () {
      if (step === 2 && !data.scan) data.scan = "skipped";
      var err = valid();
      if (err) { toast(err); return; }
      if (step < panels.length - 1) show(step + 1);
      else confirmBooking();
    });
    document.getElementById("prev-step").addEventListener("click", function () {
      if (step > 0) show(step - 1);
    });
    var scanBtn = document.getElementById("run-scan");
    if (scanBtn) scanBtn.addEventListener("click", function () {
      var n = document.getElementById("scan-score");
      var start = performance.now();
      function frame(t) {
        var p = Math.min(1, (t - start) / 900);
        n.textContent = String(Math.round(62 * p));
        if (p < 1) requestAnimationFrame(frame);
        else data.scan = "62";
      }
      requestAnimationFrame(frame);
    });
    document.getElementById("skip-scan").addEventListener("click", function () { data.scan = "skipped"; show(3); });
    function confirmBooking() {
      readForm();
      var t = techById(data.tech);
      var id = "FN-" + String(10000 + Math.floor(Math.random() * 90000));
      var booking = {
        id: id, service: data.service, problem: data.problem, scan: data.scan,
        tech: t.id, techName: t.name, price: t.price, date: data.date, time: data.time,
        city: data.city, district: data.district, address: data.address,
        name: data.name, phone: data.phone, notes: data.notes, rating: 0, status: "confirmed",
        createdAt: new Date().toISOString()
      };
      var list = load();
      list.unshift(booking);
      save(list);
      location.href = "booking-details.html?id=" + encodeURIComponent(id);
    }
    show(0);
  }

  function initDetails(root) {
    var id = qs("id");
    var list = load();
    var booking = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) booking = list[i];
    if (!booking) {
      root.innerHTML = "<div class=\"panel\"><h2>الحجز غير موجود</h2><p class=\"muted\">ارجع إلى قائمة طلباتك.</p><a class=\"btn\" href=\"my-bookings.html\">طلباتي</a></div>";
      return;
    }
    var svc = SERVICES[booking.service] || { title: "زيارة فني" };
    document.getElementById("d-code").textContent = booking.id;
    document.getElementById("d-meta").textContent = svc.title + " · " + booking.city;
    document.getElementById("d-invoice").innerHTML =
      "<div style=\"display:flex;justify-content:space-between\"><span>الفني</span><b>" + booking.techName + "</b></div>" +
      "<div style=\"display:flex;justify-content:space-between\"><span>أجرة الفني</span><b>" + booking.price + " ر.س</b></div>" +
      "<p class=\"note\">الإجمالي هو أجرة الفني الذي اخترته فقط، وليس مجموع كل المشاكل.</p>" +
      "<div class=\"total\">" + Number(booking.price).toFixed(2) + " <span class=\"muted\" style=\"font-size:16px\">ر.س</span></div>";
    document.getElementById("d-who").textContent = booking.name + " · " + booking.phone;
    document.getElementById("d-where").textContent = booking.city + " · " + booking.district + " · " + booking.address;
    document.getElementById("d-when").textContent = booking.date + " · " + booking.time;
    var stars = document.getElementById("stars");
    var picked = booking.rating || 0;
    function paint() {
      stars.querySelectorAll("button").forEach(function (b) {
        b.classList.toggle("on", picked > 0 && Number(b.getAttribute("data-star")) <= picked);
        b.setAttribute("aria-checked", Number(b.getAttribute("data-star")) === picked ? "true" : "false");
      });
    }
    stars.addEventListener("click", function (e) {
      var b = e.target.closest("[data-star]");
      if (!b) return;
      picked = Number(b.getAttribute("data-star"));
      paint();
    });
    paint();
    document.getElementById("send-rating").addEventListener("click", function () {
      if (!picked) { toast("اختر عدد النجوم من 1 إلى 5"); return; }
      var all = load();
      for (var i = 0; i < all.length; i++) if (all[i].id === booking.id) all[i].rating = picked;
      save(all);
      toast("تم إرسال تقييم " + picked + " من 5");
    });
  }

  function renderList(root) {
    var list = load();
    if (!list.length) {
      root.innerHTML = "<div class=\"panel\"><h2>لا توجد حجوزات</h2><p class=\"muted\">احجز فنيًا وستظهر الزيارة هنا على هذا الجهاز.</p><a class=\"btn\" href=\"booking.html\">احجز الآن</a></div>";
      return;
    }
    root.innerHTML = list.map(function (b) {
      var svc = (SERVICES[b.service] || {}).title || "زيارة";
      return "<a class=\"card\" href=\"booking-details.html?id=" + encodeURIComponent(b.id) + "\"><div class=\"tag\">" + b.id + "</div><h3>" + svc + "</h3><p class=\"muted\">" + b.techName + " · " + b.price + " ر.س · " + b.city + " · " + b.district + "</p></a>";
    }).join("");
  }
})();
