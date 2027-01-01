/* ═══ 교실 도구 · 발표 뽑기 캐릭터 스프라이트 (고해상도 일러스트 PNG) ═══
   동물 6종 + 레이싱카 6종. assets/racers/{id}.png — 오른쪽을 바라보는 측면 질주 자세, 투명 배경.
   ar = 가로/세로 비율(스프라이트 PNG 실제 크기 기준). tc = 배지 테두리·강조색, tt = 연한 배경색. */
(function () {
  const CT = window.CT;
  const B = 'assets/racers/';

  const animals = [
    { id: 'turtle',  name: '거북이', kind: 'animal', tc: '#E05545', tt: '#FDECE9', ar: 0.981, img: B + 'turtle.png' },
    { id: 'rabbit',  name: '토끼',   kind: 'animal', tc: '#EE8A2E', tt: '#FEF1DF', ar: 0.772, img: B + 'rabbit.png' },
    { id: 'fox',     name: '여우',   kind: 'animal', tc: '#EF8A1F', tt: '#FFEFDC', ar: 1.439, img: B + 'fox.png' },
    { id: 'dog',     name: '강아지', kind: 'animal', tc: '#3D8BDB', tt: '#E9F2FC', ar: 1.172, img: B + 'dog.png' },
    { id: 'cat',     name: '고양이', kind: 'animal', tc: '#8B5CD6', tt: '#F0EAFB', ar: 1.486, img: B + 'cat.png' },
    { id: 'penguin', name: '펭귄',   kind: 'animal', tc: '#2FA9A0', tt: '#E3F5F3', ar: 0.939, img: B + 'penguin.png' }
  ];

  const cars = [
    { id: 'sports', name: '빨강 스포츠카', kind: 'car', tc: '#E0453A', tt: '#FCE8E5', ar: 2.489, img: B + 'sports.png' },
    { id: 'f1',     name: '파랑 F1',      kind: 'car', tc: '#3D8BDB', tt: '#E6F0FB', ar: 2.769, img: B + 'f1.png' },
    { id: 'taxi',   name: '노랑 택시',     kind: 'car', tc: '#E0A91E', tt: '#FCF4D8', ar: 1.617, img: B + 'taxi.png' },
    { id: 'jeep',   name: '초록 지프',     kind: 'car', tc: '#5E9E4A', tt: '#E9F4E4', ar: 1.472, img: B + 'jeep.png' },
    { id: 'rocket', name: '보라 로켓카',   kind: 'car', tc: '#8B5CD6', tt: '#F0EAFB', ar: 2.389, img: B + 'rocket.png' },
    { id: 'mini',   name: '분홍 미니카',   kind: 'car', tc: '#E87BA4', tt: '#FDEBF3', ar: 1.642, img: B + 'mini.png' }
  ];

  const all = animals.concat(cars);
  const byId = {};
  all.forEach((c) => { byId[c.id] = c; });
  CT.sprites = { animals, cars, all, byId };
})();
