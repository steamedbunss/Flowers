"""Check that the page's two sides stay apart: the Garden with Flower Sim (web/garden/) and the Jar (web/jar/).

    python checks/check_apart.py

1. Names: a side's scripts use what they define themselves and what is shared (web/shared/), never the other side's; the shared
   scripts use neither's, and nobody a name that isn't there. All of them go through the two lists of web/shared/places.js: SIDES and PLACES.
2. The page: no side's scripts or styles touch the other's elements, and the shared ones touch neither's.
3. No side asks for the other's place by name, and the shared scripts for none ("if this is the Jar ..." belongs on its list).
4. The lists: both sides and all three places say the same things, and nothing is asked of them that isn't there.
5. Every file in web/ is on the page, once.

Names are found with the parser that node brings along (acorn), so a word in a text or a comment is no name.
"""
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(os.path.dirname(HERE), "web")   # the page's own files
WHO = {"garden": "the Garden and Flower Sim", "jar": "the Jar", "shared": "what is shared"}
OTHERS = {"garden": ["jar"], "jar": ["garden"], "shared": ["garden", "jar"]}   # whose things each may not use
PLACES = {"garden": ["garden", "sim"], "jar": ["jar"]}   # the places each side has
# What the scripts use of the browser, besides what node has as well.
BROWSER = {"window", "document", "location", "history", "innerWidth", "innerHeight", "devicePixelRatio", "addEventListener", "matchMedia",
           "requestAnimationFrame", "ResizeObserver", "Worker", "Image", "module", "require"}

ok = True


def expect(cond, what):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what)


def read(name):
    with open(os.path.join(WEB, *name.split("/")), encoding="utf-8") as f:
        return f.read()


# For every script: what it defines for all, what it uses that it doesn't define, its texts, and what it asks of the lists.
PARSE = r"""
const acorn = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs'), [web, ...files] = process.argv.slice(1), out = {};
const kids = n => Object.entries(n).filter(([k]) => k !== 'type').flatMap(([, v]) => v).filter(v => v && typeof v.type === 'string');
const isFunction = n => /Function/.test(n.type);
function names(p, to) {   // that a pattern makes: a, { b, c: d }, [e], f = 1, ...g
  if (!p) return to;
  if (p.type === 'Identifier') to.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => names(q.type === 'RestElement' ? q.argument : q.value, to));
  else if (p.type === 'ArrayPattern') p.elements.forEach(e => names(e, to));
  else if (p.type === 'AssignmentPattern') names(p.left, to);
  else if (p.type === 'RestElement') names(p.argument, to);
  return to;
}
function vars(n, to) { if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach(d => names(d.id, to)); kids(n).forEach(k => { if (!isFunction(k)) vars(k, to); }); return to; }
function made(list, to = []) {   // by a block's own statements
  for (const s of list) if (s.type === 'VariableDeclaration') s.declarations.forEach(d => names(d.id, to)); else if (/^(Function|Class)Declaration$/.test(s.type)) to.push(s.id.name);
  return to;
}
for (const file of files) {
  const tree = acorn.parse(fs.readFileSync(web + '/' + file, 'utf8'), { ecmaVersion: 'latest' }), own = vars(tree, made(tree.body)), uses = new Set(), texts = new Set(), asks = new Set();
  const listOf = n => n.type === 'MemberExpression' && n.object.name === 'SIDES' && !n.computed ? 'SIDES.' + n.property.name : n.type === 'CallExpression' && n.callee.name === 'place' ? 'place()' : null;
  const walk = (n, known) => {
    if (!n) return;
    const all = (list, k = known) => list.forEach(x => walk(x, k)), inner = list => [new Set(list), ...known];
    if (n.type === 'Identifier') { if (!known.some(s => s.has(n.name))) uses.add(n.name); return; }
    if (n.type === 'Literal') { if (typeof n.value === 'string') texts.add(n.value); return; }
    if (n.type === 'TemplateElement') { texts.add(n.value.raw); return; }
    if (n.type === 'MemberExpression') { const of = listOf(n.object); if (of && !n.computed) asks.add(of + '.' + n.property.name); walk(n.object, known); if (n.computed) walk(n.property, known); return; }
    if (n.type === 'VariableDeclarator' && n.init && n.id.type === 'ObjectPattern' && listOf(n.init)) for (const p of n.id.properties) asks.add(listOf(n.init) + '.' + p.key.name);
    if (n.type === 'Property' || n.type === 'MethodDefinition' || n.type === 'PropertyDefinition') { if (n.computed) walk(n.key, known); walk(n.value, known); return; }
    if (n.type === 'LabeledStatement') return walk(n.body, known);
    if (/^(Break|Continue)Statement$|^MetaProperty$/.test(n.type)) return;
    if (isFunction(n)) { const block = n.body.type === 'BlockStatement', here = inner([...n.params.reduce((l, p) => names(p, l), ['arguments', n.id ? n.id.name : '']), ...(block ? vars(n.body, made(n.body.body)) : [])]); all(n.params, here); return block ? all(n.body.body, here) : walk(n.body, here); }
    if (n.type === 'BlockStatement' || n.type === 'StaticBlock') return all(n.body, inner(made(n.body)));
    if (n.type === 'SwitchStatement') { walk(n.discriminant, known); return all(n.cases, inner(made(n.cases.flatMap(c => c.consequent)))); }
    if (/^For/.test(n.type)) return all(kids(n), inner(made([n.init || n.left].filter(Boolean))));
    if (n.type === 'CatchClause') return walk(n.body, inner(names(n.param, [])));
    all(kids(n), n.type === 'ClassExpression' && n.id ? inner([n.id.name]) : known);
  };
  walk({ type: 'Program', body: tree.body }, [new Set(own)]);
  out[file] = { own, uses: [...uses], strange: [...uses].filter(n => !(n in globalThis)), texts: [...texts], asks: [...asks] };
}
// What the lists say: they only name what they need, so they can be read without the rest of the page.
const thing = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : thing, apply: () => thing }), parts = ['shared/places.js', 'garden/place.js', 'jar/place.js'].map(f => fs.readFileSync(web + '/' + f, 'utf8')).join('\n');
const { SIDES, PLACES } = new Function('document', 'location', 'addEventListener', 'play', parts + '; return { SIDES, PLACES };')(thing, { hash: '' }, () => {}, 'garden');
const said = (o, deep) => Object.keys(o).flatMap(k => deep.includes(k) ? [k, ...Object.keys(o[k]).map(j => k + '.' + j)] : [k]);
console.log(JSON.stringify({ files: out, sides: Object.fromEntries(Object.entries(SIDES).map(([k, v]) => [k, said(v, [])])), places: Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, said(v, ['view', 'card', 'clock'])])) }));
"""


