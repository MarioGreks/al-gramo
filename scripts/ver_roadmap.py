"""Muestra el roadmap de origin/main (no el de la rama actual) y qué tareas tienen un PR abierto.
Uso: py -3 scripts/ver_roadmap.py [--texto | --fragmento]
  sin opción   abre en el navegador la vista por etapas, las columnas por letra y el detalle
  --texto      lista las tareas pendientes en la terminal
  --fragmento  imprime el HTML de la vista por etapas, para pasarlo tal cual a show_widget"""
import html, json, os, re, subprocess, sys, tempfile, webbrowser

sys.stdout.reconfigure(encoding='utf-8')  # sin esto, redirigir la salida falla con tildes en Windows
LETRAS = (('O', 'Optimización'), ('P', 'Producción'), ('Q', 'Calidad de vida'), ('A', 'Estética'))
ID = r'[OPQA]\d+'

def run(*a):
    try:
        r = subprocess.run(a, capture_output=True, text=True, encoding='utf-8')
    except FileNotFoundError:  # git o gh no instalados
        return None
    return r.stdout if r.returncode == 0 else None

run('git', 'fetch', '-q', 'origin', 'main')
ref = os.environ.get('ROADMAP_REF', 'origin/main')  # para probar un cambio antes de fusionarlo
md, fuente = run('git', 'show', f'{ref}:docs/roadmap.md'), ref
if md is None:  # sin red, sin remoto o sin main: mejor el fichero local que nada, avisando
    md, fuente = open('docs/roadmap.md', encoding='utf-8').read(), 'COPIA LOCAL (no se pudo leer origin/main)'
md = md.replace('\r\n', '\n')

# en curso = PR abiertos cuyo título o rama citan un ID («[P9] filtros» o feat/P9-filtros)
prs = json.loads(run('gh', 'pr', 'list', '--state', 'open', '--json', 'number,title,headRefName,isDraft') or '[]')
curso = {}
for p in prs:
    for i in re.findall(rf'\b({ID})\b', p['title'] + ' ' + p['headRefName'], re.I):
        curso.setdefault(i.upper(), []).append(f"#{p['number']} {p['headRefName']}" + (' (borrador)' if p['isDraft'] else ''))

def progreso(bloque):
    """Casillas marcadas de una tarea, «3/4», o '' si no tiene."""
    c = re.findall(r'^\s+- \[([ x])\]', bloque, re.M)
    return f"{c.count('x')}/{len(c)}" if c else ''

if '--texto' in sys.argv:
    print(f'Roadmap de {fuente}')
    vias = dict(m.groups() for b in re.split(r'\n(?=\d+\. `|## )', md) if (m := re.match(rf'\d+\. `({ID})`.*?Llega por: (\w+)', b, re.S)))
    hechas = {m[1]: progreso(b) for b in re.split(r'\n(?=\d+\. `|## )', md) if (m := re.match(rf'\d+\. `({ID})`', b))}
    etapa = None
    for line in md.split('\n'):
        if line.startswith('## '): etapa = line[3:]; print(f'\n{etapa}')
        m = re.match(rf'(\d+)\. `({ID})` (.*)', line)
        if m and etapa and not m.group(3).startswith('~~'):
            titulo = re.sub(r'\*\*|`', '', m.group(3))[:80]
            print(f"  {m.group(1):>2}. {m.group(2):<4} {titulo}" + (f" [{vias[m.group(2)]}]" if m.group(2) in vias else '') + (f" [{hechas[m.group(2)]} hecho]" if hechas[m.group(2)] else '') + (f"  <- EN CURSO: {'; '.join(curso[m.group(2)])}" if m.group(2) in curso else ''))
    print('\nPR abiertos sin ID de tarea:', ', '.join(f"#{p['number']}" for p in prs if not re.search(rf'\b{ID}\b', p['title'] + p['headRefName'])) or 'ninguno')
    sys.exit()

