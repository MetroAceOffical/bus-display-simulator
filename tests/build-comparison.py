from pathlib import Path
model=Path('src/model.js').read_text(encoding='utf-8').replace('export ', '')
render=Path('src/render.js').read_text(encoding='utf-8').split('\n',1)[1].replace('export ', '')
harness=Path('tests/browser-harness.html').read_text(encoding='utf-8')
harness=harness.replace('<script type="module">\nimport {renderSign} from \'../src/render.js\';\nimport {DEFAULT_FIELDS} from \'../src/model.js\';', '<script>\n'+model+'\n'+render)
Path('tests/standalone.html').write_text(harness,encoding='utf-8')