def side_of(name):
    return name.split("/")[0]


def main():
    template = read("template.html")
    scripts = re.findall(r"^/\*@FILE:([\w./-]+\.js)@\*/$", template, re.M)
    styles = re.findall(r"^/\*@FILE:([\w./-]+\.css)@\*/$", template, re.M)
    markup = re.findall(r"^<!--@FILE:([\w./-]+)#(\w+)@-->$", template, re.M)
    disk = sorted(f"{folder}/{name}" for folder in WHO for name in os.listdir(os.path.join(WEB, folder)) if name.endswith((".js", ".css", ".html")))
    print("every file:")
    listed = scripts + styles + sorted({name for name, _ in markup})
    listed += [n for name in sorted({m for m, _ in markup}) for n in re.findall(r"^/\*@FILE:([\w./-]+)@\*/$", read(name), re.M)]
    lost, twice = [n for n in disk if n not in listed], sorted({n for n in listed if listed.count(n) > 1})
    expect(not lost and not twice, f"all {len(disk)} files are on the page, once" + (f"; not on it: {lost}" if lost else "") + (f"; twice: {twice}" if twice else ""))
    parts = [(name, part) for name in sorted({m for m, _ in markup}) for part in re.findall(r"^<!--@PART:(\w+)@-->$", read(name), re.M)]
    expect(sorted(parts) == sorted(markup), f"and all {len(parts)} parts of the markup")

    ids = {side: set(re.findall(r'\bid="([\w-]+)"', read(f"{side}/{side}.html"))) for side in ("garden", "jar")}
    print("the styles:")
    for name in styles:
        css, side = re.sub(r"/\*.*?\*/", "", read(name), flags=re.S), side_of(name)
        for other in OTHERS[side]:
            wrong = sorted(set(re.findall(r"#([\w-]+)", css)) & ids[other]) + sorted(set(re.findall(rf"\.(?:{'|'.join(PLACES[other])})(?![\w])", css)))
            expect(not wrong, f"web/{name} leaves {WHO[other]} alone" + (f": {wrong[:6]}" if wrong else ""))

    print("the scripts:")
    node = shutil.which("node")
    if not node:
        print("  (node not found: the scripts not looked at)")
        return 0 if ok else 1
    run = subprocess.run([node, "--expose-internals", "-e", PARSE, WEB, *scripts], capture_output=True, text=True, encoding="utf-8")
    if run.returncode and "internal/deps/acorn" in run.stderr:
        print("  (this node has no parser to lend: the scripts not looked at)")
        return 0 if ok else 1
    if run.returncode:
        expect(False, "the scripts can be read: " + run.stderr.strip()[-400:])
        return 1
    data = json.loads(run.stdout)
    files, owner, clash = data["files"], {}, []
    for name, f in files.items():
        for n in set(f["own"]):
            if n in owner:
                clash.append(f"{n} ({owner[n]}, {name})")
            owner[n] = name
    expect(not clash, f"{len(owner)} names, each defined in one file" + (f"; twice: {clash[:6]}" if clash else ""))
    nobody = [f"{name} uses {n}" for name, f in files.items() for n in f["strange"] if n not in owner and n not in BROWSER]
    expect(not nobody, "and none is used that nobody defines" + "".join(f"\n         {w}" for w in nobody[:12]))
    for side, others in OTHERS.items():
        mine = [name for name in files if side_of(name) == side]
        for other in others:
            wrong = [f"{name} uses {n} of {owner[n]}" for name in mine for n in files[name]["uses"] if n in owner and side_of(owner[n]) == other]
            expect(not wrong, f"web/{side}/ ({len(mine)} scripts) uses nothing of web/{other}/" + "".join(f"\n         {w}" for w in wrong[:12]))
            touched = [f"{name}: {i}" for name in mine for i in sorted(ids[other]) if any(re.search(rf"(?<![\w-]){re.escape(i)}(?![\w-])", text) for text in files[name]["texts"])]
            expect(not touched, "  nor its elements" + "".join(f"\n         {w}" for w in touched[:12]))
            asked = [f"{name}: '{text}'" for name in mine for text in files[name]["texts"] if text in PLACES[other] and not (name in ("shared/core.js", "shared/places.js") and text == "garden")]   # (the page starts in the Garden)
            expect(not asked, "  nor does it ask whether that is where the visitor is" + "".join(f"\n         {w}" for w in asked[:12]))

    print("the lists (web/shared/places.js):")
    sides, places = data["sides"], data["places"]
    all_sides, all_places = set.intersection(*map(set, sides.values())), set.intersection(*map(set, places.values()))
    may = {"key", "speeds", "low", "ahead"}   # (entries that a place can do without)
    odd = {k: sorted(set(v) - all_sides) for k, v in sides.items() if k != "flowers" and set(v) - all_sides} | {k: sorted(set(v) - all_places - may - {"clock.still"}) for k, v in places.items() if set(v) - all_places - may - {"clock.still"}}
    expect(set(sides) == {"flowers", "jar"} and set(places) == {"garden", "sim", "jar"} and not odd, f"both sides say {len(all_sides)} things and the three places {len(all_places)}" + (f"; only one does: {odd}" if odd else ""))
    known = {f"SIDES.{side}.{k}" for side, v in sides.items() for k in v} | {f"place().{k}" for k in all_places | may}
    asks = {a: name for name, f in files.items() for a in f["asks"]}
    missing = [f"{a} ({name})" for a, name in asks.items() if a not in known]
    expect(len(asks) > 15 and not missing, f"all {len(asks)} that are asked for are there" + (f"; not: {missing}" if missing else ""))
    direct = sorted({f"{name}: {a}" for name, f in files.items() for a in f["asks"] if a.startswith("SIDES.jar.") or (a.startswith("SIDES.flowers.") and side_of(name) == "garden")})
    expect(not direct, "the Jar's own list is only asked as one of the sides" + (f"; not in {direct}" if direct else ""))
    print("ALL PASS" if ok else "SOME FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
