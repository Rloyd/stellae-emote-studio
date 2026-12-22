"""把 src/ 和 layers/ 打包成一个可以直接打开的 index.html。只需要 Python 3，不用装别的库。
用法：python3 tools/build.py"""
import base64, json, pathlib, urllib.parse
R = pathlib.Path(__file__).resolve().parent.parent
read = lambda p: (R / p).read_text(encoding='utf-8')
data = json.loads(read('layers/layers.json'))
imgs = {l['id']: 'data:image/webp;base64,' + base64.b64encode((R / 'layers' / (l['id'] + '.webp')).read_bytes()).decode() for l in data['layers']}
# 画出来的闭眼睫毛，跟着眼睑曲线弯
for k in ('lidL', 'lidR'):
    imgs[k] = 'data:image/webp;base64,' + base64.b64encode((R / 'layers' / (k + '.webp')).read_bytes()).decode()
# 自带头部的形象：layers/<头部 id>/<部件>.webp
for h in data.get('heads', [])[1:]:
    for part in [*h['layers'], 'lidL', 'lidR']:
        f = R / 'layers' / h['id'] / (part + '.webp')
        if f.exists():
            imgs[h['id'] + '/' + part] = 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode()
dump = lambda o: json.dumps(o, ensure_ascii=False).replace('<', '\\u003c')
html = read('src/template.html').replace('%MARK%', 'data:image/svg+xml,' + urllib.parse.quote(read('src/logo-mark.svg'))).replace('<!--WORD-->', read('src/logo-word.svg'))
for mark, text in {'/*CSS*/': read('src/ui.css'), '/*DATA*/': f'window.XDATA={dump(data)};window.XIMG={dump(imgs)};',
                   '/*ENGINE*/': read('src/engine.js'), '/*GIF*/': read('src/gif.js'), '/*WIZ*/': read('src/wizard.js'), '/*UI*/': read('src/ui.js')}.items():
    assert html.count(mark) == 1, mark
    html = html.replace(mark, text)
(R / 'index.html').write_text(html, encoding='utf-8')
print(f"index.html {len(html)/1e6:.1f} MB，{len(data['outfits'])} 套形象")
