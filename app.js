// 페이지 동작: 탭, 노선 줄(지역 고르기), 하트, 다녀온 곳 기록, 보내기 버튼
// 하트와 기록은 이 휴대폰(브라우저)에만 저장돼요.

const LIKE_KEY = "tokyo-trip-likes";
const VISIT_KEY = "tokyo-trip-visits";

let likes = new Set(readJson(LIKE_KEY, []));
let visits = readJson(VISIT_KEY, {}); // { 장소id: { date: "2027-03-02", stars: 4, memo: "..." } }
// 목록에서 지운 장소의 하트·기록은 정리 (숫자에 남지 않게)
const PLACE_IDS = new Set(PLACES.map((p) => p.id));
likes = new Set([...likes].filter((id) => PLACE_IDS.has(id)));
for (const id of Object.keys(visits)) if (!PLACE_IDS.has(id)) delete visits[id];

let currentTab = "spot";
let currentCat = "전체"; // 분류 (음식점·카페 등)
let currentRegion = "전체"; // 큰 지역
let currentArea = "전체"; // 그 안의 역
let editingId = null;
let editingStars = 0;

const $ = (id) => document.getElementById(id);
const AREA_ORDER = Object.keys(AREAS);
const REGION_ORDER = Object.keys(REGIONS);
const OTHER_REGION = "기타";

// 역 이름 → 큰 지역 이름
function regionOf(area) {
  return REGION_ORDER.find((r) => REGIONS[r].includes(area)) || OTHER_REGION;
}

const HEART_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.5 3.4 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" fill="currentColor"/></svg>`;
const HEART_LINE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.5 3.4 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function areaInfo(name) {
  return AREAS[name] || { code: "", num: "?", color: "#5D6779", station: "" };
}

