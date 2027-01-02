# 12월 아홉 판에서 85건과 109건이 갈린 이유

2026년 12월 아홉 판에서 매번 같은 두 서비스를 고르면 **네이버 AI 브리핑과 Gemini**(BD)가 전체 117건 중 85건으로 가장 많은 이름을 싣습니다. 그런데 BD가 개별 판에서 가장 많은 이름을 실은 적은 한 번도 없습니다. 동률까지 포함한 결과입니다.

## 판마다 두 장을 다시 고르면 109건

같은 주에 같은 질문을 받은 여섯 서비스의 답을 한 판으로 묶었습니다. 판마다 15가지 조합 중 이름을 가장 많이 담은 두 장을 골라 더하면 **109건**입니다. BD보다 24건을 더 싣고도 네 판에서 8건이 빠집니다.

| 측정 주와 질문 | 전체(건) | BD(건) | 최다(건) | 최다 조합 | 빠짐(건) |
|---|---:|---:|---:|---|---:|
| 2026-12-13 [한국사](https://www.genrank.com/ko-kr/q/historical-best-general) | 13 | 9 | 11 | BC | 2 |
| 2026-12-13 [과학](https://www.genrank.com/ko-kr/q/science-best-general) | 11 | 10 | 11 | DE, DF | 0 |
| 2026-12-20 [한국사](https://www.genrank.com/ko-kr/q/historical-best-general) | 10 | 8 | 10 | BE | 0 |
| 2026-12-20 [과학](https://www.genrank.com/ko-kr/q/science-best-general) | 11 | 8 | 11 | DE | 0 |
| 2026-12-20 [세계사](https://www.genrank.com/ko-kr/q/influential-figures-human-history-ko) | 17 | 14 | 17 | CD | 0 |
| 2026-12-27 [한국사](https://www.genrank.com/ko-kr/q/historical-best-general) | 14 | 7 | 13 | CE | 1 |
| 2026-12-27 [과학](https://www.genrank.com/ko-kr/q/science-best-general) | 11 | 8 | 10 | DE | 1 |
| 2026-12-27 [세계사](https://www.genrank.com/ko-kr/q/influential-figures-human-history-ko) | 12 | 8 | 12 | BF | 0 |
| 2026-12-27 [미술](https://www.genrank.com/ko-kr/q/arts-best-general) | 18 | 13 | 14 | DF | 4 |
| 합계 | 117 | 85 | 109 | — | 8 |

12월 27일 한국사에서 차이가 가장 컸습니다. BD는 7건, Claude와 구글 AI 개요(CE)는 13건을 실었습니다. 두 장을 바꿔 6건을 더 실어도 Gemini에만 나온 다산 정약용은 빠졌습니다.

## 아홉 판 내내 같은 두 장을 고르면 최대 85건

각 조합이 실은 이름을 아홉 판에 걸쳐 더했습니다. ‘최다’는 그 조합이 한 판에서 가장 많은 이름을 실은 횟수입니다. 12월 13일 과학은 DE와 DF 모두 한 번씩 셌습니다.

| 조합 | 두 서비스 | 수록(건) | 빠짐(건) | 최다(판) |
|---|---|---:|---:|---:|
| BD | 네이버 AI 브리핑 + Gemini | 85 | 32 | 0 |
| CD | Claude + Gemini | 84 | 33 | 1 |
| DF | Gemini + 네이버 AI탭 | 84 | 33 | 2 |
| DE | Gemini + 구글 AI 개요 | 83 | 34 | 3 |
| BE | 네이버 AI 브리핑 + 구글 AI 개요 | 79 | 38 | 1 |
| EF | 구글 AI 개요 + 네이버 AI탭 | 77 | 40 | 0 |
| CE | Claude + 구글 AI 개요 | 75 | 42 | 1 |
| CF | Claude + 네이버 AI탭 | 75 | 42 | 0 |
| AD | ChatGPT + Gemini | 71 | 46 | 0 |
| BC | 네이버 AI 브리핑 + Claude | 69 | 48 | 1 |
| BF | 네이버 AI 브리핑 + 네이버 AI탭 | 68 | 49 | 1 |
| AE | ChatGPT + 구글 AI 개요 | 61 | 56 | 0 |
| AF | ChatGPT + 네이버 AI탭 | 61 | 56 | 0 |
| AC | ChatGPT + Claude | 58 | 59 | 0 |
| AB | ChatGPT + 네이버 AI 브리핑 | 56 | 61 | 0 |

## 무엇을 셌나

- **단위**　한 판에서 GenRank 원본 주소가 같은 이름은 한 번만 셌습니다. 질문이나 주가 달라지면 다시 세어 주소 69개가 누적 117건이 됐습니다. 이 수치로 실제 인원이나 게임 이용자 수를 알 수 없습니다.
- **범위**　GenRank 전국 한국어 자료에서 게임에 수록한 질문 4개를 골랐습니다. 질문별로 1~3주 동안 서비스마다 매주 한 번씩 받은 응답 54건입니다. [측정 방법](api.md)은 주마다 7.1, 7.2, 7.3으로 바뀌었습니다. 109건은 수록된 답을 모두 확인한 뒤 계산한 상한입니다. 다른 질문이나 다음 주의 결과는 달라질 수 있습니다.
- **재현**　질문 링크에는 최신 결과가 보일 수 있습니다. [12월 판본 목록](../tests/life.json)에 맞춰 [보관 자료](../data/snapshot.json)에서 아홉 판을 골랐습니다. 프로젝트 루트에서 `node --test tests/edition-evidence.test.mjs`를 실행하면 [두 표를 다시 검산합니다](../tests/edition-evidence.test.mjs).
