# 화면을 정한 까닭과 코드

《기자의 인생》은 1970년대 신문사 편집국입니다. 모든 화면은 **녹색 편집대 위에 놓인 회색 신문지**이고, 빨강은 별색 인쇄, 노랑은 등불과 손잡이에만 씁니다.

| 문지르기 | 넓은 화면 |
|---|---|
| ![빈자리를 연필로 문질러 찰스 다윈을 찾는 휴대폰 화면](screens/rub.webp) | ![넓은 화면: 왼쪽에 제목과 울리는 전화, 오른쪽에 신문](screens/wide.png) |

## 정보의 순서

1. 무엇을 하는 곳인지 한 줄: “AI의 답에서 사라진 이름을 되찾는 신문 게임”
2. 오늘의 소식: “다섯 이름이 사라졌다”
3. 할 일 하나: 빈자리 문지르기. 첫 빈자리는 반쯤 문질러진 채로 열린다
4. 찾은 이름의 근거: 언제 어느 AI가 말했고, 언제 0곳이 됐는지
5. 이어서 할 일 셋: 다시 싣기, 돌아오는지 지켜보기, 발표 문장 복사
6. 결론: 다섯을 다 찾은 사람에게만, 한 곳만 말한 이름이 사라진 비율과 센 기록 전부를 보여 준다

이름 넣는 칸, 이번 주 호외, 주소 모음은 신문 아래에 둔다.

## 글꼴 셋, 저마다 한 가지 일

| 글꼴 | 하는 일 | 고른 까닭 |
|---|---|---|
| 검은한산스 | 제호, 제목, 단추, 숫자 | 1970년대 신문의 굵은 견출 고딕. 목판화 그림과 선의 굵기가 맞는다 |
| 송명 | 신문에 찍힌 이름, 사람의 말 | 납활자 명조의 거친 끝이 남아 있다 |
| 고딕A1 | 안내와 작은 글 | 13px에서도 또렷하다 |

모두 공개 글꼴(SIL OFL 1.1)이다. 쓰는 글자만 남겨 게임에 넣었기 때문에 어느 휴대폰에서나 같은 모양이고 인터넷 없이도 보인다([만드는 코드](../scripts/fonts.py), [빠진 글자 검사](../tests/fonts.test.mjs)).

<!-- 코드: src/fonts.css -->
```css
@font-face{font-family:"Black Han Sans";src:url(fonts/title.woff2) format("woff2");font-weight:100 900;font-display:swap}
```

## 색

<!-- 코드: src/career.css -->
```css
#career{
 --news:#e8e6da;--sun:#f2c16e;--pine:#132827;--leaf:#94ceaf;--brick:#9e2633;
```

신문지는 크림색이 아니라 회색(#e3e1d5)이다. 글자와의 명암비는 11.6:1, 빨강 글자는 5.2:1이다.

## 휴대폰에서 달라지는 것

글의 시작점을 맞추기 위해 설명과 원고는 왼쪽으로 정렬하고, 제호와 짧은 행동 안내는 가운데에 둡니다. 제목과 짧은 설명은 띄어쓰기에서 줄을 나누고 두 줄의 길이를 고르게 맞춥니다. 결과에서 가장 먼저 읽을 숫자와 이름만 금색으로 강조합니다. 질문 원문을 펼치면 아래쪽 안내가 스크롤을 따라가도록 고정을 풀어 신문을 가리지 않게 했습니다.

빈자리는 손가락 높이 44px이고, 빈자리에서 시작한 손짓만 문지르기가 된다. 활자 위에서 밀면 화면이 그대로 내려간다.

<!-- 코드: src/career.css -->
```css
#career .rub-gap{display:block;height:44px;padding:0;border-radius:0;background:#f2f1ef;box-shadow:inset 0 1px 4px #75715c77,0 0 0 1px #c6c2af;cursor:crosshair;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
```

<!-- 코드: src/rub.mjs -->
```js
  // 빈자리에서 시작한 손짓만 따라간다. 떼지 않고 지나가면 여러 빈자리를 함께 문지른다.
  on(paper,'pointerdown',e=>{
    if(!e.isPrimary||e.button||!e.target.closest('.rub-gap'))return
    stroke={x:e.clientX,y:e.clientY,far:0,gap:under(e)}
    if(e.pointerType==='mouse')e.preventDefault()
  })
```

이름을 찾으면 전화와 ‘다시 싣기’ 단추가 화면 아래에 붙어, 신문을 가리지 않고 엄지에 닿는다. 700px 아래에서는 화면 끝까지 넓히고, 360px 아래에서는 그림과 글자를 줄이고, 900px부터는 왼쪽 제목 아래로 옮긴다.

<!-- 코드: src/career.css -->
```css
.cover-call{display:grid;justify-items:center}.cover-call:has(.rub-call){position:sticky;bottom:0;z-index:4;padding:9px 0 12px;background:linear-gradient(#0f1f1ef2,#0f1f1e);border-top:1px solid #ccc8b477}
/* … */
@media(max-width:700px){.cover-call:has(.rub-call){margin-inline:-4vw;padding-inline:4vw}.cover-call:has(.comparison-source details[open]){position:static}}
/* … */
@media(max-width:360px){#career .ticker{font-size:14px;letter-spacing:0}#career .ticker span{font-size:13px}
/* … */
.cover-call{justify-items:start}.cover-call:has(.rub-call){position:static;margin-top:14px;padding:0;background:none;border:0}
```

## 하지 않기로 한 것

보라·파랑 그라데이션, 이모지 아이콘, 한쪽에 색 띠를 두른 카드, 숫자 상자의 격자, 빛나는 유리 상자, 크림색 종이와 벽돌색의 조합, 가운뎃점으로 이은 꼬리표, 단추 끝의 화살표.
