/* ═══ 교실 도구 · 발표 뽑기 캐릭터 스프라이트 (손그림 SVG) ═══
   동물 8종 + 레이싱카 6종. viewBox 0 0 140 100, 오른쪽을 바라보는 측면 질주 자세.
   다리(leg-front/leg-back)·바퀴(wheel)·꼬리(tail-part) 그룹이 CSS로 움직인다. */
(function () {
  const CT = window.CT;
  const O = '#3B2A1E';

  function leg(cls, ox, oy, inner, rest) {
    return `<g class="leg ${cls}" style="transform-origin:${ox}px ${oy}px;--rest:${rest || 0}deg">${inner}</g>`;
  }
  function limb(cls, ox, oy, d, color, w, rest) {
    return leg(cls, ox, oy,
      `<path d="${d}" fill="none" stroke="${O}" stroke-width="${w + 4.5}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, rest);
  }
  function eye(cx, cy, r) {
    r = r || 3.2;
    return `<circle cx="${cx}" cy="${cy}" r="${r + 2.5}" fill="#fff" stroke="${O}" stroke-width="2"/>` +
      `<circle cx="${cx + .8}" cy="${cy + .2}" r="${r}" fill="#2B1D12"/>` +
      `<circle cx="${cx + 1.9}" cy="${cy - 1.1}" r="${r * .36}" fill="#fff"/>`;
  }
  function wheel(cx, cy, r, hub, rim) {
    hub = hub || '#DDE3EA'; rim = rim || '#8C94A3';
    return `<g class="wheel" style="transform-origin:${cx}px ${cy}px">` +
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#2C2C35" stroke="#1E1E26" stroke-width="2.6"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${r * .52}" fill="${hub}" stroke="${rim}" stroke-width="2"/>` +
      `<path d="M${cx} ${(cy - r * .5).toFixed(1)} V ${(cy + r * .5).toFixed(1)} M${(cx - r * .5).toFixed(1)} ${cy} H ${(cx + r * .5).toFixed(1)}" stroke="${rim}" stroke-width="2.2" stroke-linecap="round"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${r * .16}" fill="${rim}"/></g>`;
  }
  const svg = (inner) => `<svg viewBox="0 0 140 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;

  /* ───────── 동물 ───────── */

  const turtle = svg(`
    ${leg('leg-back', 50, 72, `<ellipse cx="50" cy="81" rx="8.5" ry="10" fill="#58A448" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 92, 71, `<ellipse cx="92" cy="80" rx="8.5" ry="10" fill="#58A448" stroke="${O}" stroke-width="2.4"/>`, 0)}
    <g class="tail-part" style="transform-origin:36px 64px;--rest:-4deg"><path d="M36 60 Q 24 64 22 72 Q 31 71 39 66 Z" fill="#69B356" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/></g>
    <ellipse cx="60" cy="50" rx="34" ry="25" fill="#4E9B4A" stroke="${O}" stroke-width="2.8"/>
    <circle cx="46" cy="43" r="6" fill="#74C25C"/><circle cx="62" cy="39" r="6.5" fill="#74C25C"/><circle cx="78" cy="43" r="6" fill="#74C25C"/><circle cx="54" cy="52" r="4.6" fill="#74C25C"/><circle cx="70" cy="52" r="4.6" fill="#74C25C"/>
    <path d="M27 57 Q 60 86 94 55 L 95 62 Q 60 94 27 66 Z" fill="#EFD48E" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>
    <ellipse cx="104" cy="42" rx="18" ry="17" fill="#74BF58" stroke="${O}" stroke-width="2.8"/>
    <path d="M88 34 Q 104 27 122 36 L 121 43 Q 104 36 89 40 Z" fill="#E05545" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M88 36 L 77 30 L 82 38 L 76 42 L 89 41 Z" fill="#E05545" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    ${eye(109, 42, 3.2)}
    <ellipse cx="101" cy="50" rx="3.4" ry="2.3" fill="#F7A0A0" opacity=".8"/>
    <path d="M104 51 Q 111 56 117 50" fill="none" stroke="${O}" stroke-width="2.2" stroke-linecap="round"/>
    ${leg('leg-back', 58, 73, `<ellipse cx="58" cy="82" rx="9" ry="10.5" fill="#7CC45B" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 84, 73, `<ellipse cx="84" cy="82" rx="9" ry="10.5" fill="#7CC45B" stroke="${O}" stroke-width="2.4"/>`, 0)}
  `);

  const rabbit = svg(`
    <g class="tail-part" style="transform-origin:40px 56px;--rest:-6deg"><circle cx="34" cy="53" r="10.5" fill="#FFFFFF" stroke="${O}" stroke-width="2.6"/></g>
    ${leg('leg-back', 52, 72, `<ellipse cx="52" cy="81" rx="8" ry="11" fill="#E4DFE8" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 90, 71, `<ellipse cx="90" cy="80" rx="8" ry="11" fill="#E4DFE8" stroke="${O}" stroke-width="2.4"/>`, 0)}
    <ellipse cx="64" cy="55" rx="28" ry="22" fill="#FFFFFF" stroke="${O}" stroke-width="2.8"/>
    <ellipse cx="73" cy="62" rx="15" ry="13" fill="#F5EEF4"/>
    <g transform="rotate(-12 94 24)"><ellipse cx="94" cy="16" rx="7.5" ry="19" fill="#FFFFFF" stroke="${O}" stroke-width="2.6"/><ellipse cx="94" cy="18" rx="3.4" ry="12" fill="#F7B7C6"/></g>
    <g transform="rotate(9 107 22)"><ellipse cx="107" cy="14" rx="7.5" ry="19" fill="#FFFFFF" stroke="${O}" stroke-width="2.6"/><ellipse cx="107" cy="16" rx="3.4" ry="12" fill="#F7B7C6"/></g>
    <circle cx="100" cy="42" r="18" fill="#FFFFFF" stroke="${O}" stroke-width="2.8"/>
    ${eye(106, 41, 3.2)}
    <path d="M114 45 l 4 2 -4 2.4 Z" fill="#F58BA6" stroke="${O}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M111 51 Q 114 54.5 117 51" fill="none" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
    <path d="M117 48 L 128 45 M117 51 L 128 53" stroke="${O}" stroke-width="1.4" stroke-linecap="round" opacity=".5"/>
    <ellipse cx="99" cy="49" rx="3.2" ry="2.2" fill="#F9B7C4" opacity=".85"/>
    ${leg('leg-back', 58, 73, `<ellipse cx="58" cy="82" rx="8.5" ry="11.5" fill="#FFFFFF" stroke="${O}" stroke-width="2.6"/>`, 0)}
    ${leg('leg-front', 84, 72, `<ellipse cx="84" cy="81" rx="8.5" ry="11.5" fill="#FFFFFF" stroke="${O}" stroke-width="2.6"/>`, 0)}
  `);

  const fox = svg(`
    <g class="tail-part" style="transform-origin:52px 56px;--rest:-6deg">
      <path d="M50 58 C 30 62, 8 46, 20 26 C 32 14, 54 26, 57 46 Z" fill="#EE8238" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M20 26 C 11 35, 12 46, 18 53 C 29 47, 31 36, 29 27 Z" fill="#FFF7EC" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    </g>
    ${leg('leg-back', 52, 72, `<ellipse cx="52" cy="81" rx="8" ry="11" fill="#B5662A" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 90, 70, `<ellipse cx="90" cy="79" rx="8" ry="11" fill="#B5662A" stroke="${O}" stroke-width="2.4"/>`, 0)}
    <ellipse cx="64" cy="55" rx="28" ry="21" fill="#EE8238" stroke="${O}" stroke-width="2.8"/>
    <ellipse cx="76" cy="62" rx="15" ry="13" fill="#FFF7EC"/>
    <path d="M90 30 L 92 10 L 106 24 Z" fill="#EE8238" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/><path d="M94 26 L 94 15 L 101 23 Z" fill="#4A2E1E"/>
    <path d="M102 26 L 112 10 L 116 30 Z" fill="#EE8238" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/><path d="M106 25 L 111 15 L 113 26 Z" fill="#4A2E1E"/>
    <circle cx="102" cy="42" r="17" fill="#EE8238" stroke="${O}" stroke-width="2.8"/>
    <path d="M94 44 Q 102 37 122 47 Q 119 59 104 58 Q 94 56 92 48 Z" fill="#FFF7EC" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="121" cy="48" r="3.2" fill="#3A2A1E"/>
    ${eye(106, 40, 3.2)}
    <path d="M113 52 Q 110 56 106 53" fill="none" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="98" cy="46" rx="3" ry="2" fill="#F7A0A0" opacity=".8"/>
    ${leg('leg-back', 58, 73, `<ellipse cx="58" cy="82" rx="8.5" ry="11.5" fill="#7A4220" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 84, 71, `<ellipse cx="84" cy="80" rx="8.5" ry="11.5" fill="#7A4220" stroke="${O}" stroke-width="2.4"/>`, 0)}
  `);

  const dog = svg(`
    <g class="tail-part" style="transform-origin:44px 54px;--rest:-8deg"><path d="M42 54 Q 27 46 33 31 Q 47 33 49 48 Z" fill="#D9A05B" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/></g>
    ${leg('leg-back', 52, 72, `<ellipse cx="52" cy="81" rx="8.5" ry="11" fill="#E7BC80" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 90, 70, `<ellipse cx="90" cy="79" rx="8.5" ry="11" fill="#E7BC80" stroke="${O}" stroke-width="2.4"/>`, 0)}
    <ellipse cx="64" cy="55" rx="28" ry="21" fill="#D9A05B" stroke="${O}" stroke-width="2.8"/>
    <ellipse cx="75" cy="62" rx="15" ry="13" fill="#F6DDB4"/>
    <circle cx="100" cy="42" r="17.5" fill="#D9A05B" stroke="${O}" stroke-width="2.8"/>
    <path d="M89 27 Q 77 30 79 49 Q 83 60 93 53 Q 95 41 97 30 Z" fill="#9C6A33" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>
    <ellipse cx="112" cy="49" rx="13" ry="10" fill="#F7E4C0" stroke="${O}" stroke-width="2.4"/>
    <ellipse cx="120" cy="46" rx="4" ry="3" fill="#3A2A1E"/>
    <path d="M108 56 Q 109 66 115 64 Q 118 60 116 54 Z" fill="#F58C9A" stroke="${O}" stroke-width="2" stroke-linejoin="round"/>
    ${eye(105, 40, 3.2)}
    <circle cx="103" cy="33" r="1.8" fill="#9C6A33"/>
    <ellipse cx="99" cy="48" rx="3.2" ry="2.2" fill="#F7A0A0" opacity=".8"/>
    ${leg('leg-back', 58, 73, `<ellipse cx="58" cy="82" rx="9" ry="11.5" fill="#C28946" stroke="${O}" stroke-width="2.6"/>`, 0)}
    ${leg('leg-front', 84, 71, `<ellipse cx="84" cy="80" rx="9" ry="11.5" fill="#C28946" stroke="${O}" stroke-width="2.6"/>`, 0)}
  `);

  const cat = svg(`
    <g class="tail-part" style="transform-origin:48px 58px;--rest:-8deg">
      <path d="M46 59 Q 23 60 19 39 Q 26 28 36 42 Q 40 51 51 53 Z" fill="#98A3AF" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M29 45 L 36 42 M25 52 L 33 50" stroke="#66717F" stroke-width="3" stroke-linecap="round"/>
    </g>
    ${leg('leg-back', 52, 72, `<ellipse cx="52" cy="81" rx="8" ry="11" fill="#BAC2CC" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 90, 70, `<ellipse cx="90" cy="79" rx="8" ry="11" fill="#BAC2CC" stroke="${O}" stroke-width="2.4"/>`, 0)}
    <ellipse cx="64" cy="55" rx="27" ry="21" fill="#98A3AF" stroke="${O}" stroke-width="2.8"/>
    <ellipse cx="75" cy="62" rx="15" ry="12.5" fill="#EEF1F4"/>
    <path d="M48 41 Q 54 47 52 55 M60 38 Q 66 45 64 53 M72 38 Q 78 45 76 52" fill="none" stroke="#6B7684" stroke-width="4" stroke-linecap="round" opacity=".85"/>
    <path d="M88 30 L 90 11 L 103 25 Z" fill="#98A3AF" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/><path d="M92 26 L 93 17 L 99 24 Z" fill="#F7B7C6"/>
    <path d="M100 25 L 112 11 L 114 30 Z" fill="#98A3AF" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/><path d="M104 25 L 109 17 L 111 26 Z" fill="#F7B7C6"/>
    <circle cx="100" cy="42" r="17.5" fill="#98A3AF" stroke="${O}" stroke-width="2.8"/>
    <path d="M98 28 L 98 33 M93 29 L 94 33 M103 29 L 102 33" stroke="#6B7684" stroke-width="2.2" stroke-linecap="round"/>
    <ellipse cx="108" cy="49" rx="11" ry="8" fill="#F3F5F7"/>
    <path d="M112 46 l 4 2 -4 2.2 Z" fill="#F58BA6" stroke="${O}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M108 51 Q 111 54 114 51 Q 117 54 120 51" fill="none" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
    <path d="M117 47 L 130 43 M117 51 L 130 53" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>
    ${eye(105, 41, 3.2)}
    <ellipse cx="98" cy="49" rx="3" ry="2" fill="#F7A0A0" opacity=".75"/>
    ${leg('leg-back', 58, 73, `<ellipse cx="58" cy="82" rx="8.5" ry="11.5" fill="#98A3AF" stroke="${O}" stroke-width="2.6"/><ellipse cx="58" cy="89" rx="5.5" ry="3.6" fill="#FFF" stroke="${O}" stroke-width="2"/>`, 0)}
    ${leg('leg-front', 84, 71, `<ellipse cx="84" cy="80" rx="8.5" ry="11.5" fill="#98A3AF" stroke="${O}" stroke-width="2.6"/><ellipse cx="84" cy="87" rx="5.5" ry="3.6" fill="#FFF" stroke="${O}" stroke-width="2"/>`, 0)}
  `);

  const penguin = svg(`
    ${leg('leg-back', 76, 82, `<ellipse cx="76" cy="88" rx="11" ry="5.5" fill="#F09A2E" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${limb('leg-back', 63, 48, 'M63 48 Q 47 54 42 67', '#2E3B4E', 8, 0)}
    <ellipse cx="68" cy="52" rx="27" ry="35" fill="#2F3B4D" stroke="${O}" stroke-width="2.8"/>
    <ellipse cx="76" cy="60" rx="18" ry="27" fill="#FFFDF8"/>
    <circle cx="75" cy="34" r="12.5" fill="#FFFDF8"/><circle cx="89" cy="34" r="12.5" fill="#FFFDF8"/>
    <circle cx="79" cy="35" r="4.2" fill="#2B1D12"/><circle cx="80.5" cy="33.6" r="1.5" fill="#fff"/>
    <circle cx="93" cy="35" r="4.2" fill="#2B1D12"/><circle cx="94.5" cy="33.6" r="1.5" fill="#fff"/>
    <path d="M79 42 Q 88 39 99 45 Q 88 51 79 47 Z" fill="#F5A623" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <ellipse cx="72" cy="44" rx="3.4" ry="2.2" fill="#F7A0A0" opacity=".8"/>
    ${leg('leg-front', 86, 83, `<ellipse cx="86" cy="89" rx="12" ry="5.5" fill="#F5A623" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${limb('leg-front', 69, 47, 'M69 47 Q 84 53 89 63', '#3B4B61', 8, 0)}
  `);

  const cheetah = svg(`
    <g class="tail-part" style="transform-origin:40px 52px;--rest:-8deg">
      <path d="M42 54 Q 20 55 13 34" fill="none" stroke="${O}" stroke-width="11" stroke-linecap="round"/>
      <path d="M42 54 Q 20 55 13 34" fill="none" stroke="#F4C64F" stroke-width="6.2" stroke-linecap="round"/>
      <circle cx="13" cy="34" r="5.2" fill="#3A2A1E" stroke="${O}" stroke-width="2"/>
    </g>
    ${leg('leg-back', 52, 71, `<ellipse cx="52" cy="81" rx="6.5" ry="12.5" fill="#F7D473" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 91, 69, `<ellipse cx="91" cy="79" rx="6.5" ry="12.5" fill="#F7D473" stroke="${O}" stroke-width="2.4"/>`, 0)}
    <ellipse cx="64" cy="53" rx="30" ry="18.5" fill="#F4C64F" stroke="${O}" stroke-width="2.8"/>
    <ellipse cx="74" cy="61" rx="16" ry="10" fill="#FFF3CF"/>
    <circle cx="42" cy="48" r="2.6" fill="#3E2F1E"/><circle cx="52" cy="42" r="2.4" fill="#3E2F1E"/><circle cx="62" cy="46" r="2.6" fill="#3E2F1E"/><circle cx="52" cy="55" r="2.2" fill="#3E2F1E"/><circle cx="72" cy="41" r="2.4" fill="#3E2F1E"/><circle cx="80" cy="48" r="2.2" fill="#3E2F1E"/><circle cx="64" cy="57" r="2" fill="#3E2F1E"/><circle cx="44" cy="56" r="2" fill="#3E2F1E"/>
    <circle cx="94" cy="25" r="5.5" fill="#F4C64F" stroke="${O}" stroke-width="2.4"/><circle cx="94" cy="25" r="2.4" fill="#3E2F1E"/>
    <circle cx="110" cy="24" r="5.5" fill="#F4C64F" stroke="${O}" stroke-width="2.4"/><circle cx="110" cy="24" r="2.4" fill="#3E2F1E"/>
    <circle cx="104" cy="40" r="16" fill="#F4C64F" stroke="${O}" stroke-width="2.8"/>
    <ellipse cx="113" cy="46" rx="10" ry="8" fill="#FFF3CF" stroke="${O}" stroke-width="2.2"/>
    <path d="M118 42 l 4 2 -4 2.4 Z" fill="#3A2A1E" stroke="${O}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M104 43 Q 106 49 112 51" fill="none" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
    ${eye(107, 38, 3.2)}
    <path d="M112 51 Q 109 54 105 52" fill="none" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="99" cy="47" rx="2.8" ry="1.9" fill="#F7A0A0" opacity=".8"/>
    ${leg('leg-back', 58, 72, `<ellipse cx="58" cy="82" rx="7" ry="13" fill="#EAB93E" stroke="${O}" stroke-width="2.6"/>`, 0)}
    ${leg('leg-front', 85, 70, `<ellipse cx="85" cy="80" rx="7" ry="13" fill="#EAB93E" stroke="${O}" stroke-width="2.6"/>`, 0)}
  `);

  const dino = svg(`
    <g class="tail-part" style="transform-origin:52px 54px;--rest:-6deg"><path d="M54 55 Q 28 63 11 44 Q 20 41 30 48 Q 40 52 53 49 Z" fill="#5DB65A" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/></g>
    ${leg('leg-back', 52, 72, `<ellipse cx="52" cy="81" rx="9" ry="11" fill="#7CC96E" stroke="${O}" stroke-width="2.4"/>`, 0)}
    ${leg('leg-front', 90, 70, `<ellipse cx="90" cy="79" rx="9" ry="11" fill="#7CC96E" stroke="${O}" stroke-width="2.4"/>`, 0)}
    <path d="M39 41 L 46 27 L 53 36 Z" fill="#F29A2E" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M51 35 L 60 23 L 67 33 Z" fill="#F29A2E" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M66 33 L 75 23 L 80 34 Z" fill="#F29A2E" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    <ellipse cx="64" cy="54" rx="27" ry="22" fill="#5DB65A" stroke="${O}" stroke-width="2.8"/>
    <ellipse cx="74" cy="62" rx="16" ry="14" fill="#DDF2B0"/>
    <ellipse cx="104" cy="40" rx="20" ry="16.5" fill="#5DB65A" stroke="${O}" stroke-width="2.8"/>
    <path d="M97 46 Q 111 54 123 44" fill="none" stroke="${O}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M107 49 l 2.4 4 2.4 -3 Z" fill="#FFF" stroke="${O}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M114 47 l 2.4 4 2 -3.4 Z" fill="#FFF" stroke="${O}" stroke-width="1.3" stroke-linejoin="round"/>
    <circle cx="119" cy="38" r="1.6" fill="#2F5A2C"/>
    ${eye(108, 36, 3.4)}
    <ellipse cx="97" cy="38" rx="3" ry="2" fill="#F7A0A0" opacity=".75"/>
    ${leg('leg-back', 58, 73, `<ellipse cx="58" cy="82" rx="9.5" ry="11.5" fill="#5DB65A" stroke="${O}" stroke-width="2.6"/>`, 0)}
    ${limb('leg-front', 91, 56, 'M91 56 Q 97 60 100 55', '#5DB65A', 4.5, 0)}
  `);

  /* ───────── 레이싱카 ───────── */

  const sports = svg(`
    <path d="M9 46 L 34 43 L 34 52 L 13 53 Z" fill="#C93A30" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M19 52 L 23 65 L 27 65 L 25 52 Z" fill="#B23229" stroke="${O}" stroke-width="2"/>
    <path d="M16 70 Q 14 58 28 55 L 46 52 Q 58 36 84 36 Q 104 36 116 51 L 126 55 Q 134 59 131 70 Z" fill="#E0453A" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M31 62 H 124" stroke="#FFF4E0" stroke-width="4.5" stroke-linecap="round" opacity=".92"/>
    <path d="M60 51 Q 68 41 84 41 Q 96 41 105 51 Z" fill="#C4E8FA" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M69 48 Q 75 44 83 43.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>
    <circle cx="42" cy="61" r="4.2" fill="#FFE066" stroke="${O}" stroke-width="1.6"/>
    <ellipse cx="127" cy="60" rx="5" ry="3.4" fill="#FFF2A8" stroke="${O}" stroke-width="1.8"/>
    <circle cx="42" cy="72" r="17" fill="#8E2119"/><circle cx="100" cy="72" r="17" fill="#8E2119"/>
    ${wheel(42, 73, 14, '#E8EDF2', '#7E8794')}
    ${wheel(100, 73, 14, '#E8EDF2', '#7E8794')}
  `);

  const f1 = svg(`
    <path d="M7 46 L 30 39 L 32 50 L 10 53 Z" fill="#1F5FB5" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M29 50 V 63" stroke="${O}" stroke-width="5" stroke-linecap="round"/>
    <path d="M22 66 Q 34 58 52 56 L 74 50 Q 90 42 112 50 L 134 62 Q 137 66 130 68 L 24 68 Z" fill="#2F7BD9" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M37 62 H 125" stroke="#BFE0FF" stroke-width="3.4" stroke-linecap="round" opacity=".9"/>
    <ellipse cx="80" cy="55" rx="11" ry="6" fill="#1E2A44" stroke="${O}" stroke-width="2.2"/>
    <circle cx="80" cy="50" r="6.4" fill="#FFD23E" stroke="${O}" stroke-width="2.2"/>
    <path d="M82 48 Q 86 50 85 53" fill="none" stroke="#1E2A44" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M110 72 L 136 72 L 136 77 L 110 77 Z" fill="#1F5FB5" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    ${wheel(36, 74, 15, '#F2F5F9', '#5D6C82')}
    ${wheel(110, 74, 15, '#F2F5F9', '#5D6C82')}
  `);

  const taxi = svg(`
    <path d="M14 69 Q 12 54 24 50 L 38 48 L 46 32 Q 50 27 58 27 L 90 27 Q 98 27 102 32 L 114 48 L 124 50 Q 132 54 130 69 Z" fill="#F7C534" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/>
    <rect x="63" y="16" width="22" height="11" rx="3.5" fill="#FFF4C2" stroke="${O}" stroke-width="2.2"/>
    <text x="74" y="24.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="#B0450A" font-family="MapoHanareum, sans-serif">택시</text>
    <path d="M50 35 L 71 35 L 71 46 L 43 46 Z" fill="#CBE8F8" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M77 35 L 96 35 L 106 46 L 77 46 Z" fill="#CBE8F8" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M56 38 Q 61 36.5 66 37" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>
    <g>
      <rect x="32" y="55" width="8" height="7" fill="#3A2A1E"/><rect x="40" y="55" width="8" height="7" fill="#FFF7E0"/><rect x="48" y="55" width="8" height="7" fill="#3A2A1E"/><rect x="56" y="55" width="8" height="7" fill="#FFF7E0"/><rect x="64" y="55" width="8" height="7" fill="#3A2A1E"/><rect x="72" y="55" width="8" height="7" fill="#FFF7E0"/><rect x="80" y="55" width="8" height="7" fill="#3A2A1E"/><rect x="88" y="55" width="8" height="7" fill="#FFF7E0"/><rect x="96" y="55" width="8" height="7" fill="#3A2A1E"/><rect x="104" y="55" width="8" height="7" fill="#FFF7E0"/>
      <rect x="32" y="55" width="80" height="7" fill="none" stroke="${O}" stroke-width="1.6"/>
    </g>
    <path d="M76 47 V 64" stroke="#D9A81E" stroke-width="2"/>
    <ellipse cx="127" cy="58" rx="4" ry="3" fill="#FFF7C7" stroke="${O}" stroke-width="1.6"/>
    <circle cx="40" cy="72" r="16.5" fill="#8E6A12"/><circle cx="101" cy="72" r="16.5" fill="#8E6A12"/>
    ${wheel(40, 73, 14, '#FFF6DC', '#8C7A48')}
    ${wheel(101, 73, 14, '#FFF6DC', '#8C7A48')}
  `);

  const jeep = svg(`
    <circle cx="11" cy="56" r="10.5" fill="#2C2C35" stroke="${O}" stroke-width="2.4"/><circle cx="11" cy="56" r="4.5" fill="#DDE3EA" stroke="#8C94A3" stroke-width="1.6"/>
    <path d="M14 69 L 14 46 Q 14 39 21 39 L 42 39 L 46 25 Q 48 22 54 22 L 96 22 Q 102 22 104 27 L 108 42 L 126 44 Q 133 46 133 55 L 133 69 Z" fill="#5E9E4A" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M46 16 H 104 M52 16 V 22 M98 16 V 22 M65 16 V 22 M86 16 V 22" fill="none" stroke="${O}" stroke-width="3" stroke-linecap="round"/>
    <path d="M52 29 H 71 V 42 H 50 Z" fill="#CBE8F8" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M78 29 H 96 L 99 42 H 78 Z" fill="#CBE8F8" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <rect x="70" y="48" width="9" height="3.5" rx="1.6" fill="#3E7A32"/>
    <path d="M28 70 Q 31 57 40 57 Q 49 57 53 70 M90 70 Q 93 57 102 57 Q 111 57 114 70" fill="none" stroke="#3E7A32" stroke-width="5" stroke-linecap="round"/>
    <rect x="125" y="61" width="12" height="8" rx="2" fill="#D8DEE2" stroke="${O}" stroke-width="2"/>
    <path d="M127 50 H 133 M127 55 H 133" stroke="${O}" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="40" cy="73" r="18" fill="#3E7A32"/><circle cx="102" cy="73" r="18" fill="#3E7A32"/>
    ${wheel(40, 73, 15, '#F0F3F5', '#6E7785')}
    ${wheel(102, 73, 15, '#F0F3F5', '#6E7785')}
  `);

  const rocket = svg(`
    <path d="M20 56 Q 7 52 8 29 Q 23 36 33 46 Z" fill="#6C3FB8" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M7 59 L 20 57 L 20 68 L 10 68 Z" fill="#5B3AA0" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M16 69 Q 18 52 40 46 Q 62 28 96 30 Q 122 34 130 58 Q 132 66 124 70 Z" fill="#8B5CD6" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M34 60 Q 70 51 122 62" fill="none" stroke="#FFF1C9" stroke-width="3.4" stroke-linecap="round" opacity=".9"/>
    <ellipse cx="84" cy="43" rx="16" ry="10" fill="#BFE9FF" stroke="${O}" stroke-width="2.4"/>
    <path d="M72 41 Q 78 37 86 36" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>
    <path d="M56 51 l 2.4 5.6 5.6 2.4 -5.6 2.4 -2.4 5.6 -2.4 -5.6 -5.6 -2.4 5.6 -2.4 Z" fill="#FFE066" stroke="${O}" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="46" cy="73" r="15.5" fill="#4B2A8A"/><circle cx="104" cy="73" r="15.5" fill="#4B2A8A"/>
    ${wheel(46, 73, 13, '#EFE4FF', '#A57BEB')}
    ${wheel(104, 73, 13, '#EFE4FF', '#A57BEB')}
  `);

  const mini = svg(`
    <path d="M18 69 Q 12 54 24 47 L 42 43 Q 54 26 82 26 Q 106 26 116 45 L 127 51 Q 134 56 130 69 Z" fill="#F58CB6" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M36 46 Q 40 37 52 34 L 52 46 Z" fill="#D4EEFC" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M58 46 Q 66 32 84 32 Q 98 32 107 46 Z" fill="#D4EEFC" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M67 42 Q 73 36 81 35" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>
    <path d="M27 61 H 126" stroke="#FFF1F6" stroke-width="4" stroke-linecap="round" opacity=".9"/>
    <circle cx="77" cy="54" r="2.4" fill="#C75F8C"/>
    <g transform="translate(97 57)">
      <circle cx="0" cy="-4" r="2.4" fill="#FFF7D6"/><circle cx="3.8" cy="-1.2" r="2.4" fill="#FFF7D6"/><circle cx="2.4" cy="3.2" r="2.4" fill="#FFF7D6"/><circle cx="-2.4" cy="3.2" r="2.4" fill="#FFF7D6"/><circle cx="-3.8" cy="-1.2" r="2.4" fill="#FFF7D6"/><circle cx="0" cy="0" r="2.2" fill="#FFD23E"/>
    </g>
    <ellipse cx="127" cy="57" rx="4.6" ry="4" fill="#FFF5B8" stroke="${O}" stroke-width="1.8"/>
    <circle cx="42" cy="72" r="15.5" fill="#B8557E"/><circle cx="100" cy="72" r="15.5" fill="#B8557E"/>
    ${wheel(42, 72, 13, '#FFF4F8', '#D8759F')}
    ${wheel(100, 72, 13, '#FFF4F8', '#D8759F')}
  `);

  /* ───────── 목록 ───────── */
  const list = [
    { id: 'turtle', name: '거북이', kind: 'animal', tc: '#5DB356', tt: '#E7F5E0', svg: turtle },
    { id: 'rabbit', name: '토끼', kind: 'animal', tc: '#EFA8BE', tt: '#FDEEF3', svg: rabbit },
    { id: 'fox', name: '여우', kind: 'animal', tc: '#EE8238', tt: '#FFEFE2', svg: fox },
    { id: 'dog', name: '강아지', kind: 'animal', tc: '#CF9A58', tt: '#FBF0DF', svg: dog },
    { id: 'cat', name: '고양이', kind: 'animal', tc: '#8E9AA8', tt: '#EEF2F6', svg: cat },
    { id: 'penguin', name: '펭귄', kind: 'animal', tc: '#50648A', tt: '#E9EEF6', svg: penguin },
    { id: 'cheetah', name: '치타', kind: 'animal', tc: '#E8B63C', tt: '#FDF3D6', svg: cheetah },
    { id: 'dino', name: '공룡', kind: 'animal', tc: '#5DB65A', tt: '#E7F5E4', svg: dino },
    { id: 'sports', name: '빨강 스포츠카', kind: 'car', tc: '#E0453A', tt: '#FCE8E5', svg: sports },
    { id: 'f1', name: '파랑 F1', kind: 'car', tc: '#3D8BDB', tt: '#E6F0FB', svg: f1 },
    { id: 'taxi', name: '노랑 택시', kind: 'car', tc: '#E5B424', tt: '#FCF4D8', svg: taxi },
    { id: 'jeep', name: '초록 지프', kind: 'car', tc: '#5E9E4A', tt: '#E9F4E4', svg: jeep },
    { id: 'rocket', name: '보라 로켓카', kind: 'car', tc: '#8B5CD6', tt: '#F0EAFB', svg: rocket },
    { id: 'mini', name: '분홍 미니카', kind: 'car', tc: '#F58CB6', tt: '#FDEBF3', svg: mini }
  ];
  const byId = {}; list.forEach((c) => { byId[c.id] = c; });
  CT.sprites = { list, byId, animals: list.filter((c) => c.kind === 'animal'), cars: list.filter((c) => c.kind === 'car'), svgOf: (id) => (byId[id] || byId.turtle).svg };
})();