def inline(t):
    t = html.escape(t)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    return re.sub(r'~~(.+?)~~', r'<s>\1</s>', t)

# un bloque por tarea o por cabecera de etapa
etapas, cards, etapa = [], {l: [] for l, _ in LETRAS}, ''
for bloque in re.split(r'\n(?=\d+\. `|## )', md):
    if bloque.startswith('## '):
        m = re.match(r'## (Etapa (\d+)) — ([^\n]+)', bloque)
        if m: etapa = m.group(2); etapas.append(((m.group(1), m.group(3)), []))
        continue
    m = re.match(r'\d+\. `(([OPQA])(\d+))` (~~)?\*\*(.+?)\*\*', bloque)
    if not m: continue
    i, letra, n, hecho, titulo = m.groups()
    titulo = inline(titulo.rstrip('.'))
    via = re.search(r'Llega por: (\w+)', bloque)
    if etapas:
        eh = '<span class="rv-en">en curso</span>' if i in curso else ''
        if via and not hecho: eh = f'<span class="rv-via">{via[1]}</span>' + eh
        if (p := progreso(bloque)) and not hecho: eh = f'<span class="rv-via">{p} hecho</span>' + eh
        etapas[-1][1].append(f'<div class="rv-t rv-{"x" if hecho else letra}"><i>{i}</i>{titulo}{eh}</div>')
    dep = re.search(r'Depende de: (.+?)\.?$', bloque, re.M)
    nota = '' if hecho else ' · '.join(filter(None, [f'E{etapa}', dep and f'depende de {dep[1]}']))
    eh = ' <span class="curso">EN CURSO</span>' if i in curso else ''
    cards[letra].append((int(n), f'<div class="c{" done" if hecho else ""}"><b>{i}</b><div>{titulo}{eh}<small>{inline(nota)}</small></div></div>'))

# vista por etapas: la «oficial»; usa las variables de color de show_widget si existen
V = lambda n, f: f'var(--{n},{f})'
CSSV = ('.rv-e{display:grid;grid-template-columns:104px 1fr;gap:8px;margin-bottom:8px}'
        f'.rv-n{{background:{V("bg-neutral", "#eee")};border-radius:8px;padding:8px;font-size:12px;line-height:1.35}}'
        '.rv-n b{font-weight:500;font-size:13px;display:block}.rv-n span{opacity:.7;font-size:11px}'
        '.rv-c{display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start}'
        '.rv-t{border-radius:8px;padding:5px 9px;font-size:12px;line-height:1.3}.rv-t i{font-style:normal;font-weight:500;margin-right:5px;font-size:11px;opacity:.8}'
        f'.rv-O{{background:{V("bg-warning", "#FAEEDA")};color:{V("text-warning", "#633806")}}}'
        f'.rv-P{{background:{V("bg-accent", "#E6F1FB")};color:{V("text-accent", "#0C447C")}}}'
        f'.rv-Q{{background:{V("bg-success", "#EAF3DE")};color:{V("text-success", "#27500A")}}}'
        '.rv-A{background:#EEEDFE;color:#3C3489}'
        f'.rv-x{{background:{V("bg-neutral", "#eee")};color:{V("text-muted", "#888")};text-decoration:line-through}}'
        '.rv-lg{display:flex;gap:10px;font-size:11px;margin-bottom:8px}.rv-lg span{padding:2px 8px;border-radius:6px}'
        '.rv-via{border:1px solid currentColor;border-radius:6px;padding:0 5px;font-size:10px;margin-left:5px}'
        '.rv-en{background:#fd0;color:#000;border-radius:6px;padding:0 5px;font-size:11px;margin-left:5px}')
leyenda = '<div class="rv-lg">' + ''.join(f'<span class="rv-{l}">{l} {nombre.lower()}</span>' for l, nombre in LETRAS) + '<span class="rv-x">hecho</span></div>'
vista = f'<style>{CSSV}</style>' + leyenda + ''.join(
    f'<div class="rv-e"><div class="rv-n"><b>{c[0]}</b><span>{html.escape(c[1])}</span></div><div class="rv-c">{"".join(t)}</div></div>' for c, t in etapas)
