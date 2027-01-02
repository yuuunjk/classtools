/* ═══ 교실 도구 · 발표 뽑기 캐릭터 스프라이트 (정면 일러스트 PNG · v1.1.0) ═══
   동물 8종 + 레이싱카 8종. assets/racers_front/{id}.png — 정면을 바라보며 활짝 웃는 모습, 투명 배경.
   출발·달리기·나무 그루터기 시상대 세 화면에서 모두 같은 정면 스프라이트를 쓴다.
   ar = 가로/세로 비율(스프라이트 PNG 실제 크기 기준). tc = 배지·풍선 색, tt = 연한 배경색. */
(function () {
  const CT = window.CT;
  const B = 'assets/racers_front/';

  const animals = [
    { id: 'turtle',  name: '거북이', kind: 'animal', tc: '#E05545', tt: '#FDECE9', ar: 0.883, img: B + 'turtle.png' },
    { id: 'rabbit',  name: '토끼',   kind: 'animal', tc: '#EE8A2E', tt: '#FEF1DF', ar: 0.772, img: B + 'rabbit.png' },
    { id: 'fox',     name: '여우',   kind: 'animal', tc: '#EF8A1F', tt: '#FFEFDC', ar: 0.900, img: B + 'fox.png' },
    { id: 'dog',     name: '강아지', kind: 'animal', tc: '#3D8BDB', tt: '#E9F2FC', ar: 0.872, img: B + 'dog.png' },
    { id: 'cat',     name: '고양이', kind: 'animal', tc: '#8B5CD6', tt: '#F0EAFB', ar: 0.886, img: B + 'cat.png' },
    { id: 'penguin', name: '펭귄',   kind: 'animal', tc: '#2FA9A0', tt: '#E3F5F3', ar: 0.900, img: B + 'penguin.png' },
    { id: 'lion',    name: '사자',   kind: 'animal', tc: '#E8890C', tt: '#FFF1D6', ar: 0.933, img: B + 'lion.png' },
    { id: 'panda',   name: '판다',   kind: 'animal', tc: '#4F5566', tt: '#EEF0F5', ar: 0.858, img: B + 'panda.png' }
  ];

  const cars = [
    { id: 'sports', name: '빨강 스포츠카', kind: 'car', tc: '#E0453A', tt: '#FCE8E5', ar: 1.133, img: B + 'sports.png' },
    { id: 'f1',     name: '파랑 F1',      kind: 'car', tc: '#3D8BDB', tt: '#E6F0FB', ar: 1.269, img: B + 'f1.png' },
    { id: 'taxi',   name: '노랑 택시',     kind: 'car', tc: '#E0A91E', tt: '#FCF4D8', ar: 0.942, img: B + 'taxi.png' },
    { id: 'jeep',   name: '초록 지프',     kind: 'car', tc: '#5E9E4A', tt: '#E9F4E4', ar: 0.969, img: B + 'jeep.png' },
    { id: 'rocket', name: '보라 로켓카',   kind: 'car', tc: '#8B5CD6', tt: '#F0EAFB', ar: 1.364, img: B + 'rocket.png' },
    { id: 'mini',   name: '분홍 미니카',   kind: 'car', tc: '#E87BA4', tt: '#FDEBF3', ar: 0.975, img: B + 'mini.png' },
    { id: 'police', name: '경찰차',       kind: 'car', tc: '#3D7FD6', tt: '#E8F1FC', ar: 0.953, img: B + 'police.png' },
    { id: 'fire',   name: '소방차',       kind: 'car', tc: '#D9493C', tt: '#FCE9E6', ar: 0.808, img: B + 'fire.png' }
  ];

  const all = animals.concat(cars);
  const byId = {};
  all.forEach((c) => { byId[c.id] = c; });
  CT.sprites = { animals, cars, all, byId };
})();
