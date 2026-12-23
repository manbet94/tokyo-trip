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
let query = ""; // 검색어
const NEAR = "__near"; // 지역 줄의 "가까운 순" 버튼
// 가까운 순 버튼의 지도 핀 그림
const PIN_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21.5s-6.5-6-6.5-11.5a6.5 6.5 0 1 1 13 0c0 5.5-6.5 11.5-6.5 11.5z"/><circle cx="12" cy="10" r="2.3"/></svg>`;
let myAcc = 0; // 내 위치의 오차 (미터)
let myPos = null; // 내 위치 [위도, 경도]. 휴대폰 안에만 두고 어디에도 보내지 않아요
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

// 검색: 띄어쓰기·대소문자를 무시하고, 가타카나는 히라가나로 바꿔서 비교해요
function normalize(text) {
  return String(text || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s·・()（）\-]/g, "");
}

// 장소 하나에서 찾을 글자들 (이름, 일본어, 역 이름, 음식, 분류, 설명, 주소, 출처)
const searchText = new Map();
function searchTextOf(p) {
  if (!searchText.has(p.id)) {
    const from = p.from || "insta";
    const src = { both: "인스타 타베로그 tabelog", tabelog: "타베로그 tabelog", insta: "인스타" }[from] || "";
    const parts = [p.name, p.jp, p.area, p.dish, p.cat, p.desc, p.tip, p.address, p.map, src];
    searchText.set(p.id, normalize(parts.join(" ")));
  }
  return searchText.get(p.id);
}

// 검색어를 띄어 쓰면 모든 낱말이 들어 있는 곳만 보여요 (예: "긴자 돈카츠")
function matchesQuery(p) {
  const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  return words.every((w) => searchTextOf(p).includes(w));
}

// 탭 + 분류 + 검색어까지 고른 목록 (지역 줄과 목록이 같이 써요)
function placesShown() {
  return placesInTab().filter((p) => (currentCat === "전체" || p.cat === currentCat) && matchesQuery(p));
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

// ── 내 위치에서 거리 ──
// 장소 좌표: 장소에 ll 이 있으면 그것, 없으면 COORDS 표, 그것도 없으면 역 좌표
function placeLL(p) {
  if (p.ll) return p.ll;
  if (typeof COORDS !== "undefined" && COORDS[p.id]) return COORDS[p.id];
  if (typeof STATION_LL !== "undefined" && STATION_LL[p.area]) return STATION_LL[p.area];
  return null;
}
// 두 지점 사이 직선거리 (km)
function distKm(a, b) {
  const t = Math.PI / 180;
  const dLat = (b[0] - a[0]) * t;
  const dLng = (b[1] - a[1]) * t;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
}
// 정확한 좌표가 없어 역 좌표로 대신 잰 곳
function byStation(p) {
  return !p.ll && !(typeof COORDS !== "undefined" && COORDS[p.id]);
}
function distOf(p) {
  const ll = placeLL(p);
  return myPos && ll ? distKm(myPos, ll) : Infinity;
}
function prettyDist(km) {
  if (!isFinite(km)) return "";
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)}m`;
  if (km < 10) return `${km.toFixed(1)}km`;
  return `${Math.round(km).toLocaleString()}km`;
}
// 내 위치가 어디로 잡혔는지 알려 주는 상자. 동네 이름은 휴대폰 안의 역 좌표로 계산해요
// (위치가 밖으로 나가는 건 "지도에서 확인"을 직접 눌렀을 때뿐이에요)
function whereHtml() {
  const [area, ll] = Object.entries(STATION_LL).sort((a, b) => distKm(myPos, a[1]) - distKm(myPos, b[1]))[0];
  const km = distKm(myPos, ll);
  const place = km > 100
    ? `도쿄에서 약 ${Math.round(distKm(myPos, STATION_LL["도쿄역"])).toLocaleString()}km 떨어진 곳`
    : km > 3 ? `${area}에서 약 ${prettyDist(km)} 떨어진 곳` : `${area} 근처 (약 ${prettyDist(km)} 거리)`;
  const map = `https://www.google.com/maps/search/?api=1&query=${myPos[0].toFixed(6)},${myPos[1].toFixed(6)}`;
  return `
    <div class="where">
      <p class="where-place">${PIN_SVG}<span>내 위치: <b>${escapeHtml(place)}</b></span></p>
      ${myAcc ? `<p class="where-acc">오차 약 ${prettyDist(myAcc / 1000)}${myAcc > 500 ? ". 위치가 대략적으로만 잡혔어요. 휴대폰 설정에서 '정확한 위치'를 켜고 다시 찾아 보세요." : ""}</p>` : ""}
      <p class="where-links">
        <a href="${map}" target="_blank" rel="noopener">지도에서 확인</a>
        <button type="button" data-find-again>다시 찾기</button>
      </p>
    </div>`;
}

