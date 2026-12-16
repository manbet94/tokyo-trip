// 도쿄 여행 장소·맛집 목록
// 새 장소를 추가할 때는 아래 { ... } 묶음 하나를 복사해서 내용만 바꾸면 돼요.
//
// type   : "spot" (추천 장소) 또는 "food" (맛집)
// area   : 지역 이름 (분류 버튼에 그대로 나와요)
// photo  : 사진 파일 (images 폴더 안). 없으면 "" → 노선 색 그림이 대신 나와요
// credit : 사진 찍은 사람과 사용 허락 종류 (위키미디어 사진일 때)
// insta  : 인스타 주소 (게시물이나 계정. 없으면 "" 로 비워 두기)
// instaName : 인스타 버튼에 보일 이름 (예: "@whereu_at"). 없으면 "인스타 게시물"
// address: 가게 주소 (카드에 보이고 복사할 수 있어요. 없으면 빼도 돼요)
// map    : 구글 지도에서 찾을 말. 주소가 있으면 주소를 넣는 게 가장 정확해요

const TRIP = {
  title: "도쿄 여행",
  dates: "날짜 미정",
};

// 지역마다 가까운 역 번호와 노선 색 (도쿄 지하철 표지판과 같은 색)
// 새 지역을 추가하면 여기에도 한 줄 넣어 주세요. 순서대로 위쪽 노선 줄에 나와요.
const AREAS = {
  "아사쿠사": { code: "G", num: "19", color: "#F39700", station: "긴자선 아사쿠사역" },
  "교바시":   { code: "G", num: "10", color: "#F39700", station: "긴자선 교바시역" },
  "긴자":     { code: "G", num: "09", color: "#F39700", station: "긴자선 긴자역" },
  "츠키지":   { code: "H", num: "11", color: "#9CAEB7", station: "히비야선 츠키지역" },
  "도요스":   { code: "Y", num: "22", color: "#C1A470", station: "유라쿠초선 도요스역" },
  "니시아자부": { code: "H", num: "04", color: "#9CAEB7", station: "히비야선 롯폰기역에서 걸어서" },
  "하라주쿠": { code: "JY", num: "19", color: "#80C241", station: "JR 야마노테선 하라주쿠역" },
  "시부야":   { code: "G", num: "01", color: "#F39700", station: "긴자선 시부야역" },
};

