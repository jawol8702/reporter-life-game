function streetScene(mood, issueNumber) {
  const warm = mood === 'warm', cold = mood === 'cold'
  const issue = Number.isInteger(issueNumber) && issueNumber>=1 && issueNumber<=18 ? issueNumber : 1
  const id = 'alley' + issue + (warm ? 'w' : cold ? 'c' : 'q')
  const ink = '#192a2a', teal = '#759e8d', red = '#c66239', gold = '#eacb91'
  const light = cold ? '#577973' : warm ? '#ffe3a0' : '#dfb677'
  const caption = warm ? '단골이 신문을 들어 반기고 환한 가판대 앞에 줄이 늘어섰다.' :
    cold ? '간판이 꺼졌다. 반품 더미를 등지고 단골이 돌아간다.' : '단골 한 명이 가판대 앞에서 신문을 읽는다.'
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
  const paper = `<path fill="#f9dda2" d="M0 0h49l2 57-50 2z"/>
    <path d="M5 6h39v7H5zm0 14h21v16H5zM5 40h11v13H5z" fill="#40554c" stroke="none"/>
    <path d="M5 16h39M30 21h14m-14 5h14m-14 5h14m-14 5h14M20 41h25m-25 5h25m-25 5h25" stroke-width="1.7"/>`
  const building = (x, y, rows, columns) => `<g transform="translate(${x} ${y})">
    <path fill="#304b49" d="M0 230V0h${columns*28+8}v230"/>
    <path d="M-4 4h${columns*28+16}M16 0v-18h35V0m-22-19v-18m-13 5h27" stroke-width="4"/>
    ${repeat(rows*columns, i => `<g transform="translate(${10+i%columns*28} ${13+Math.floor(i/columns)*38})">
      <path fill="${(x+i*7+issue)%11 < (warm ? 7 : cold ? 2 : 4) ? '#d6a765' : '#203637'}" d="M0 0h15v22H0z"/>
      <path d="M7 0v22M0 7h15M-3 23h22"/></g>`)}</g>`
  const era=Math.floor((issue-1)/3)
  const shop=['다방','다방','서점','서점','카페','카페'][era]
  const sky=['#203c40','#503840','#24384b','#674642','#2e4656','#3e3f57'][era]
  const weather=issue%3===0?'snow':issue%3===2?'rain':'clear'
  const readerX = cold ? 705 : warm ? 518 : 500
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 330" width="100%" style="display:block;height:auto" role="img" aria-label="제${issue}호. ${caption}" fill="${ink}" font-family="Malgun Gothic, sans-serif" font-weight="900">
    <style>
      @media (prefers-reduced-motion:no-preference) {
        @keyframes alleyDrift {to{transform:translate(-18px,36px)}}
        .alley-flurry{animation:alleyDrift 4s ease-in-out infinite alternate}
        .alley-shower{animation:alleyDrift .9s linear 3}
        @keyframes alleyLight {to{opacity:.55}}
        @keyframes alleySalute {50%{transform:rotate(9deg)}}
        @keyframes alleyLeave {from{transform:translateX(46px)}}
        .alley-light{animation:alleyLight 2s ease-in-out infinite alternate}
        .alley-salute{animation:alleySalute 1.6s ease-in-out 2;transform-origin:0 63px}
        .alley-leave{animation:alleyLeave 2s ease-out}
      }
    </style>
    <defs>
      <linearGradient id="${id}sky" x2="0" y2="1">
        <stop stop-color="${sky}"/><stop offset=".6" stop-color="${cold ? '#517775' : '#8eac91'}"/>
        <stop offset="1" stop-color="${cold ? teal : '#d39560'}"/>
      </linearGradient>
      <radialGradient id="${id}lamp"><stop stop-color="#ffda81" stop-opacity=".8"/><stop offset="1" stop-color="#ffb556" stop-opacity="0"/></radialGradient>
      <pattern id="${id}cut" width="6" height="8" patternUnits="userSpaceOnUse">
        <path d="M-1 9L6-1M5 9l3-4M-3 4l4-5" stroke="${ink}" stroke-width="1.3"/>
      </pattern>
      <pattern id="${id}grain" width="81" height="53" patternUnits="userSpaceOnUse">
        <path d="M3 8h10m-4 3h7m6 26h16m17-18h7m-18 6h4m22 19h8M53 3h2M4 45h3m10-23h4m37 11h3M71 5h4" stroke="#fff4c4" stroke-opacity=".22"/>
        <path d="M8 27h25m2-19h6m8 31h8m-55 0h8m20-19h7M68 16h13M12 50h8" stroke="#0c1218" stroke-opacity=".23"/>
      </pattern>
    </defs>
    <path fill="url(#${id}sky)" d="M0 0h920v225H0z"/>
    <path fill="${gold}" d="M629 24a23 23 0 1 0 27 31q-19 8-27-10-5-10 0-21M407 14l2 6 5 1-5 2-2 6-1-6-6-2 6-1zM526 32l1 4 4 1-4 1-1 5-2-5-4-1 4-1z"/>
    <path fill="#466762" d="M300 183l163-65 25 4 92-46 17 4 21-9 88 51 42-12 172 95v40H300z"/>
    <path fill="url(#${id}cut)" opacity=".65" d="M421 170l160-95-29 30 67-34-20 34 44-14 73 49-108 67z"/>
    <g stroke="${ink}" stroke-width="1.5">
      ${era>=2?building(504,106,4,2):''}${era>=3?building(668,45,6,2):''}${era>=4?building(390,25,7,3):''}
      ${building(-18,39,5,6)}${building(352,93,3,4)}${building(490,150,2,3)}
      ${building(596,123,3,5)}${building(737,68,4,4)}${building(841,15,6,4)}
      <path d="M0 83q125 34 196-102M0 74q106 37 211-94M369-8Q596 87 785 15L920-9M418-9q141 89 367 29l135-15M787 28q71 14 135 4" fill="none" stroke-width="2.5"/>
      <path d="M777 238l7-246h8l1 246zM754 13h63v5h-63zm10 12h43v5h-43z"/>
      <path d="M0 135l134-10 64 112H0zM795 124l125-26v141H787z"/>
      <path fill="#456661" d="M799 135l121-20v115H799zM0 146l96-10v93H0z"/>
      <path fill="url(#${id}cut)" d="M793 135l127-20v115H793zM0 146l96-10v93H0z"/>
      <path d="M824 233v-79l81-10v89z"/>
      <path fill="${light}" d="M833 163l65-9v35l-65 2z"/>
      <path stroke-width="4" d="M849 160v31m17-34v34m16-36v35m-49-14 65-7"/>
      <path fill="${red}" d="M794 71h29v78h-29z"/>
      <text x="808" y="102" font-size="19" text-anchor="middle" stroke="none" fill="${gold}">${shop[0]}<tspan x="808" dy="29">${shop[1]}</tspan></text>
      <path d="M0 228h920v102H0z" fill="#38524e"/>
      <path d="M0 242H920M0 254l920-14M632 241l288 45M133 245L0 293" stroke-width="3"/>
      <path d="M0 285l123-30h440l290 75H0zM615 257l305 49v24z"/>
      <path fill="${cold ? '#476664' : '#ad8054'}" d="M142 245l404-8 164 57-199 4 85 17-555-3 201-25-170 4z"/>
      <path fill="url(#${id}cut)" d="M0 248l226-12-43 37 211-11 185 68H0z"/>
      <path d="M138 280l348-18 150 26-377 8z"/>
    </g>
    <g stroke="${ink}" stroke-width="3" stroke-linejoin="round">
      <path fill="#476b61" d="M120 92l82-34 235 2v204l-237 12-80-25z"/>
      <path fill="url(#${id}cut)" d="M120 92l82-34v218l-82-25z"/>
      <path d="M211 95h213v104H211z" fill="${cold ? '#526762' : '#cf8e50'}"/>
      <path d="M211 96h213v21l-213 43z" fill="url(#${id}cut)"/>
      <path d="M219 112h54v85h-54zM361 112h54v85h-54z"/>
      ${repeat(4,i=>`<g transform="translate(${i%2?367:225} ${i>1?156:120}) scale(.78 .6)">${paper}</g>`)}
      <path d="M318 95v19m-14 5 8-11h12l9 11z"/>
      <circle cx="318" cy="124" r="6" fill="${light}"/>
      ${cold?'':`<circle class="alley-light" cx="318" cy="124" r="75" fill="url(#${id}lamp)" stroke="none"/>`}
      <path fill="#385752" d="M277 207q-2-43 28-43l27 2q25 1 24 41z"/>
      <path fill="${gold}" d="M301 151q0-16 19-14t15 19l4 6-5 1q-1 11-14 10l-2 10-14-14z"/>
      <path d="M303 162q-18-34 21-26l13 10-23-2-2 12-5-3z"/>
      <path d="M318 154h17m-13 0v4m4 9h5M299 168l17 22 9-13" stroke-width="2" fill="none"/>
      <path d="M201 203h230v61l-230 13z" fill="#875238"/>
      ${repeat(11,i=>`<path d="M${208+i*20} 206v${69-i}" stroke-width="2"/>`)}
      <path d="M193 194h250v14l-250 4z" fill="${gold}"/>
      <path fill="${light}" d="M232 216h162v39l-162 9z"/>
      <text x="312" y="245" text-anchor="middle" font-size="22" stroke="none" transform="rotate(-2 312 245)">오늘 제 ${issue} 호</text>
      <path d="M131 123l51 6v79l-51-13z" fill="${gold}"/>
      <path d="M138 136l36 5v21l-36-7zM138 164l36 7m-36 0 36 7m-36 0 36 7m-36 0 36 7" stroke-width="2"/>
      <path d="M100 89l89-51h240l33 41-274 4z" fill="#547b6d"/>
      <path d="M100 89l89-51h240l33 41-274 4z" fill="url(#${id}cut)"/>
      <path d="M100 89l88-6v24l-88-4z"/>
      <path d="M188 83l18-20h234l22 16v21l-274 7z" fill="${red}"/>
      ${repeat(7,i=>`<path fill="${light}" d="M${211+i*38} 63h18l${-13+i*5} 17v21l-19 .5V80z" stroke-width="1.7"/>`)}
      <path d="M187 83l275-4" fill="none"/>
      <path fill="${cold?ink:'#b75831'}" d="M202 17h230v47H202z"/>
      <path d="M207 22h220v37H207z" stroke="${light}" fill="none" stroke-width="1.6"/>
      <text x="317" y="52" fill="${light}" font-size="30" letter-spacing="8" text-anchor="middle" stroke="none">신문 가판대</text>
      <g stroke-width="5" fill="none">
        <circle cx="38" cy="254" r="32"/><circle cx="142" cy="258" r="32"/>
        <path stroke="${teal}" stroke-width="3" d="M38 254l33-44 21 50zM71 210l61 2-40 48-27-62m77 60-16-71-17 2"/>
        <path d="M52 198h26m-72 13h48m70-24h-19"/>
      </g>
      <circle cx="92" cy="260" r="8" fill="${teal}"/>
      ${cold ? repeat(3,i=>`<g transform="translate(${410+i*5} ${258-i*21})">
        <path fill="${gold}" d="M0 0l29-14h81v24L85 24H0z"/>
        <path fill="#719089" d="M85 0l25-14v24L85 24z"/>
        <path d="M0 0h85M0 6h85M0 12h85M0 18h85" stroke-width="1.5"/>
        <path d="M21 24V0l26-14M68 24V0l26-14" stroke="${red}" fill="none" stroke-width="5"/>
        </g>`)+`<g transform="translate(431 218) rotate(-6)"><path fill="${gold}" d="M0 0h58v35H0z"/><text x="29" y="25" text-anchor="middle" fill="#993721" stroke="none" font-size="21">반품</text></g>` : ''}
      ${warm ? ['#436861','#99583d','#b99967'].map((coat,i)=>`<g transform="translate(${600+i*75} ${282-i*6}) scale(${[.96,.81,.92][i]})">
        <path d="M-47 0l41-6 100 8-97 3zM-14-62L-16-9-30-3h28L3-46 11-9 7-2h24l-6-8-3-59z"/>
        <path d="M-17-136l1 13-5 7 6 1 4 9 14 3 11-24-8-14z" fill="${gold}"/>
        <path d="${i===1?'M-18-130q11-34 32-9l13 38-25 2-2-29z':'M-24-132l7-14 27 1 10 20-11 18-6-21z'}"/>
        <path d="M-12-126v4m-4 11h6" stroke-width="2.5"/>
        <path fill="${coat}" d="M-10-106q26-12 31 12l10 ${i===1?68:45}-56 0z"/>
        <path fill="url(#${id}cut)" d="M9-92l19 42-44 1z"/>
        <path d="M2-95L-6-65-26-72l-4 10 27 12 15-32" fill="${coat}"/>
        <path d="M-27-74l-10-3-4 9 11 6z" fill="${gold}"/>
        ${i===2?`<path fill="#6b4232" d="M-44-54h38v28h-38zm7 0v-7h18v7"/>`:''}
        </g>`).join('') : ''}
      <path d="M${readerX-54} 295l49-11 130 14-89 2z"/>
      <g transform="translate(${readerX} 120) scale(${cold?-1:1} 1)">
        <g class="${cold?'alley-leave':''}">
          <path d="${cold?'M-15 99l-14 63-15 8 28 3 22-50 27 43-4 10 21-7-8-14-22-57z':'M-19 101l-2 60-14 9h30l7-48 14 43-10 7h28l-7-12-4-61z'}"/>
          <path d="M-11 47l-4-6-7-1-1-9-6-1 6-10 2-14 35-1-2 25 4 19z" fill="${gold}"/>
          <path d="M-18 19v4m-5 11${warm?'q8 1 9-4':'h6'}" fill="none"/>
          <path d="M-10 10l9 14q4-9 7-2l-1 8 9 6 6-28z"/>
          <path fill="#bb663e" d="M-36 12q6-6 12-6Q-10-20 17-3l7 13z"/>
          <path fill="url(#${id}cut)" d="M-25 6Q-2-9 23 8z"/>
          <path fill="#669284" d="M-14 44q30-9 38 18l12 59-66-2 5-50z"/>
          <path fill="url(#${id}cut)" d="M19 62l16 58-59-1z"/>
          <path fill="#e2733e" d="M-18 38l30-6 8 12 29 11-7 12-29-18-34 5z"/>
          <path d="M-15 43l24-6m17 13 19 9" stroke="${gold}" stroke-width="2"/>
          ${cold?`<path d="M-4 100l10 1 2 13-9 1z" fill="${gold}"/><path d="M-3 61l-6 41 18 4 9-37" fill="#5b857a"/>`:
          `<g class="${warm?'alley-salute':''}">
            <g transform="${warm?'translate(-80 -48) rotate(-13)':'translate(-82 45) rotate(-9)'}">${paper}</g>
            <path fill="#78a693" d="${warm?'M7 54l-28-9-22-37-14 7 24 46 37 13':'M3 56l-9 25-30-4-4 16 43 8 15-33'}"/>
            <path fill="${gold}" d="${warm?'M-58 16l-5-14 16-7 5 14z':'M-37 93l-13-7 4-14 12 5z'}"/>
          </g>`}
        </g>
      </g>
    </g>
    ${weather==='snow'?`<g class="alley-flurry" fill="#fffbdf" opacity=".75">${repeat(94,i=>`<circle cx="${(i*83)%947}" cy="${(i*i*71)%397-45}" r="${1+i%3/2}"/>`)}</g>`:weather==='rain'?`<path class="alley-shower" stroke="#d9e6ca" stroke-width="1.5" opacity=".4" d="${repeat(64,i=>`M${i*89%941} ${i*i*23%373-42}l-6 12`)}"/>`:''}
    <path d="M0 0h920v330H0z" fill="url(#${id}grain)" pointer-events="none"/>
  </svg>`
}