function findMe() {
  if (!navigator.geolocation) {
    toast("이 브라우저는 위치를 쓸 수 없어요");
    return;
  }
  toast("내 위치를 찾는 중…");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      myPos = [pos.coords.latitude, pos.coords.longitude];
      myAcc = pos.coords.accuracy || 0;
      currentRegion = NEAR;
      currentArea = "전체";
      render();
      window.scrollTo({ top: 0 });
    },
    (err) => {
      toast(err.code === 1 ? "위치 사용을 허용해야 가까운 순으로 볼 수 있어요" : "위치를 찾지 못했어요. 잠시 뒤 다시 눌러 주세요");
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
}

// ── 그리기 ──
// 첫 줄: 큰 지역 / 둘째 줄: 고른 지역 안의 역
function renderRoute() {
  const inTab = placesShown();
  const regions = sortRegions(inTab.map((p) => regionOf(p.area)));
  const canNear = currentTab !== "visited";
  if (!regions.includes(currentRegion) && !(currentRegion === NEAR && canNear)) currentRegion = "전체";

  const countIn = (r) => inTab.filter((p) => regionOf(p.area) === r).length;
  $("regions").innerHTML = [
    canNear
      ? `<button class="region region-near ${currentRegion === NEAR ? "is-active" : ""}" data-region="${NEAR}" aria-label="내 위치에서 가까운 순으로 보기">${PIN_SVG}가까운 순</button>`
      : "",
    `<button class="region ${currentRegion === "전체" ? "is-active" : ""}" data-region="전체">전체 <span>${inTab.length}</span></button>`,
    ...regions.map(
      (r) =>
        `<button class="region ${r === currentRegion ? "is-active" : ""}" data-region="${escapeHtml(r)}">${escapeHtml(r)} <span>${countIn(r)}</span></button>`
    ),
  ].join("");

  // 지역을 고르기 전에는 역 줄을 숨겨요 (역이 너무 많아서)
  const route = $("route");
  if (currentRegion === "전체" || currentRegion === NEAR) {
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
  centerActive($("regions"), ".region.is-active", currentRegion !== "전체" && currentRegion !== NEAR);
  centerActive(route, ".stop.is-active", currentArea !== "전체");
}

function centerActive(row, selector, should) {
  const active = row.querySelector(selector);
  if (active && should) row.scrollLeft = active.offsetLeft - row.clientWidth / 2 + active.offsetWidth / 2;
  else if (!should) row.scrollLeft = 0;
}


// 버튼에 쓰는 작은 그림들
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  photo: icon('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.5"/><path d="m4 17 5-4 3.5 2.5L16 12l4.5 4"/>'),
  shop: icon('<path d="M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 3c-2 1.500-3 4-3 7v3h3m0-10v18"/>'),
  done: icon('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
  eye: icon('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
  expand: icon('<path d="M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6"/>'),
};

// 사진 없는 "가볼 곳"에 쓰는 분류 그림
const CAT_ICON = {
  "신사·절": "⛩️", "미술관·박물관": "🖼️", "건축·명소": "🏙️", "전망·사진 명소": "📸",
  "겨울 일루미네이션": "✨", "쇼핑·거리 구경": "🛍️", "밤·공연": "🎷",
};

// 카드 왼쪽의 작은 사진. 누르면 크게 보여요. 사진이 없으면 그림
function thumbHtml(p) {
  const v = visits[p.id];
  const stamp = v ? `<span class="stamp">다녀옴 ${prettyDate(v.date, false)}</span>` : "";
  if (p.photo) {
    return `<button type="button" class="thumb" data-photo="${p.id}" aria-label="${escapeHtml(p.name)} 사진 크게 보기"><img src="${escapeHtml(p.photo)}"${p.photoPos ? ` style="object-position:${escapeHtml(p.photoPos)}"` : ""} alt="" loading="lazy"><span class="thumb-expand">${ICON.expand}</span>${stamp}</button>`;
  }
  return `<div class="thumb none"><span aria-hidden="true">${DISH_ICON[p.dish] || CAT_ICON[p.cat] || "📍"}</span>${stamp}</div>`;
}

// 어디서 본 곳인지. 누르는 게 아니라 설명이에요
function sourceHtml(p) {
  const text = { insta: "인스타", tabelog: "타베로그", both: "인스타·타베로그" }[p.from || "insta"];
  return text ? `<p class="item-src">${ICON.eye}${text}에서 봤어요</p>` : "";
}

// 이름 뒤 괄호는 작고 흐리게: "스톤 (야키카레)"
function nameHtml(p) {
  const m = p.name.match(/^(.*\S)\s*(\([^()]*\))$/);
  return m ? `${escapeHtml(m[1])} <small>${escapeHtml(m[2])}</small>` : escapeHtml(p.name);
}

function itemHtml(p) {
  const on = likes.has(p.id);
  const v = visits[p.id];
  const note = v
    ? `<p class="visit-note"><span class="stars-text" aria-label="별 ${v.stars}개">${starsText(v.stars)}</span>${escapeHtml(v.memo || "")}</p>`
    : "";
  return `
    <li class="item" style="--c:${areaInfo(p.area).color}">
      <div class="item-head">
        ${thumbHtml(p)}
        <div class="item-title">
          <p class="item-meta"><b>${escapeHtml(p.area)}</b>${escapeHtml(p.dish || p.cat)}</p>
          <h3 class="item-name">${nameHtml(p)}</h3>
          ${p.jp ? `<p class="item-jp">${escapeHtml(p.jp)}</p>` : ""}
          ${currentRegion === NEAR && myPos ? `<p class="item-dist"><b>${prettyDist(distOf(p))}</b> ${byStation(p) ? "역 기준 거리" : "직선거리"}</p>` : ""}
          ${sourceHtml(p)}
        </div>
        <button class="heart ${on ? "is-on" : ""}" data-like="${p.id}" aria-pressed="${on}" aria-label="${escapeHtml(p.name)} 하트">${on ? HEART_SVG : HEART_LINE_SVG}</button>
      </div>
      <p class="item-desc">${escapeHtml(p.desc)}</p>
      ${p.tip ? `<p class="item-tip">${escapeHtml(p.tip)}</p>` : ""}
      ${p.address ? `<p class="item-address"><span>${escapeHtml(p.address)}</span><button class="copy-btn" data-copy="${escapeHtml(p.address)}">주소 복사</button></p>` : ""}
      ${note}
      <div class="item-links">
        <a href="${mapUrl(p)}" target="_blank" rel="noopener">${PIN_SVG}지도</a>
        <a href="${photoSearchUrl(p)}" target="_blank" rel="noopener">${ICON.photo}사진</a>
        ${p.tabelog ? `<a href="${escapeHtml(p.tabelog)}" target="_blank" rel="noopener">${ICON.shop}타베로그</a>` : ""}
        ${p.insta ? `<a href="${escapeHtml(p.insta)}" target="_blank" rel="noopener">인스타</a>` : ""}
        <button class="visit-btn ${v ? "is-done" : ""}" data-visit="${p.id}">${ICON.done}${v ? "기록 고치기" : "다녀왔어요"}</button>
      </div>
    </li>`;
}

// ── 사진 크게 보기 ──
function openPhoto(id) {
  const p = PLACES.find((x) => x.id === id);
  if (!p || !p.photo) return;
  $("photoBig").src = p.photo;
  $("photoBig").alt = `${p.name} 사진`;
  $("photoName").textContent = p.name;
  $("photoCredit").textContent = p.credit ? `사진: ${p.credit}` : "";
  $("photoCredit").href = p.creditUrl || "#";
  $("photoCredit").hidden = !p.credit;
  $("photoSheet").showModal();
}
// 링크(사진 출처)만 빼고 어디를 눌러도 닫혀요
$("photoSheet").addEventListener("click", (e) => {
  if (!e.target.closest("a")) $("photoSheet").close();
});

function renderList() {
  const items = placesShown().filter(
    (p) =>
      (currentRegion === "전체" || currentRegion === NEAR || regionOf(p.area) === currentRegion) &&
      (currentArea === "전체" || p.area === currentArea)
  );

  const where = currentRegion === NEAR && myPos ? whereHtml() : "";

  if (items.length === 0) {
    const msg = {
      liked: "가볼 곳이나 먹을 곳에서 하트를 누르면 여기에 모여요.",
      visited: "다녀온 곳에서 \"다녀왔어요\"를 누르면 날짜별로 여기에 모여요.",
    }[currentTab] || "이 분류·지역에 등록된 곳이 없어요.";
    if (query.trim()) {
      $("list").innerHTML = `${where}<p class="empty">'${escapeHtml(query.trim())}'에 맞는 곳이 없어요.<br>다른 말로 찾거나, 분류를 '전체'로 바꿔 보세요.</p>`;
      return;
    }
    $("list").innerHTML = `${where}<p class="empty">${msg}</p>`;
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

  // 가까운 순: 묶지 않고 거리 순서대로 한 줄
  if (currentRegion === NEAR && myPos) {
    const sorted = [...items].sort((a, b) => distOf(a) - distOf(b));
    const far = distOf(sorted[0]) > 100;
    $("list").innerHTML = `
      ${where}
      <div class="region-block">
        <h2 class="region-title">내 위치에서 가까운 순<span>${sorted.length}곳</span></h2>
        ${far ? `<p class="near-note">지금 도쿄에서 멀리 있어서 거리가 크게 나와요. 도쿄에 가면 제대로 쓸 수 있어요.</p>` : ""}
        <ul class="items items-near">${sorted.map(itemHtml).join("")}</ul>
      </div>`;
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

// 검색 결과 개수 줄
function renderSearchCount() {
  const on = query.trim() !== "";
  $("searchClear").hidden = query === "";
  $("searchCount").hidden = !on;
  if (on) $("searchCount").textContent = `검색 결과 ${placesShown().length}곳`;
}

function render() {
  renderCats();
  renderRoute();
  renderList();
  renderSearchCount();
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

// 검색칸: 글자를 칠 때마다 바로 걸러요. 새로 찾기 시작하면 지역은 "전체"로
$("searchInput").addEventListener("input", (e) => {
  const was = query.trim();
  query = e.target.value;
  if (!was && query.trim() && currentRegion !== NEAR) {
    currentRegion = "전체";
    currentArea = "전체";
  }
  render();
});
$("searchInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") e.target.blur(); // 휴대폰 자판 내리기
});
$("searchClear").addEventListener("click", () => {
  query = "";
  $("searchInput").value = "";
  render();
  $("searchInput").focus();
});

$("list").addEventListener("click", (e) => {
  if (e.target.closest("[data-find-again]")) findMe();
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
  if (btn.dataset.region === NEAR) {
    findMe(); // 누를 때마다 위치를 새로 찾아요
    return;
  }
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
  const thumb = e.target.closest("[data-photo]");
  if (thumb) {
    openPhoto(thumb.dataset.photo);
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