function badge(name, size = "") {
  const a = areaInfo(name);
  return `<span class="badge ${size}" style="--c:${a.color}"><b>${a.code}</b><span>${a.num}</span></span>`;
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// "2027-03-02" → "3월 2일 (화)"
function prettyDate(iso, withDay = true) {
  const [y, m, d] = iso.split("-").map(Number);
  const day = "일월화수목금토"[new Date(y, m - 1, d).getDay()];
  return withDay ? `${m}월 ${d}일 (${day})` : `${m}.${d}`;
}

const starsText = (n) => "★".repeat(n) + "☆".repeat(5 - n);

// ── 저장 ──
function saveAll() {
  localStorage.setItem(LIKE_KEY, JSON.stringify([...likes]));
  localStorage.setItem(VISIT_KEY, JSON.stringify(visits));
  $("likeCount").textContent = likes.size;
  $("visitCount").textContent = Object.keys(visits).length;
  updateShareButton();
}

function updateShareButton() {
  if (currentTab === "visited") {
    const n = Object.keys(visits).length;
    $("shareBtn").textContent = n ? `다녀온 기록 ${n}곳 보내기` : "다녀온 기록 보내기";
  } else {
    $("shareBtn").textContent = likes.size ? `하트한 곳 ${likes.size}개 보내기` : "하트한 곳 보내기";
  }
}

// ── 목록 고르기 ──
function placesInTab() {
  if (currentTab === "liked") return PLACES.filter((p) => likes.has(p.id));
  if (currentTab === "visited") return PLACES.filter((p) => visits[p.id]);
  return PLACES.filter((p) => p.type === currentTab);
}

// 탭 + 분류까지 고른 목록 (지역 줄과 목록이 같이 써요)
function placesShown() {
  return placesInTab().filter((p) => currentCat === "전체" || p.cat === currentCat);
}

// 분류 버튼 줄: 가볼 곳·먹을 곳 탭에서만 보여요
function renderCats() {
  const row = $("cats");
  const cats = CATEGORIES[currentTab];
  if (!cats) {
    currentCat = "전체";
    row.hidden = true;
    row.innerHTML = "";
    return;
  }
  const inTab = placesInTab();
  const used = cats.filter((c) => inTab.some((p) => p.cat === c));
  if (!used.includes(currentCat)) currentCat = "전체";
  row.hidden = false;
  row.innerHTML = ["전체", ...used]
    .map(
      (c) =>
        `<button class="cat ${c === currentCat ? "is-active" : ""}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
    )
    .join("");
}

function mapUrl(p) {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(p.map || p.name);
}

// 구글 이미지 검색: 손님들이 올린 실제 사진을 볼 수 있어요 (사진을 가져오지 않고 길만 안내)
function photoSearchUrl(p) {
  return "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(p.map || p.jp || p.name);
}

function sortAreas(names) {
  const rank = (n) => (AREA_ORDER.includes(n) ? AREA_ORDER.indexOf(n) : 999);
  return [...new Set(names)].sort((a, b) => rank(a) - rank(b));
}

function sortRegions(names) {
  const rank = (n) => (REGION_ORDER.includes(n) ? REGION_ORDER.indexOf(n) : 999);
  return [...new Set(names)].sort((a, b) => rank(a) - rank(b));
}

// ── 그리기 ──
// 첫 줄: 큰 지역 / 둘째 줄: 고른 지역 안의 역
function renderRoute() {
  const inTab = placesShown();
  const regions = sortRegions(inTab.map((p) => regionOf(p.area)));
  if (!regions.includes(currentRegion)) currentRegion = "전체";

  const countIn = (r) => inTab.filter((p) => regionOf(p.area) === r).length;
  $("regions").innerHTML = [
    `<button class="region ${currentRegion === "전체" ? "is-active" : ""}" data-region="전체">전체 <span>${inTab.length}</span></button>`,
    ...regions.map(
      (r) =>
        `<button class="region ${r === currentRegion ? "is-active" : ""}" data-region="${escapeHtml(r)}">${escapeHtml(r)} <span>${countIn(r)}</span></button>`
    ),
  ].join("");

  // 지역을 고르기 전에는 역 줄을 숨겨요 (역이 너무 많아서)
  const route = $("route");
  if (currentRegion === "전체") {
    currentArea = "전체";
    route.hidden = true;
    route.innerHTML = "";
  } else {
    const areas = sortAreas(inTab.filter((p) => regionOf(p.area) === currentRegion).map((p) => p.area));
    if (!areas.includes(currentArea)) currentArea = "전체";
    route.hidden = false;
    route.innerHTML =
      `<button class="stop ${currentArea === "전체" ? "is-active" : ""}" data-area="전체">
        <span class="badge all">전체</span>
        <span class="stop-name">모두 보기</span>
      </button>` +
      areas
        .map(
          (a) => `
      <button class="stop ${a === currentArea ? "is-active" : ""}" data-area="${escapeHtml(a)}" style="--c:${areaInfo(a).color}">
        ${badge(a)}
        <span class="stop-name">${escapeHtml(a)}</span>
      </button>`
        )
        .join("");
  }

  // 고른 지역·역이 화면 밖에 있으면 가운데로 끌어오기
  centerActive($("regions"), ".region.is-active", currentRegion !== "전체");
  centerActive(route, ".stop.is-active", currentArea !== "전체");
}

function centerActive(row, selector, should) {
  const active = row.querySelector(selector);
  if (active && should) row.scrollLeft = active.offsetLeft - row.clientWidth / 2 + active.offsetWidth / 2;
  else if (!should) row.scrollLeft = 0;
}

function catTag(p) {
  return p.cat ? `<span class="cat-tag">${escapeHtml(p.cat)}</span>` : "";
}

function photoHtml(p) {
  const v = visits[p.id];
  const stamp = v ? `<div class="stamp"><b>다녀옴</b><span>${prettyDate(v.date, false)}</span></div>` : "";
  if (p.photo) {
    const credit = p.credit
      ? `<a class="photo-credit" href="${escapeHtml(p.creditUrl || "#")}" target="_blank" rel="noopener">사진: ${escapeHtml(p.credit)}</a>`
      : "";
    return `<div class="photo"><img src="${escapeHtml(p.photo)}"${p.photoPos ? ` style="object-position:${escapeHtml(p.photoPos)}"` : ""} alt="${escapeHtml(p.name)} 사진" loading="lazy">${credit}${catTag(p)}${stamp}</div>`;
  }
  const icon = p.dish && typeof DISH_ICON !== "undefined" ? DISH_ICON[p.dish] : "";
  if (icon) {
    return `<div class="photo none has-dish"><span class="dish-icon" aria-hidden="true">${icon}</span><span class="dish-text"><b class="dish-name">${escapeHtml(p.dish)}</b>${p.jp ? `<span class="dish-jp">${escapeHtml(p.jp)}</span>` : ""}</span>${catTag(p)}${stamp}</div>`;
  }
  return `<div class="photo none"><span class="photo-jp">${escapeHtml(p.jp || p.name)}</span>${catTag(p)}${stamp}</div>`;
}

function itemHtml(p) {
  const on = likes.has(p.id);
  const v = visits[p.id];
  const note = v
    ? `<p class="visit-note"><span class="stars-text" aria-label="별 ${v.stars}개">${starsText(v.stars)}</span>${escapeHtml(v.memo || "")}</p>`
    : "";
  return `
    <li class="item" style="--c:${areaInfo(p.area).color}">
      ${photoHtml(p)}
      <h3 class="item-name">${escapeHtml(p.name)}<span class="item-jp">${escapeHtml(p.jp || "")}</span></h3>
      <button class="heart ${on ? "is-on" : ""}" data-like="${p.id}" aria-pressed="${on}" aria-label="${escapeHtml(p.name)} 하트">${on ? HEART_SVG : HEART_LINE_SVG}</button>
      <p class="item-desc">${escapeHtml(p.desc)}</p>
      ${p.tip ? `<p class="item-tip">${escapeHtml(p.tip)}</p>` : ""}
      ${p.address ? `<p class="item-address"><span>${escapeHtml(p.address)}</span><button class="copy-btn" data-copy="${escapeHtml(p.address)}">주소 복사</button></p>` : ""}
      ${note}
      <div class="item-links">
        <a href="${mapUrl(p)}" target="_blank" rel="noopener">지도에서 보기</a>
        <a href="${photoSearchUrl(p)}" target="_blank" rel="noopener">사진 보기</a>
        ${p.insta ? `<a href="${escapeHtml(p.insta)}" target="_blank" rel="noopener">${p.instaName ? `인스타 ${escapeHtml(p.instaName)}` : "인스타 게시물"}</a>` : ""}
        <button class="visit-btn ${v ? "is-done" : ""}" data-visit="${p.id}">${v ? "기록 고치기" : "다녀왔어요"}</button>
      </div>
    </li>`;
}

function renderList() {
  const items = placesShown().filter(
    (p) =>
      (currentRegion === "전체" || regionOf(p.area) === currentRegion) &&
      (currentArea === "전체" || p.area === currentArea)
  );

  if (items.length === 0) {
    const msg = {
      liked: "가볼 곳이나 먹을 곳에서 하트를 누르면 여기에 모여요.",
      visited: "다녀온 곳에서 \"다녀왔어요\"를 누르면 날짜별로 여기에 모여요.",
    }[currentTab] || "이 분류·지역에 등록된 곳이 없어요.";
    $("list").innerHTML = `<p class="empty">${msg}</p>`;
    return;
  }

  // 다녀온 곳: 날짜별로 묶기 (최근 날짜가 위)
  if (currentTab === "visited") {
    const dates = [...new Set(items.map((p) => visits[p.id].date))].sort().reverse();
    $("list").innerHTML = dates
      .map((date) => {
        const group = items.filter((p) => visits[p.id].date === date);
        return `
        <section class="group">
          <div class="day-head"><h2>${prettyDate(date)}</h2><p>${group.length}곳</p></div>
          <ul class="items">${group.map(itemHtml).join("")}</ul>
        </section>`;
      })
      .join("");
    return;
  }

  // 나머지: 큰 지역 → 역 순서로 묶기
  const stationGroup = (area) => {
    const group = items.filter((p) => p.area === area);
    return `
      <section class="group">
        <div class="group-head">
          ${badge(area, "sm")}
          <div>
            <h2 class="group-title">${escapeHtml(area)}</h2>
            <p class="group-station">${escapeHtml(areaInfo(area).station)}</p>
          </div>
        </div>
        <ul class="items">${group.map(itemHtml).join("")}</ul>
      </section>`;
  };

  $("list").innerHTML = sortRegions(items.map((p) => regionOf(p.area)))
    .map((region) => {
      const inRegion = items.filter((p) => regionOf(p.area) === region);
      return `
      <div class="region-block">
        <h2 class="region-title">${escapeHtml(region)}<span>${inRegion.length}곳</span></h2>
        ${sortAreas(inRegion.map((p) => p.area)).map(stationGroup).join("")}
      </div>`;
    })
    .join("");
}

function render() {
  renderCats();
  renderRoute();
  renderList();
  updateShareButton();
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("is-show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("is-show"), 2000);
}

// ── 기록 창 ──
function drawStars() {
  $("visitStars").innerHTML = [1, 2, 3, 4, 5]
    .map(
      (n) =>
        `<button type="button" class="star ${n <= editingStars ? "is-on" : ""}" data-star="${n}" role="radio" aria-checked="${n === editingStars}" aria-label="별 ${n}개">★</button>`
    )
    .join("");
}

function openVisit(id) {
  const p = PLACES.find((x) => x.id === id);
  const v = visits[id];
  editingId = id;
  editingStars = v ? v.stars : 0;
  $("visitTitle").textContent = `${p.name} 다녀온 기록`;
  $("visitDate").value = v ? v.date : today();
  $("visitMemo").value = v ? v.memo : "";
  $("visitDelete").hidden = !v;
  drawStars();
  $("visitSheet").showModal();
}

$("visitStars").addEventListener("click", (e) => {
  const s = e.target.closest(".star");
  if (!s) return;
  editingStars = Number(s.dataset.star);
  drawStars();
});

$("visitForm").addEventListener("submit", () => {
  visits[editingId] = {
    date: $("visitDate").value || today(),
    stars: editingStars,
    memo: $("visitMemo").value.trim(),
  };
  saveAll();
  render();
  toast("기록을 저장했어요");
});

$("visitDelete").addEventListener("click", () => {
  delete visits[editingId];
  saveAll();
  render();
  $("visitSheet").close();
  toast("기록을 지웠어요");
});

$("visitCancel").addEventListener("click", () => $("visitSheet").close());

// ── 카톡으로 보낼 글 ──
function buildLikesText() {
  const picked = PLACES.filter((p) => likes.has(p.id));
  const spots = picked.filter((p) => p.type === "spot");
  const foods = picked.filter((p) => p.type === "food");
  const line = (p) => `- ${p.name} [${p.cat}] (${regionOf(p.area)} · ${p.area})`;

  let text = `${TRIP.title}, 내가 하트한 곳\n`;
  if (spots.length) text += `\n[가볼 곳]\n${spots.map(line).join("\n")}\n`;
  if (foods.length) text += `\n[먹을 곳]\n${foods.map(line).join("\n")}\n`;
  return text;
}

function buildVisitsText() {
  const done = PLACES.filter((p) => visits[p.id]).sort((a, b) => visits[a.id].date.localeCompare(visits[b.id].date));
  let text = `${TRIP.title}, 다녀온 기록\n`;
  let lastDate = "";
  for (const p of done) {
    const v = visits[p.id];
    if (v.date !== lastDate) {
      text += `\n[${prettyDate(v.date)}]\n`;
      lastDate = v.date;
    }
    text += `- ${p.name} ${starsText(v.stars)}${v.memo ? `\n  ${v.memo}` : ""}\n`;
  }
  return text;
}

async function share() {
  const isVisit = currentTab === "visited";
  if (isVisit && Object.keys(visits).length === 0) {
    toast("먼저 다녀온 곳을 기록해 주세요");
    return;
  }
  if (!isVisit && likes.size === 0) {
    toast("먼저 마음에 드는 곳에 하트를 눌러 주세요");
    return;
  }
  const text = isVisit ? buildVisitsText() : buildLikesText();

  // 아이폰·안드로이드: 휴대폰 공유 창(카톡 선택)을 띄워요
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if (e.name === "AbortError") return; // 공유 창을 그냥 닫은 경우
    }
  }
  // 공유 창이 없는 컴퓨터: 글을 복사해 둬요
  try {
    await navigator.clipboard.writeText(text);
    toast("복사했어요. 카톡에 붙여넣기 하세요");
  } catch {
    toast("복사하지 못했어요. 휴대폰에서 다시 눌러 주세요");
  }
}

