function deskArt(kind){
  const ink='#192a2a', teal='#39726b', mint='#759e8d', gold='#eacb91', brass='#b68045', paper='#fff0bc', red='#c66239'
  const row=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
  const svg=(size,body)=>`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="100%" height="100%" viewBox="0 0 ${size}" fill="${ink}" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
  if(kind==='phone')return svg('360 240',`
    <ellipse cx="190" cy="207" rx="156" ry="19" opacity=".23" stroke="none"/>
    <path fill="none" stroke-width="7" d="M141 193C39 253 4 176 41 178S25 223 24 172C24 140 35 115 30 87Q27 68 60 68"/>
    <g fill="none">${row(13,i=>`<ellipse cx="${27+Math.sin(i*.44)*3}" cy="${87+i*7}" rx="12" ry="6" transform="rotate(13 26 ${87+i*7})"/>`)}</g>
    <g transform="rotate(4 183 124)">
      <path stroke-width="5" d="M62 179Q46 216 79 216H284Q303 216 315 193L324 169Z"/>
      <path fill="${teal}" stroke-width="5" d="M61 178L96 82Q99 55 122 55H270Q291 55 294 84L323 162Q327 178 295 202Q287 208 273 208H78Q48 208 61 178Z"/>
      <path fill="${mint}" d="M63 174L104 77Q108 70 121 70H254Q268 70 271 86L290 173Q293 190 273 190H81Q59 190 63 174Z"/>
      <path stroke="none" d="M90 111L106 76H265L276 112L265 104Q219 96 200 87L205 83H156L117 93Z"/>
      <path fill="none" stroke="${gold}" stroke-width="4" d="M71 173L94 119M78 183H112M121 183H132"/>
      <path fill="none" d="M61 191Q64 198 82 198H269Q291 198 303 184L322 165"/>
      ${row(9,i=>`<path stroke-width="2" d="M${280+i*3} ${127+i*6}l13 -13"/>`)}
      <g transform="translate(183 134) skewX(-6) scale(1 .82)">
        <ellipse cx="1" cy="5" rx="82" ry="63" fill="${teal}"/>
        <ellipse rx="79" ry="62" fill="${gold}" stroke-width="4"/>
        <ellipse rx="74" ry="57" stroke-width="1.5" fill="none"/>
        <g transform="scale(1 .8)">
        ${row(10,i=>`<g transform="rotate(${-45-29*i}) translate(54 0) rotate(${45+29*i})"><circle r="11.5" fill="${brass}" stroke-width="1.5"/><circle r="9.5" cy="1.5"/><text stroke="none" text-anchor="middle" y="7" font-family="Georgia,serif" font-weight="bold" font-size="17" fill="${paper}">${(i+1)%10}</text></g>`)}
        <circle r="37" fill="${teal}"/><circle r="30" fill="${paper}"/><circle r="25" stroke-width="1" fill="${gold}"/>
        <path d="M-22 -8H22M-22 9H22" stroke-width="1.5"/>
        <path fill="none" d="M-13 -4v8m8 -8v8m7 -8v8m6 -8h6L9 4"/>
        </g>
        <path fill="${brass}" d="M78 15L42 12Q34 17 43 22L74 27Z"/>
        <path stroke="${paper}" d="M46 16l26 3"/>
      </g>
      <path fill="${teal}" stroke-width="5" d="M43 62Q47 25 86 19Q177 2 277 15Q325 19 331 57L323 75L255 71L246 53Q180 45 131 57L116 81L52 82Z"/>
      <path fill="${mint}" stroke="none" d="M47 60Q52 29 90 21Q178 6 278 17Q317 20 326 51L307 45Q288 26 249 32Q200 25 121 38Q89 27 73 56Z"/>
      <path fill="none" stroke="${paper}" stroke-width="4" d="M61 40Q73 26 111 24M122 23Q167 16 216 18M267 21Q292 20 301 30"/>
      <path d="M120 48Q158 39 252 41L257 68L243 54Q183 48 131 58L116 78Z"/>
      ${row(2,i=>`<g transform="translate(${42+i*212} ${60-i*9}) rotate(${i?8:-5})">
        <rect width="79" height="30" rx="12" stroke-width="4"/>
        <rect y="-2" width="79" height="22" rx="8" fill="${teal}"/>
        <path stroke="${mint}" stroke-width="5" d="M6 6H48"/>
        <path stroke="${gold}" d="M10 5H24"/>
        ${row(5,j=>`<path stroke-width="2" d="M${54+j*4} 4l-5 10"/>`)}
        <path fill="${mint}" d="M5 21Q29 28 75 21" stroke-width="1"/>
      </g>`)}
      <path fill="${mint}" d="M126 72L130 48Q134 40 143 47L146 65ZM232 64L239 43Q248 38 251 48L254 69Z"/>
    </g>`)
  if(kind==='lever')return svg('120 140',`
    <ellipse cx="61" cy="125" rx="57" ry="12" stroke="none" opacity=".3"/>
    <path d="M7 102V124L99 133L114 115V95Z" fill="${teal}"/>
    <path d="M7 102L19 85L113 94L99 112Z" fill="${gold}"/>
    <path d="M99 112V133M11 108l82 8M11 118l80 7"/>
    <path d="M27 101Q34 63 57 62Q86 58 95 103L79 110Z" fill="${brass}"/>
    <path d="M26 101Q52 23 79 109Z" fill="${gold}"/>
    <path d="M53 99Q54 69 63 65L76 66L65 98"/>
    <g class="handle">
      <path fill="${brass}" d="M51 98L54 24H66L69 98Z"/>
      <path stroke="${paper}" stroke-width="4" d="M58 80L59 34"/>
      <path fill="${gold}" d="M50 29H70V40H50Z"/>
      <rect x="24" y="7" width="72" height="25" rx="10" fill="${red}" stroke-width="4"/>
      <path fill="#893b28" stroke="none" d="M27 20Q60 29 94 19Q93 30 86 30H34Q27 29 27 20Z"/>
      <path d="M34 13H63M70 13H74" stroke="${paper}" stroke-width="4"/>
      <path d="M38 9V30M82 9V30" stroke-width="2"/>
    </g>
    <circle cx="57" cy="94" r="14" fill="${brass}"/><circle cx="56" cy="93" r="9" fill="${gold}"/>
    <path d="M51 97L61 89"/>
    ${row(5,i=>`<path stroke-width="2" d="M${82+i*2} 102l3 -5"/>`)}`)
  if(kind==='press')return svg('360 240',`
    <ellipse cx="183" cy="209" rx="171" ry="19" stroke="none" opacity=".24"/>
    <path d="M17 169L46 145H346V187L315 211H17Z" fill="${teal}" stroke-width="5"/>
    <path d="M17 169H315L346 145M315 169V211M21 180H310M22 200H310"/>
    <path fill="${mint}" stroke-width="5" d="M39 160L45 60L74 34H306L325 55V155Z"/>
    <path d="M57 33L86 13H311L338 47V135L308 157L53 133Z" fill="${teal}" stroke-width="5"/>
    <path d="M57 33L86 13H311L282 33Z" fill="${mint}"/>
    <path d="M86 46H262V151H86Z"/>
    ${row(2,i=>`<g transform="translate(0 ${55+i*57})">
      <rect x="69" y="-20" width="220" height="47" rx="12" fill="${brass}" stroke-width="5"/>
      <path d="M88 -15H273V3H88Z" fill="${gold}" stroke="none"/>
      <path stroke="${paper}" stroke-width="6" d="M100 -11H181M192 -11H232"/>
      <path stroke-width="2" d="M87 9H275M89 16H273M89 21H272"/>
      ${row(13,j=>`<path stroke-width="1.6" d="M${208+j*5} 6l8 16"/>`)}
    </g>`)}
    ${row(2,i=>`<g transform="translate(${32+216*i} 0)">
      <path d="M-2 164L1 54Q2 33 23 33H42Q59 33 60 54L65 164Z" fill="${teal}" stroke-width="5"/>
      <path d="M3 159V54Q4 36 25 36L15 159Z" fill="${mint}" stroke="none"/>
      <path d="M-4 152H68V169H-4Z" fill="${brass}"/>
      <path stroke="${paper}" d="M1 156H37"/>
      ${row(2,k=>`<g transform="translate(30 ${62+k*57})"><circle r="22" fill="${brass}" stroke-width="4"/><circle r="16" fill="${gold}"/><path d="M-11 0L-6 -9H6L11 0L6 9H-6Z" fill="${teal}"/><path stroke="${gold}" d="M-4 4l8 -8"/></g>`)}
    </g>`)}
    <path d="M105 84H241C202 125 264 180 200 230H50C124 169 60 139 105 84Z" fill="${paper}" stroke-width="4"/>
    <path d="M106 86H236L227 100H97Z" stroke="none" fill="${gold}"/>
    <path d="M104 109H215M97 138H218M89 205H210" stroke-width="2"/>
    <path d="M103 117H153V129H100ZM160 117H192V129H159ZM200 117H214V129H200Z"/>
    <path d="M101 147H153Q159 168 153 189H102Q105 166 101 147Z" fill="${mint}"/>
    <path d="M105 185L120 164L134 175L141 168L152 186Z"/>
    ${row(7,i=>`<path stroke-width="2.5" d="M166 ${148+i*7}h${i===6?35:50}"/>`)}
    <path fill="${gold}" d="M90 211H222L201 230H50L70 211Z"/>
    <path d="M73 217H200M70 223H174" stroke-width="2"/>
    <path d="M324 73L341 62V90L324 100Z" fill="${red}"/>
    <path stroke="${gold}" d="M327 77l9 -7"/>
    ${row(4,i=>`<path d="M326 ${111+7*i}l9 -7"/>`)}`)
  if(kind==='bribe')return svg('120 90',`
    <g transform="rotate(-7 61 45)">
      <path d="M9 33L52 6Q59 2 65 6L110 33V78H9Z" fill="${brass}"/>
      ${row(2,i=>`<g transform="rotate(${i?8:-8} 60 38)"><rect x="21" y="14" width="80" height="39" fill="${mint}"/><path d="M26 19H96V47H26Z" stroke-width="1.5" fill="${gold}"/><circle cx="60" cy="33" r="14" fill="${teal}" stroke-width="2"/><path stroke="${paper}" stroke-width="2.5" fill="none" d="M51 28L56 39L60 29L65 39L69 28M50 33H70"/><path d="M33 26h8M81 26h8"/></g>`)}
      <path d="M9 32L60 57L110 32V78H9Z" fill="${gold}"/>
      <path d="M9 78L50 54Q60 48 69 54L110 78Z" fill="#e2ac60"/>
      <path stroke="${paper}" d="M14 38L43 52M15 72V44"/>
      <path d="M15 74H99" stroke="${brass}"/>
    </g>`)
  if(kind==='pen')return svg('120 90',`
    <path d="M11 53L25 44V33H53V44L66 53V79H11Z" fill="${teal}" stroke-width="4"/>
    <path d="M11 53H66V79H11Z"/>
    <rect x="22" y="28" width="34" height="11" rx="3" fill="${brass}"/>
    <path stroke="${paper}" d="M26 32H43M17 60V72"/>
    <path d="M24 57H47V74H24Z" fill="${gold}"/>
    <g transform="translate(51 72) rotate(42)">
      <path d="M0 8L-11 -15L-7 -28H7L11 -15Z" fill="${gold}"/>
      <path d="M0 7V-14"/><circle cy="-15" r="2"/>
      <rect x="-10" y="-83" width="20" height="58" rx="8"/>
      <path d="M-4 -74V-43" stroke="${mint}" stroke-width="4"/>
      <path d="M-11 -36H11V-25H-11Z" fill="${red}"/>
      <path d="M-7 -31H7" stroke="${gold}"/>
    </g>`)
  if(kind==='lens')return svg('120 90',`
    <g transform="rotate(-12 47 45)">
      <path d="M11 9H80V80L72 77L63 81L49 77L38 80L27 77L11 80Z" fill="${gold}"/>
      <path stroke-width="7" d="M20 21H66"/>
      ${row(6,i=>`<path stroke-width="2" d="M19 ${30+i*7}h21m7 0h22"/>`)}
    </g>
    <path d="M72 48L111 74L103 85L65 57Z" fill="${red}" stroke-width="4"/>
    <path stroke="${gold}" d="M83 60L101 72"/>
    <circle cx="57" cy="35" r="30" fill="${brass}" stroke-width="4"/>
    <circle cx="57" cy="35" r="24" fill="#b4d5bc"/>
    <path d="M42 35H69M45 44H64" stroke-width="4"/>
    <path d="M42 28Q46 19 56 19" stroke="${paper}" stroke-width="5" fill="none"/>`)
  if(kind==='type')return svg('120 90',`
    <g transform="rotate(-9 60 43)">
      <path d="M24 10H81L99 25V82H42L24 68Z" fill="${teal}" stroke-width="4"/>
      <path d="M24 68H81L99 82H42Z" fill="${mint}"/>
      <rect x="24" y="10" width="57" height="58" rx="3" stroke-width="4" fill="${brass}"/>
      <rect x="29" y="15" width="47" height="48" rx="2"/>
      <path d="M43 20H61L57 44H47Z" fill="${gold}" stroke="none"/>
      <circle cx="52" cy="54" r="6" fill="${gold}" stroke="none"/>
      ${row(6,i=>`<path stroke-width="2" d="M86 ${27+7*i}l9 8"/>`)}
      <path d="M43 73H75" stroke="${paper}"/>
    </g>`)
  return ''
}

function portraitArt(id){
  const ink='#242e2b',shade='#aa8760',paper='#f3dcae'
  const dots=Array.from({length:35},(_,i)=>`M${i%2?1:0} ${i*3}h90`).join('')
  const faces={
    senior:`
      <path d="M17 69Q9 64 14 46Q12 15 30 10Q55 -3 71 21Q76 32 74 48L79 61Q69 74 48 70Z"/>
      <path fill="${paper}" d="M31 72L36 56H57L61 73L46 90Z"/>
      <path stroke="none" fill="${shade}" d="M33 65L57 60L58 68L41 77Z"/>
      <path fill="${paper}" d="M24 35Q39 31 52 18Q57 32 66 32L63 51Q58 64 45 66Q35 65 28 55Z"/>
      <path fill="${shade}" stroke="none" d="M24 35Q37 35 52 18Q48 30 34 35L32 54L41 64L29 57ZM51 42L55 47L60 45L55 52Z"/>
      <path fill="none" d="M32 36L40 37M50 36L59 34M33 42L40 41M51 41L58 40M46 42L44 49L48 50M40 56Q47 58 53 54"/>
      <path stroke-width="2.5" d="M37 41v2M54 41v2"/>
      <path fill="none" d="M25 39L42 40Q44 49 31 47ZM49 40L65 37L60 46Q49 49 49 40ZM42 41H49"/>
      <path fill="none" stroke="${shade}" d="M20 31Q29 13 48 13M23 33Q40 24 43 19M63 19L70 30M18 49L20 59"/>
      <circle cx="25" cy="54" r="3" fill="${paper}"/>
      <path d="M0 100L6 82L30 70L47 89L61 69Q85 77 90 100Z"/>
      <path fill="${paper}" d="M24 73L32 66L47 87L33 82L30 89ZM47 87L61 65L68 73L61 88L57 82Z"/>
      <path stroke="${shade}" fill="none" d="M19 79L24 88L18 90L27 99M73 79L69 87L74 91L68 99"/>`,
    junior:`
      <path fill="${shade}" d="M1 100L7 81L31 71H59L84 82L90 100"/>
      <path fill="${paper}" d="M32 59L31 77L50 95L60 77L57 56Z"/>
      <path d="M32 61L33 71L55 80L58 61Z"/>
      <path fill="${paper}" d="M24 39Q13 34 20 49L27 52L33 61L46 68Q53 70 64 54L67 34L55 19L23 24Z"/>
      <path fill="${shade}" stroke="none" d="M23 28L57 27L38 35L32 34L35 53L45 66L29 55Z"/>
      <path d="M24 39L19 37L15 20L20 22Q19 10 41 7L36 4Q61 4 69 18L75 16L69 39L61 29L59 33L47 24Q44 31 33 34L36 26L27 36L27 47Z"/>
      <path stroke="${shade}" fill="none" d="M25 22L34 13M26 27Q43 9 56 14M57 18L64 23"/>
      <path fill="none" d="M34 38L42 36M54 36L62 37M35 43Q39 40 42 42M55 42Q58 40 61 43M49 41L52 49L49 50"/>
      <path stroke-width="3" d="M39 42v1M58 42v1"/>
      <path d="M41 54Q49 57 56 53Q53 64 41 54Z" fill="${paper}"/>
      <path fill="${paper}" d="M31 65L48 85L36 95L23 73ZM48 85L60 67L66 75L58 95Z"/>
      <path d="M43 90L48 85L54 90L52 94L55 100H44L46 94Z"/>
      <path d="M13 80L27 75L19 100H11ZM71 77L78 80L82 100H74Z"/>`,
    press:`
      <path fill="${shade}" d="M0 99L6 80L27 68H63L84 78L90 100Z"/>
      <path d="M24 66L44 87L66 66L76 80L66 83L70 88L56 100H34L17 83L24 81L14 78Z"/>
      <path fill="${paper}" d="M23 38Q12 34 17 49L22 51L24 62L35 72L53 73L67 60L69 52Q78 50 75 38L69 40V22H21Z"/>
      <path fill="${shade}" stroke="none" d="M20 29L68 31L61 37L52 36L46 49L53 49L63 42L62 54L56 55L46 68L31 61L39 71H53L66 60L69 31Z"/>
      <path d="M21 28L21 45L26 39L27 29ZM61 28L68 45L71 28ZM28 37L39 39L38 42ZM47 39L58 36L48 42Z"/>
      <path fill="none" d="M29 44H37M48 44H56M42 41L38 50L44 51M28 50L24 47M34 51L30 57M54 52L57 58M38 65H48"/>
      <path stroke-width="3" d="M33 44v1M52 44v1"/>
      <path d="M32 57Q41 49 52 56L55 60L43 57L32 60ZM37 61H49"/>
      <path d="M16 28Q15 8 43 7Q74 7 73 30L62 33L31 30Z"/>
      <path fill="${shade}" d="M16 24Q37 18 66 25L54 32L7 31Z"/>
      <path stroke="${paper}" fill="none" d="M24 18L33 12M42 11H50L51 19H42ZM15 28H39M16 88L25 99M69 96H80"/>
      <path fill="${paper}" d="M30 69L43 87L58 70L45 77Z"/>`,
    ads:`
      <path d="M1 100L7 82L30 69H58L84 80L90 100Z"/>
      <path fill="${paper}" d="M29 66L43 78L62 65L55 100H36Z"/>
      <path d="M38 81L43 78L49 82L46 88L50 100H38L41 88Z"/>
      <path fill="${paper}" d="M22 36Q20 11 43 11Q68 9 67 39Q76 32 73 47L67 52L64 63L53 72Q37 77 25 65L19 54Z"/>
      <path fill="${shade}" stroke="none" d="M48 19L62 34L58 52L50 63L28 65L41 72L53 71L66 61L67 21Z"/>
      <path d="M20 37Q11 22 27 12Q45 0 60 9Q77 14 67 44L62 43L60 29L54 20Q24 13 20 37Z"/>
      <path fill="none" stroke="${shade}" d="M24 20Q36 6 56 11M51 13Q65 14 67 25M60 22L66 31M22 81L33 98M68 80L57 99"/>
      <path fill="none" d="M24 35L34 34M43 34L55 33M24 42L32 40M43 40L51 41M36 43L31 50L39 51M30 50L26 56M46 49L52 54M34 65L43 64"/>
      <path d="M29 56Q41 56 49 52Q40 66 29 56Z" fill="${paper}"/>
      <g fill="none" stroke-width="2.7"><circle cx="28" cy="42" r="8"/><circle cx="48" cy="41" r="8"/><path d="M36 41H40M56 40L68 37"/></g>
      <path stroke="${paper}" d="M64 94L70 90L76 94Z"/>`,
    politics:`
      <path d="M22 50Q6 45 11 26Q6 16 26 11Q33 1 53 7Q67 4 71 15Q84 22 74 41L64 60Z"/>
      <path fill="${paper}" d="M30 55V72L45 88L60 71L58 55Z"/>
      <path fill="${shade}" stroke="none" d="M31 62L32 69L58 76L57 56Z"/>
      <path fill="${paper}" d="M22 41L25 29Q40 28 49 18L63 34L61 43Q72 35 67 51L60 53Q54 68 40 68Q25 66 22 41Z"/>
      <path fill="${shade}" stroke="none" d="M24 36Q40 36 48 23L54 35L54 48L45 60L38 67L52 63L60 52L62 34L49 20Z"/>
      <path fill="none" stroke="${shade}" d="M16 29Q17 17 31 16M22 26Q38 20 43 13M57 13Q72 18 70 31M57 19L66 29"/>
      <path fill="none" d="M26 37Q31 34 36 37M43 36Q50 32 55 36M27 42L35 41M44 41L52 40M38 42L35 50L40 51M33 56L47 55M36 58H43M31 51L29 56M46 49L51 54M52 43L55 44"/>
      <path stroke-width="3" d="M31 42v1M48 41v1"/>
      <circle cx="63" cy="53" r="3" fill="${paper}"/>
      <path d="M0 100L6 81L29 69L44 90L61 67L86 80L90 100Z"/>
      <path fill="${shade}" d="M30 66L44 90L59 65L69 74L47 100H40L19 74Z"/>
      <path fill="none" stroke="${paper}" stroke-width="3.5" stroke-dasharray=".1 4" d="M34 73Q43 90 56 73"/>
      <path fill="${paper}" d="M68 83L73 90L68 96L63 90Z"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="100%" height="100%" viewBox="0 0 90 100" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="${ink}">
    <path d="M0 0H90V100H0Z" fill="${paper}" stroke="none"/>
    <path d="${dots}" stroke-dasharray=".1 3" opacity=".24"/>
    ${faces[id]||''}
    <path d="${dots}" stroke-dasharray=".1 3" stroke-width="1" opacity=".22"/>
  </svg>`
}

// 글 대신 쓰는 작은 기호. 색은 글자색을 따르고, 뜻은 쓰는 쪽에서 aria-label로 붙인다.
function glyph(kind){
  const line='fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'
  const shapes={
    coin:`<circle cx="12" cy="12" r="9.5" ${line}/><path d="M7 9l2.4 7L12 10.4 14.6 16 17 9M6 12.4h12" ${line}/>`,
    heart:'<path d="M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.6 4.8 4.8 0 0 1 21 8.8C21 15 12 20.5 12 20.5Z"/>',
    horn:`<path d="M3 9.5v5h3.6L15 19V5L6.6 9.500Z"/><path d="M18 9q2 3 0 6M20.5 6.500q3.5 5.5 0 11" ${line}/>`,
    target:`<circle cx="12" cy="12" r="9.5" ${line}/><circle cx="12" cy="12" r="5.2" ${line}/><circle cx="12" cy="12" r="1.8"/>`,
    lens:`<circle cx="10.5" cy="10.5" r="6.5" ${line}/><path d="M15.5 15.5 21 21" ${line} stroke-width="3.4"/>`,
    mail:`<path d="M3 6h18v12.500H3Z M3 6.500l9 7 9-7" ${line}/>`,
    paper:`<path d="M4 4h13v16H6a2 2 0 0 1-2-2ZM17 8h3v10a2 2 0 0 1-2 2" ${line}/><path d="M7 8h7M7 12h7M7 16h4" ${line}/>`,
    person:'<circle cx="12" cy="7.5" r="4.2"/><path d="M4 21c0-5 3.2-8 8-8s8 3 8 8Z"/>',
    back:`<path d="M5 9h9a5 5 0 0 1 0 10H8M5 9l4-4M5 9l4 4" ${line}/>`,
    home:'<path d="M12 3 2.5 11H5v9.500h5V15h4v5.500h5V11h2.500Z"/>',
    crowd:'<circle cx="8" cy="8.5" r="3.2"/><circle cx="16.5" cy="8.5" r="3.2"/><path d="M2 19.500c0-4 2.4-6.3 6-6.300s6 2.3 6 6.300ZM15 19.500c0-2.4-.6-4.3-1.7-5.7.900-.4 2-.6 3.2-.6 3.5 0 5.5 2.3 5.5 6.300Z"/>',
    pen:`<path d="M4 20l1.2-5L16 4.200a2.3 2.3 0 0 1 3.6 3.600L9 18.800Z" ${line}/>`,
    two:`<path d="M3 5h9v13H3Z" ${line}/><path d="M12 8h9v13h-9Z" ${line}/><path d="M5.5 9h4M5.5 12h4M14.5 12h4M14.5 15h4" ${line} stroke-width="1.6"/>`,
    clock:`<circle cx="12" cy="12" r="9.5" ${line}/><path d="M12 6.5V12l4 2.5" ${line}/>`,
    overlap:`<circle cx="9" cy="12" r="6.5" ${line}/><circle cx="15" cy="12" r="6.5" ${line}/><path d="M12 6.300a6.5 6.5 0 0 1 0 11.4 6.5 6.5 0 0 1 0-11.400Z"/>`
  }
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${shapes[kind]}</svg>`
}
