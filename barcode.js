"use strict";

((root) => {
  const HOST = "https://world.openfoodfacts.org";
  const FORMATS = ["ean_13", "ean_8", "upc_a"];
  const FIELDS = "code,product_name,product_name_ru,brands,nutrition,product_quantity_unit";
  const IDENTIFIER = "Racion-v5-Barcode-Prototype/0.1";
  let lastLookup = -Infinity;

  function normalizeCode(raw) {
    if (typeof raw !== "string" || raw.length > 40) return null;
    const digits = raw.replace(/\s+/g, "");
    if (!/^(?:\d{8}|\d{12}|\d{13})$/.test(digits) || /^0+$/.test(digits)) return null;
    const values = [...digits].map(Number);
    const check = values.pop();
    const sum = values.reverse().reduce((s, value, i) => s + value * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - sum % 10) % 10 === check ? digits : null;
  }

  function cleanText(value, max) {
    return typeof value === "string" ? value.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
  }

  // Read only explicitly sourced, as-sold values. Never infer mass from volume,
  // normalize a serving into 100 g, use prepared food, estimates or value_computed.
  function readNutrition(product) {
    const set = product?.nutrition?.aggregated_set;
    const per = set?.per;
    const exactUnits = per === "100g" || per === "100ml";
    const packagingUnit = cleanText(product?.product_quantity_unit, 12).toLowerCase();
    if (!exactUnits || set.preparation !== "as_sold" ||
        (per === "100g" && ["ml", "cl", "dl", "l"].includes(packagingUnit))) return null;
    const get = (key, unit, max) => {
      const field = set.nutrients?.[key];
      if (!field || field.source_per !== per || field.unit !== unit ||
          !["manufacturer", "packaging"].includes(field.source) ||
          (field.modifier !== undefined && field.modifier !== "" && field.modifier !== "=")) return null;
      const value = field.value;
      return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max ?
        Math.round(value * 100) / 100 : null;
    };
    const k = get("energy-kcal", "kcal", 900);
    if (k === null) return null;
    const p = get("proteins", "g", 100), f = get("fat", "g", 100), c = get("carbohydrates", "g", 100);
    if (p + f + c > 101) return null;
    return {unit: per === "100g" ? "g" : "ml", k, p, f, c};
  }

  function productFrom(payload, code) {
    if (payload?.result?.id === "product_not_found" || payload?.status === 0) return null;
    const product = payload?.product;
    const remote = normalizeCode(product?.code ?? payload?.code);
    if (!remote || code.padStart(13, "0") !== remote.padStart(13, "0")) throw new Error("response");
    const name = cleanText(product.product_name_ru, 64) || cleanText(product.product_name, 64);
    return {name, brand: cleanText(product.brands, 80), data: name ? readNutrition(product) : null};
  }

  async function lookup(code, signal, request = root.fetch.bind(root)) {
    if (!normalizeCode(code) || normalizeCode(code) !== code) throw new Error("invalid-code");
    const url = new URL("/api/v3.6/product/" + code, HOST);
    url.searchParams.set("fields", FIELDS);
    const response = await request(url.href, {
      method: "GET", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store",
      headers: {"Accept": "application/json", "X-User-Agent": IDENTIFIER}, signal
    });
    if (response.status === 404) return null;
    if (response.status === 429) throw new Error("rate");
    if (!response.ok) throw new Error("http");
    return productFrom(await response.json(), code);
  }

  const markup = '<section class="barcode-panel" aria-label="Поиск по штрихкоду">' +
    '<p class="barcode-intro">Введи цифры с упаковки или считай их камерой.</p>' +
    '<label for="barcode-number">Штрихкод (EAN или UPC)</label>' +
    '<div class="barcode-input"><input id="barcode-number" name="barcode" type="text" inputmode="numeric" maxlength="24" autocomplete="off" spellcheck="false" aria-describedby="barcode-privacy barcode-status" placeholder="Например, 3017620422003">' +
    '<button type="submit" class="primary" data-barcode="search">Найти</button></div>' +
    '<div class="barcode-buttons"><button type="button" class="secondary" data-barcode="camera" aria-controls="barcode-view" aria-expanded="false">Включить камеру</button>' +
    '<button type="button" class="secondary" data-barcode="manual">Ввести с этикетки</button></div>' +
    '<div id="barcode-view" class="barcode-view" hidden><video muted playsinline aria-label="Предпросмотр камеры для штрихкода"></video><span aria-hidden="true"></span></div>' +
    '<p id="barcode-privacy" class="hint">Кадры не отправляются. При поиске в Open Food Facts уходят только цифры кода, не данные дневника.</p>' +
    '<p id="barcode-status" role="status" aria-live="polite"></p><div class="barcode-result" hidden></div></section>';

  function mount(form, sheet, {onManual, onPick}) {
    const $ = sel => form.querySelector(sel);
    const input = $("#barcode-number"), search = $('[data-barcode="search"]'), camera = $('[data-barcode="camera"]'),
      manual = $('[data-barcode="manual"]'), video = $("video"), view = $("#barcode-view"),
      status = $("#barcode-status"), result = $(".barcode-result");
    const life = new AbortController();
    const listen = {signal: life.signal};
    let pending = null, stream = null, capture = false, token = 0, tick = 0, cameraTimeout = 0;
    function message(text = "") { status.textContent = text; }
    function clearResult() { result.hidden = true; result.replaceChildren(); }
    function stopLookup() {
      if (pending) {
        clearTimeout(pending.timer);
        pending.controller.abort();
        pending = null;
      }
      search.disabled = false;
    }
    const stopTracks = media => media?.getTracks().forEach(track => track.stop());
    function stopCamera() {
      ++token;
      capture = false;
      clearTimeout(tick);
      clearTimeout(cameraTimeout);
      stopTracks(stream);
      stream = null;
      if (video.srcObject) { video.pause(); video.srcObject = null; }
      view.hidden = true;
      camera.textContent = "Включить камеру";
      camera.setAttribute("aria-expanded", "false");
    }
    function dispose() {
      if (life.signal.aborted) return;
      life.abort();
      stopLookup();
      stopCamera();
      form.onsubmit = null;
    }

    function show(item, code) {
      const element = (tag, text, cls = "") => {
        const node = document.createElement(tag);
        node.textContent = text;
        if (cls) node.className = cls;
        return node;
      };
      result.append(element("p", "РЕЗУЛЬТАТ ПОИСКА", "barcode-kicker"),
        element("h3", item.name || "Без названия в базе"));
      if (item.brand) result.append(element("p", item.brand, "barcode-brand"));
      const link = element("a", "Источник: Open Food Facts · ODbL", "barcode-source");
      link.href = HOST + "/product/" + code; link.target = "_blank"; link.rel = "noopener noreferrer";
      result.append(link);
      if (!item.data) {
        result.append(element("p", "Нет надёжных данных на 100 г или 100 мл. Введи цифры с этикетки: из базы ничего не подставится.", "barcode-caution"));
      } else {
        const {unit, k, p, f, c} = item.data;
        result.append(element("p", "На " + (unit === "g" ? "100 г" : "100 мл"), "barcode-basis"));
        const list = element("dl", "", "barcode-nutri");
        const format = n => n === null ? "—" : n.toLocaleString("ru-RU", {maximumFractionDigits: 3});
        for (const [label, value] of [["Ккал", k], ["Белки, г", p], ["Жиры, г", f], ["Углеводы, г", c]]) {
          const cell = document.createElement("div");
          cell.append(element("dt", label), element("dd", format(value)));
          list.append(cell);
        }
        result.append(list);
        if ([p, f, c].some(n => n === null)) result.append(element("p", "Прочерки — нет подтверждённых значений, не нули.", "hint"));
        const confirm = element("label", "", "checkbox barcode-confirm");
        const check = document.createElement("input"); check.type = "checkbox"; check.id = "barcode-confirm";
        confirm.append(check, document.createTextNode("Проверил название, единицы и цифры по этикетке"));
        const apply = element("button", "Перенести в форму", "primary");
        apply.type = "button"; apply.disabled = true; apply.dataset.barcode = "apply";
        check.addEventListener("change", () => { apply.disabled = !check.checked; });
        apply.addEventListener("click", () => {
          if (!check.checked || life.signal.aborted || !sheet.open || normalizeCode(input.value) !== code) return;
          const values = {name: item.name, ...item.data, estimated: false, barcodeSource: code};
          dispose(); onPick(values);
        });
        result.append(confirm, apply);
      }
      result.hidden = false;
    }

    form.onsubmit = async event => {
      event.preventDefault();
      if (pending || life.signal.aborted) return;
      const code = normalizeCode(input.value);
      clearResult();
      input.removeAttribute("aria-invalid");
      if (!code) {
        input.setAttribute("aria-invalid", "true");
        message("Проверь код: нужно 8, 12 или 13 цифр и правильная последняя цифра.");
        input.focus();
        return;
      }
      if (performance.now() - lastLookup < 4500) {
        message("Подожди несколько секунд перед новым поиском.");
        return;
      }
      lastLookup = performance.now();
      stopCamera();
      input.value = code;
      const job = {controller: new AbortController(), timer: 0};
      pending = job;
      search.disabled = true;
      message("Ищу в Open Food Facts…");
      job.timer = setTimeout(() => job.controller.abort(), 9000);
      try {
        const item = await lookup(code, job.controller.signal);
        if (pending !== job || life.signal.aborted || !sheet.open) return;
        if (!item) { message("Продукт не найден. Можно ввести данные с этикетки."); return; }
        message("Карточка найдена. Сверь её с упаковкой.");
        show(item, code);
      } catch (error) {
        if (pending !== job || life.signal.aborted || !sheet.open) return;
        message(error?.message === "rate" ? "Слишком много запросов. Попробуй позже или введи цифры с этикетки." :
          "Не удалось связаться с базой. Проверь интернет или введи цифры с этикетки.");
      } finally {
        clearTimeout(job.timer);
        if (pending === job) { pending = null; search.disabled = false; }
      }
    };
    input.addEventListener("input", () => {
      stopLookup(); clearResult();
      input.removeAttribute("aria-invalid");
      message();
    }, listen);
    manual.addEventListener("click", () => { dispose(); onManual(); }, listen);
    camera.addEventListener("click", async () => {
      if (capture) { stopCamera(); message("Камера выключена. Можешь ввести код вручную."); return; }
      const Detector = root.BarcodeDetector;
      if (!root.isSecureContext || !root.navigator.mediaDevices?.getUserMedia || typeof Detector?.getSupportedFormats !== "function") {
        message("В этом браузере сканирование недоступно. Введи цифры штрихкода вручную.");
        input.focus();
        return;
      }
      stopLookup(); clearResult(); capture = true;
      const run = ++token;
      const fresh = () => !life.signal.aborted && run === token && sheet.open && !document.hidden;
      camera.textContent = "Выключить камеру";
      message("Разреши доступ к камере.");
      cameraTimeout = setTimeout(() => {
        if (fresh()) { stopCamera(); message("Не получилось считать код. Попробуй ещё раз или введи цифры вручную."); }
      }, 30000);
      try {
        const supported = await Detector.getSupportedFormats();
        if (!fresh()) return;
        const formats = FORMATS.filter(format => supported.includes(format));
        if (!formats.length) {
          stopCamera(); message("Камера не поддерживает эти штрихкоды. Введи цифры вручную."); return;
        }
        const detector = new Detector({formats});
        const media = await root.navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: "environment"}}, audio: false});
        if (!fresh()) { stopTracks(media); return; }
        stream = media;
        for (const track of media.getTracks()) track.addEventListener("ended", () => {
          if (fresh()) { stopCamera(); message("Доступ к камере пропал. Можно ввести код вручную."); }
        }, {once: true, signal: life.signal});
        video.srcObject = media;
        view.hidden = false; camera.setAttribute("aria-expanded", "true");
        await video.play();
        if (!fresh()) return;
        message("Наведи камеру на один штрихкод.");
        async function scan() {
          if (!fresh()) return;
          try {
            const found = video.readyState >= 2 ? await detector.detect(video) : [];
            if (!fresh()) return;
            const codes = [...new Set(found.filter(x => formats.includes(x.format)).map(x => normalizeCode(x.rawValue)).filter(Boolean))];
            if (codes.length === 1) {
              input.value = codes[0];
              input.removeAttribute("aria-invalid");
              stopCamera(); message("Код считан. Сверь цифры и нажми «Найти».");
              search.focus();
              return;
            }
          } catch {
            if (!fresh()) return;
            stopCamera(); message("Не получилось распознать штрихкод. Введи его вручную.");
            return;
          }
          tick = setTimeout(scan, 180);
        }
        scan();
      } catch (error) {
        if (!fresh()) return;
        stopCamera();
        message(error?.name === "NotAllowedError" ? "Доступ к камере не разрешён. Введи цифры вручную." :
          "Камера недоступна. Введи цифры вручную.");
        input.focus();
      }
    }, listen);
    sheet.addEventListener("close", dispose, {...listen, once: true});
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && capture) { stopCamera(); message("Камера выключена. Можешь включить её снова."); }
    }, listen);
    root.addEventListener("pagehide", () => {
      dispose();
      if (sheet.open) sheet.close();
    }, {...listen, once: true});
    return dispose;
  }

  const api = Object.freeze({normalizeCode, readNutrition, productFrom, lookup, markup, mount});
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RacionBarcode = api;
})(globalThis);