const PLACES = [
  // ── 추천 장소 ──
  {
    id: "sensoji",
    type: "spot",
    name: "센소지",
    jp: "浅草寺",
    area: "아사쿠사",
    photo: "images/sensoji.jpg",
    credit: "Akonnchiroll, CC0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Sensoji_2023.jpg",
    desc: "도쿄에서 가장 오래된 절. 빨간 본당과 큰 등이 달린 카미나리몬 앞에서 사진 찍기.",
    tip: "아침 일찍 가면 사람이 적어요",
    insta: "",
    map: "浅草寺",
  },
  {
    id: "shibuya-sky",
    type: "spot",
    name: "시부야 스카이",
    jp: "SHIBUYA SKY",
    area: "시부야",
    photo: "images/shibuya-sky.jpg",
    photoPos: "center 5%",
    credit: "Sakura Torch, CC BY-SA 4.0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:SHIBUYA_SCRAMBLE_SQUARE_East_Tower.jpg",
    desc: "건물 옥상 전망대. 해 질 무렵 도쿄 전체가 노을에 물드는 걸 볼 수 있어요.",
    tip: "해 지는 시간 표는 미리 예약",
    insta: "",
    map: "SHIBUYA SKY",
  },
  {
    id: "meiji",
    type: "spot",
    name: "메이지 신궁",
    jp: "明治神宮",
    area: "하라주쿠",
    photo: "images/meiji.jpg",
    credit: "Akonnchiroll, CC BY-SA 4.0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Meiji_Jingu_2023-3.jpg",
    desc: "도심 한가운데 있는 큰 숲길 신사. 시끄러운 하라주쿠 바로 옆인데 조용해요.",
    tip: "다케시타 거리랑 같이 둘러보기",
    insta: "",
    map: "明治神宮",
  },
  {
    id: "teamlab",
    type: "spot",
    name: "팀랩 플래닛",
    jp: "teamLab Planets",
    area: "도요스",
    photo: "images/teamlab.jpg",
    credit: "Syced, CC0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Teamlab_toyosu.jpg",
    desc: "물 위를 맨발로 걸으며 빛과 꽃 속을 지나가는 전시. 사진이 정말 예쁘게 나와요.",
    tip: "반바지나 걷기 편한 바지 추천",
    insta: "",
    map: "teamLab Planets TOKYO",
  },

  // ── 맛집 ──
  // 인스타 @whereu_at 추천 (11월 27일 게시물 "도쿄 점심 코스")
  {
    id: "isehiro",
    type: "food",
    name: "이세히로 교바시 본점",
    jp: "伊勢廣",
    area: "교바시",
    desc: "숯불 야키토리 노포. 점심에만 파는 야키토리동이 유명해요. 숯 향이 진하고 은은하게 달고 짭짤한 소스가 밥이랑 잘 어울린대요.",
    tip: "야키토리동은 점심에만 팔아요",
    photo: "",
    credit: "",
    creditUrl: "",
    insta: "",
    address: "1 Chome-4-9 Kyobashi, Chuo City, Tokyo 104-0031",
    map: "1 Chome-4-9 Kyobashi, Chuo City, Tokyo 104-0031",
  },
  {
    id: "tokaitei",
    type: "food",
    name: "토카이테이",
    jp: "",
    area: "니시아자부",
    desc: "야키니쿠(고기구이) 집. 점심 한상 구성이 알차고, 밑반찬이 모양도 맛도 한식 같아서 밥이랑 먹기 좋대요. 가격도 괜찮은 편.",
    tip: "점심 한상 추천. 고기는 간이 되어 나와요",
    photo: "",
    credit: "",
    creditUrl: "",
    insta: "",
    address: "1 Chome-13-16 Nishiazabu, Minato City, Tokyo 106-0031",
    map: "1 Chome-13-16 Nishiazabu, Minato City, Tokyo 106-0031",
  },
  {
    id: "afuri",
    type: "food",
    name: "아후리",
    jp: "AFURI",
    area: "하라주쿠",
    photo: "",
    credit: "",
    creditUrl: "",
    desc: "유자 향이 나는 맑은 소금 라멘. 진한 라멘이 부담스러울 때 딱 좋아요.",
    tip: "유자시오 라멘",
    insta: "",
    map: "AFURI 原宿",
  },
  {
    id: "motomura",
    type: "food",
    name: "규카츠 모토무라",
    jp: "牛かつ もと村",
    area: "시부야",
    photo: "",
    credit: "",
    creditUrl: "",
    desc: "겉만 살짝 튀긴 소고기 카츠를 작은 돌판에 직접 구워 먹는 집.",
    tip: "줄이 길어서 오픈 시간 맞춰 가기",
    insta: "",
    map: "牛かつ もと村 渋谷",
  },
  {
    id: "tsukiji",
    type: "food",
    name: "츠키지 장외시장",
    jp: "築地場外市場",
    area: "츠키지",
    photo: "",
    credit: "",
    creditUrl: "",
    desc: "아침에 가서 계란말이, 성게, 참치 꼬치를 하나씩 사 먹으며 걷는 시장.",
    tip: "오후엔 문 닫는 가게가 많아요",
    insta: "",
    map: "築地場外市場",
  },
  {
    id: "harbs",
    type: "food",
    name: "하브스",
    jp: "HARBS",
    area: "긴자",
    photo: "",
    credit: "",
    creditUrl: "",
    desc: "과일이 가득 들어간 큰 조각 케이크 카페. 쇼핑하다 쉬어 가기 좋아요.",
    tip: "밀크레이프",
    insta: "",
    map: "HARBS 銀座",
  },
];
