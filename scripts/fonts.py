"""쓰는 글자만 남긴 글꼴을 src/fonts에 만든다. 화면의 글이나 자료의 이름이 늘어 tests/fonts.test.mjs가 실패하면 다시 돌린다.
원본은 https://github.com/google/fonts 의 ofl/blackhansans, ofl/songmyung, ofl/gothica1 (모두 SIL OFL 1.1)에서 받는다.
쓰는 법: npm run build && python scripts/fonts.py <원본 ttf가 든 폴더>"""
import html,sys
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from fontTools.subset import Options,Subsetter
from fontTools.ttLib import TTFont

out=Path('src/fonts')
# 갱신 시에는 수동 제작에 쓴 원본과 일치하는 글꼴만 받는다.
def original(source):
    if sys.argv[1]!='--weekly':
        return Path(sys.argv[1])/f'{source}.ttf'
    fonts={
        'BlackHanSans-Regular':'31960809284026681774a8e52dc19ebcad26cf69b0ad9d560f288296fbb52739',
        'SongMyung-Regular':'7f90ab20250911560212cc5819c7b205f9c6644bb96b65095d89fcae096bbf58',
        'GothicA1-Medium':'c8a0eb56fa6b13448688fed0799d503fe536a8c6b7acfafdfd580edb9c4c2192',
        'GothicA1-Bold':'2e883fa0ae548000996258b4101f2bb732a28b197264f49621a2cb16d6e9f126'
    }
    family=source.split('-')[0].lower()
    revision='d50d12f162efc7bde4ce60f64b03949c56c9f317'
    with urlopen(f'https://raw.githubusercontent.com/google/fonts/{revision}/ofl/{family}/{source}.ttf',timeout=30) as response:
        raw=response.read()
    if sha256(raw).hexdigest()!=fonts[source]:
        raise ValueError('글꼴 원본 검증 실패 '+source)
    return BytesIO(raw)
# 게임과 정적 쪽, 공유 그림에 나오는 모든 글자
text=''.join(p.read_text('utf-8') for p in [*Path('src').glob('*.mjs'),*Path('scripts').glob('*.mjs'),Path('scripts/preview.py'),*Path('data').glob('*.json')])
text+=''.join(html.unescape(p.read_text('utf-8')) for p in Path('dist').rglob('index.html'))
data=''.join(p.read_text('utf-8') for p in Path('data').glob('*.json'))
basic={chr(c) for c in range(0x20,0x7F)}|{c for c in text if not '가'<=c<='힣'}
hangul=lambda s:{c for c in s if '가'<=c<='힣'}
# 활자는 신문에 찍히는 이름과 질문, 이야기 문장에 쓴다
for source,name,chars in (('BlackHanSans-Regular','title',hangul(text)|basic),('SongMyung-Regular','type',hangul(text)|basic),('GothicA1-Medium','text',hangul(text)|basic),('GothicA1-Bold','text-bold',hangul(text)|basic)):
    font=TTFont(original(source),recalcTimestamp=False);options=Options();options.layout_features=['*'];options.notdef_outline=True
    subset=Subsetter(options);subset.populate(unicodes=[ord(c) for c in chars]);subset.subset(font);font.flavor='woff2';font.save(out/f'{name}.woff2')
    print(name,len(font.getBestCmap()),'글자',(out/f'{name}.woff2').stat().st_size//1024,'KB')
(out/'letters.txt').write_text(''.join(sorted(hangul(text))),'utf-8')
