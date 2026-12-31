"""쓰는 글자만 남긴 글꼴을 src/fonts에 만든다. 화면의 글이나 자료의 이름이 늘어 tests/fonts.test.mjs가 실패하면 다시 돌린다.
원본은 https://github.com/google/fonts 의 ofl/blackhansans, ofl/songmyung, ofl/gothica1 (모두 SIL OFL 1.1)에서 받는다.
쓰는 법: npm run build && python scripts/fonts.py <원본 ttf가 든 폴더>"""
import html,json,re,sys
from pathlib import Path
from fontTools.subset import Options,Subsetter
from fontTools.ttLib import TTFont

raw,out=Path(sys.argv[1]),Path('src/fonts')
# 게임과 정적 쪽, 공유 그림에 나오는 모든 글자
text=''.join(p.read_text('utf-8') for p in [*Path('src').glob('*.mjs'),*Path('scripts').glob('*.mjs'),Path('scripts/preview.py'),*Path('data').glob('*.json')])
text+=''.join(html.unescape(p.read_text('utf-8')) for p in Path('dist').rglob('index.html'))
data=''.join(p.read_text('utf-8') for p in Path('data').glob('*.json'))
basic={chr(c) for c in range(0x20,0x7F)}|{c for c in text if not '가'<=c<='힣'}
hangul=lambda s:{c for c in s if '가'<=c<='힣'}
# 활자는 신문에 찍히는 이름과 질문, 이야기 문장에 쓴다
for source,name,chars in (('BlackHanSans-Regular','title',hangul(text)|basic),('SongMyung-Regular','type',hangul(text)|basic),('GothicA1-Medium','text',hangul(text)|basic),('GothicA1-Bold','text-bold',hangul(text)|basic)):
    font=TTFont(raw/f'{source}.ttf');options=Options();options.layout_features=['*'];options.notdef_outline=True
    subset=Subsetter(options);subset.populate(unicodes=[ord(c) for c in chars]);subset.subset(font);font.flavor='woff2';font.save(out/f'{name}.woff2')
    print(name,len(font.getBestCmap()),'글자',(out/f'{name}.woff2').stat().st_size//1024,'KB')
(out/'letters.txt').write_text(''.join(sorted(hangul(text))),'utf-8')