if '--fragmento' in sys.argv: print(vista); sys.exit()

grid = '<div class="cols">' + ''.join(
    f'<section class="{l}"><h3>{nombre}</h3>' + ''.join(c for _, c in sorted(cards[l])) + '</section>' for l, nombre in LETRAS) + '</div>'

# detalle: el markdown completo pasado a HTML sencillo
out, lista = [], False
for line in md.split('\n'):
    if lista and not line.startswith(' ') and not re.match(r'\d+\. ', line) and line.strip():
        out.append('</ul>'); lista = False
    if line.startswith('|'): continue
    m = re.match(r'(#{1,3}) (.*)', line)
    if m: out.append(f'<h{len(m.group(1))}>{inline(m.group(2))}</h{len(m.group(1))}>'); continue
    m = re.match(rf'(\d+)\. `({ID})` (.*)', line)
    if m:
        if not lista: out.append('<ul>'); lista = True
        eh = ' <span class="curso">EN CURSO: ' + html.escape('; '.join(curso[m.group(2)])) + '</span>' if m.group(2) in curso else ''
        out.append(f'<li class="t"><b>{m.group(1)}</b> <code>{m.group(2)}</code> {inline(m.group(3))}{eh}')
        continue
    m = re.match(r'\s+- (\[[ x]\] )?(.*)', line)
    if m: out.append('<div class="s">' + ('☑ ' if m.group(1) == '[x] ' else '☐ ' if m.group(1) else '• ') + inline(m.group(2)) + '</div>'); continue
    if line.startswith('---'): out.append('<hr>'); continue
    m = re.match(r'- (.*)', line)
    if m: out.append('<p class="n">• ' + inline(m.group(1)) + '</p>'); continue
    if line.strip(): out.append('<p>' + inline(line.strip('_')) + '</p>')
if lista: out.append('</ul>')

css = ('body{font:15px/1.5 system-ui;max-width:1100px;margin:2rem auto;padding:0 1rem}code{background:#eee;padding:0 4px;border-radius:4px}'
       '.t{margin-top:.6rem;list-style:none}.s{margin-left:2.2rem;color:#444}.curso{background:#fd0;padding:1px 6px;border-radius:6px;font-size:12px;color:#000}'
       '.n{margin:.2rem 0}h2{margin-top:2rem;border-bottom:1px solid #ccc}ul{padding-left:0}' + CSSV +
       '.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}.cols section{border-radius:12px;padding:0 12px 12px;color:#fff}'
       '.cols h3{color:#fff}.O{background:#331b00}.P{background:#031e45}.Q{background:#0e2a0e}.A{background:#26215C}'
       '.O .c{color:#e8a33d}.P .c{color:#8ab8f0}.Q .c{color:#4cc24c}.A .c{color:#a99cf5}'
       '.c{display:flex;gap:10px;padding:5px 0;border-top:1px solid #ffffff22}.c>b{min-width:2.4em}.c small{display:block;opacity:.7}'
       '.done{opacity:.45;text-decoration:line-through}.cols code{background:#ffffff22}')
proyecto = os.path.basename(os.getcwd())
ruta = os.path.join(tempfile.gettempdir(), 'roadmap_' + re.sub(r'[^\w-]', '_', proyecto) + '.html')
with open(ruta, 'w', encoding='utf-8') as f:
    f.write(f'<meta charset="utf-8"><title>Roadmap · {html.escape(proyecto)}</title><style>{css}</style>'
            f'<p><i>Fuente: {html.escape(fuente)}</i></p>' + vista + '<h2>Por categorías</h2>' + grid + '\n'.join(out))
webbrowser.open(ruta); print('Abierto:', ruta)
