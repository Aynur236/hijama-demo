(function () {
  var C = window.CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var DOW = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  var MON = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
  var state = { svc: C.services[0], day: null, time: null };
  var extra = []; // записи, добавленные в этой сессии

  var today = new Date(); today.setHours(0, 0, 0, 0);
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function key(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function hijriDay(d) {
    try {
      var p = new Intl.DateTimeFormat("ru-u-ca-islamic-umalqura-nu-latn", { day: "numeric" }).formatToParts(d);
      for (var i = 0; i < p.length; i++) if (p[i].type === "day") return parseInt(p[i].value, 10);
    } catch (e) {}
    return 0;
  }
  function isSunna(d) { var h = hijriDay(d); return h === 17 || h === 19 || h === 21; }
  function isOff(d, i) { return C.dayOffWeekdays.indexOf(d.getDay()) >= 0 || i === C.extraDaysOff[0] && C.extraDaysOff.indexOf(i) >= 0; }
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function isBusy(d, h) {
    if (extra.some(function (e) { return e.k === key(d) && e.h === h; })) return true;
    var x = hash(key(d) + ":" + h);
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; x = (x ^ (x >>> 16)) >>> 0;
    return x % 100 < 35;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmt(d) { return d.getDate() + " " + MON[d.getMonth()]; }
  function rub(n) { return n.toLocaleString("ru-RU") + " ₽"; }

  // услуги
  $("svc-list").innerHTML = C.services.map(function (s) {
    return '<div class="card"><b>' + s.name + '</b><p>' + s.desc + '</p><div class="meta"><span>' + s.dur + ' мин</span><span>' + rub(s.price) + ' · цена условная</span></div></div>';
  }).join("");
  function renderSvc() {
    $("svc-pick").innerHTML = C.services.map(function (s) {
      return '<button type="button" class="pill' + (s === state.svc ? " on" : "") + '" data-id="' + s.id + '">' + s.name + ' · ' + s.dur + ' мин</button>';
    }).join("");
  }
  $("svc-pick").addEventListener("click", function (e) {
    var b = e.target.closest("[data-id]"); if (!b) return;
    state.svc = C.services.filter(function (s) { return s.id === b.dataset.id; })[0];
    renderSvc();
  });

  // календарь
  function renderDays() {
    var html = DOW.map(function (n) { return '<div class="dow">' + n + '</div>'; }).join("");
    var lead = (today.getDay() + 6) % 7;
    for (var k = 0; k < lead; k++) html += '<div class="day empty"></div>';
    for (var i = 0; i < C.daysAhead; i++) {
      var d = addDays(today, i), off = isOff(d, i), su = isSunna(d);
      html += '<button type="button" class="day' + (off ? " off" : "") + (su && !off ? " sunna" : "") + (state.day && key(state.day) === key(d) ? " on" : "") +
        '" data-i="' + i + '"' + (off ? " disabled" : "") + '><b>' + d.getDate() + '</b><small>' + (off ? "выходной" : su ? "сунна" : MON[d.getMonth()].slice(0, 3)) + '</small></button>';
    }
    $("days").innerHTML = html;
  }
  $("days").addEventListener("click", function (e) {
    var b = e.target.closest("[data-i]"); if (!b || b.disabled) return;
    state.day = addDays(today, +b.dataset.i); state.time = null;
    renderDays(); renderSlots();
  });

  function renderSlots() {
    if (!state.day) return;
    var now = new Date(), out = "";
    for (var h = C.openHour; h < C.closeHour; h++) {
      var past = key(state.day) === key(today) && h <= now.getHours();
      var busy = past || isBusy(state.day, h);
      out += '<button type="button" class="slot' + (busy ? " busy" : "") + (state.time === h ? " on" : "") + '" data-h="' + h + '"' + (busy ? " disabled" : "") + '>' + pad(h) + ':00</button>';
    }
    $("slots").innerHTML = out + (isSunna(state.day) ? '<p class="hint">Этот день рекомендован по сунне.</p>' : "");
  }
  $("slots").addEventListener("click", function (e) {
    var b = e.target.closest("[data-h]"); if (!b || b.disabled) return;
    state.time = +b.dataset.h; renderSlots();
  });

  // форма
  function gender() { return document.querySelector("input[name=g]:checked").value; }
  document.querySelectorAll("input[name=g]").forEach(function (r) {
    r.addEventListener("change", function () { $("f-note").hidden = gender() !== "f"; });
  });
  var msg = "";
  $("form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!state.day || state.time === null) {
      alert("Выберите дату и время."); return;
    }
    var f = gender() === "f";
    msg = "Ассаламу алейкум! Хочу записаться.\n" +
      "Услуга: " + state.svc.name + " (" + state.svc.dur + " мин)\n" +
      "Дата: " + fmt(state.day) + ", " + pad(state.time) + ":00\n" +
      "Имя: " + $("f-name").value.trim() + "\n" +
      "Телефон: " + $("f-phone").value.trim() + "\n" +
      "Пациент: " + (f ? "женщина, запись к сестре-специалисту" : "мужчина");
    $("msg").textContent = msg;
    $("result").hidden = false;
    extra.push({ k: key(state.day), h: state.time, d: new Date(state.day), name: $("f-name").value.trim(), svc: state.svc.name, f: f });
    renderSlots(); renderMaster();
    $("result").scrollIntoView({ behavior: "smooth", block: "center" });
  });
  $("wa").addEventListener("click", function () {
    function go() { $("copied").hidden = false; window.open(C.waLink, "_blank", "noopener"); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg).then(go, go); else go();
  });

  // FAQ
  $("prep").innerHTML = C.prepare.map(function (t) { return "<li>" + t + "</li>"; }).join("");
  $("contra").innerHTML = C.contra.map(function (t) { return "<li>" + t + "</li>"; }).join("");

  // панель мастера
  function rows(dayN) {
    var d = addDays(today, dayN);
    var list = C.masterDemo.filter(function (r) { return r.day === dayN; }).map(function (r) { return { t: r.time, w: r.who, s: r.svc, n: false }; });
    extra.forEach(function (x) { if (key(x.d) === key(d)) list.push({ t: pad(x.h) + ":00", w: x.name + (x.f ? " (к сестре)" : ""), s: x.svc, n: true }); });
    list.sort(function (a, b) { return a.t < b.t ? -1 : 1; });
    if (isOff(d, dayN)) return '<li>Выходной</li>';
    return list.map(function (r) { return '<li class="' + (r.n ? "new" : "") + '"><b>' + r.t + '</b><span>' + r.w + ' · ' + r.s + (r.n ? " · новая" : "") + '</span></li>'; }).join("");
  }
  function renderMaster() {
    $("m-today").innerHTML = rows(0);
    $("m-tomorrow").innerHTML = rows(1);
    var off = "";
    for (var i = 0; i < C.daysAhead; i++) if (isOff(addDays(today, i), i)) { off = fmt(addDays(today, i)) + " (" + DOW[(addDays(today, i).getDay() + 6) % 7] + "), клиенты не могут записаться"; break; }
    $("m-off").textContent = off;
  }
  $("m-toggle").addEventListener("click", function () {
    var p = $("m-panel"); p.hidden = !p.hidden; this.setAttribute("aria-expanded", !p.hidden);
  });

  renderSvc(); renderDays(); renderMaster();
})();