// ── 버튼 연결 ──
document.querySelector(".tabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if (!btn) return;
  currentTab = btn.dataset.tab;
  currentCat = "전체";
  currentRegion = "전체";
  currentArea = "전체";
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("is-active", t === btn));
  render();
});

$("cats").addEventListener("click", (e) => {
  const btn = e.target.closest(".cat");
  if (!btn) return;
  currentCat = btn.dataset.cat;
  render();
});

$("regions").addEventListener("click", (e) => {
  const btn = e.target.closest(".region");
  if (!btn) return;
  currentRegion = btn.dataset.region;
  currentArea = "전체";
  render();
});

$("route").addEventListener("click", (e) => {
  const stop = e.target.closest(".stop");
  if (!stop) return;
  currentArea = stop.dataset.area;
  render();
});

$("list").addEventListener("click", (e) => {
  const heart = e.target.closest(".heart");
  if (heart) {
    const id = heart.dataset.like;
    if (likes.has(id)) likes.delete(id);
    else likes.add(id);
    saveAll();
    render();
    return;
  }
  const visitBtn = e.target.closest(".visit-btn");
  if (visitBtn) {
    openVisit(visitBtn.dataset.visit);
    return;
  }
  const copyBtn = e.target.closest(".copy-btn");
  if (copyBtn) {
    navigator.clipboard
      .writeText(copyBtn.dataset.copy)
      .then(() => toast("주소를 복사했어요"))
      .catch(() => toast("복사하지 못했어요. 주소를 길게 눌러 복사해 주세요"));
  }
});

$("shareBtn").addEventListener("click", share);

// 맨 위로 버튼: 조금 내려가면 나타나요
const toTop = $("toTop");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
window.addEventListener(
  "scroll",
  () => toTop.classList.toggle("is-show", window.scrollY > 600),
  { passive: true }
);
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }));

// ── 처음 화면 ──
$("title").textContent = TRIP.title;
$("dates").textContent = TRIP.dates;
document.title = TRIP.title;
saveAll();
render();
