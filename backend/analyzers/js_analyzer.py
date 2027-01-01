import subprocess
import json
import os

ACORN_SCRIPT = r"""
const acorn = require('acorn');
const fs = require('fs');
const code = fs.readFileSync(process.argv[2], 'utf8');
let ast;
try {
    ast = acorn.parse(code, { ecmaVersion: 2022, locations: true, sourceType: 'script' });
} catch (e) {
    console.log(JSON.stringify({ error: e.message, line: e.loc ? e.loc.line : null }));
    process.exit(0);
}
const out = { functions: [], classes: [], blocks: [], calls: [], imports: [] };
function n(node) {
    if (!node) return null;
    if (node.type === 'Identifier') return node.name;
    if (node.type === 'Literal') return JSON.stringify(node.value);
    if (node.type === 'CallExpression') return (node.callee.type === 'Identifier' ? node.callee.name : '?') + '(...)';
    if (node.type === 'MemberExpression') return (node.object.name || '?') + '.' + (node.property.name || '?');
    return node.type;
}
function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.type === 'FunctionDeclaration') {
        out.functions.push({ name: node.id ? node.id.name : 'anonyme',
            line: node.loc ? node.loc.start.line : null,
            args: node.params.length, isAsync: node.async });
        out.blocks.push({ line: node.loc?.start.line, type: 'fonction',
            text: `Ligne ${node.loc?.start.line} : définit la fonction « ${node.id ? node.id.name : 'anonyme'} » avec ${node.params.length} paramètre(s).` });
    }
    if (node.type === 'ArrowFunctionExpression') {
        out.blocks.push({ line: node.loc?.start.line, type: 'fonction-fléchée',
            text: `Ligne ${node.loc?.start.line} : fonction fléchée avec ${node.params.length} paramètre(s).` });
    }
    if (node.type === 'ClassDeclaration') {
        out.classes.push({ name: node.id ? node.id.name : 'anonyme', line: node.loc?.start.line });
        out.blocks.push({ line: node.loc?.start.line, type: 'classe',
            text: `Ligne ${node.loc?.start.line} : définit la classe « ${node.id ? node.id.name : '?'} ».` });
    }
    if (node.type === 'ForStatement' || node.type === 'ForOfStatement' || node.type === 'ForInStatement') {
        out.blocks.push({ line: node.loc?.start.line, type: 'boucle',
            text: `Ligne ${node.loc?.start.line} : boucle « for ».` });
    }
    if (node.type === 'WhileStatement') {
        out.blocks.push({ line: node.loc?.start.line, type: 'boucle',
            text: `Ligne ${node.loc?.start.line} : boucle « while ».` });
    }
    if (node.type === 'IfStatement') {
        out.blocks.push({ line: node.loc?.start.line, type: 'condition',
            text: `Ligne ${node.loc?.start.line} : vérifie une condition « if ».` });
    }
    if (node.type === 'TryStatement') {
        out.blocks.push({ line: node.loc?.start.line, type: 'gestion-erreur',
            text: `Ligne ${node.loc?.start.line} : bloc try/catch.` });
    }
    if (node.type === 'VariableDeclaration') {
        const names = node.declarations.map(d => d.id.name).join(', ');
        out.blocks.push({ line: node.loc?.start.line, type: 'assignation',
            text: `Ligne ${node.loc?.start.line} : déclare « ${names} » avec « ${node.kind} ».` });
    }
    if (node.type === 'ReturnStatement') {
        out.blocks.push({ line: node.loc?.start.line, type: 'retour',
            text: `Ligne ${node.loc?.start.line} : renvoie une valeur.` });
    }
    if (node.type === 'CallExpression') {
        const f = n(node.callee);
        out.calls.push(f);
        out.blocks.push({ line: node.loc?.start.line, type: 'appel',
            text: `Ligne ${node.loc?.start.line} : appelle « ${f} ».` });
    }
    if (node.type === 'ImportDeclaration') {
        out.imports.push(node.source.value);
        out.blocks.push({ line: node.loc?.start.line, type: 'import',
            text: `Ligne ${node.loc?.start.line} : importe « ${node.source.value} ».` });
    }
    for (const k in node) {
        if (k === 'loc' || k === 'start' || k === 'end' || k === 'range') continue;
        walk(node[k]);
    }
}
walk(ast);
out.blocks.sort((a, b) => (a.line || 0) - (b.line || 0));
console.log(JSON.stringify(out));
"""

def analyze_js(code: str):
    script_path = os.path.expanduser("~/dreks/backend/analyzers/_acorn_run.js")
    if not os.path.exists(script_path):
        with open(script_path, "w") as f:
            f.write(ACORN_SCRIPT)

    tmp = os.path.expanduser("~/dreks/backend/analyzers/_tmp_code.js")
    with open(tmp, "w") as f:
        f.write(code)

    try:
        proc = subprocess.run(["node", script_path, tmp], capture_output=True, text=True, timeout=10)
        if proc.returncode != 0:
            return {"error": f"Erreur Node : {proc.stderr[:300]}"}

        data = json.loads(proc.stdout.strip())
        if "error" in data:
            return {"error": data["error"], "phase": "parse"}

        fns = data.get("functions", [])
        cls = data.get("classes", [])
        calls = sorted(set(data.get("calls", [])))

        parts = []
        if fns: parts.append(f"définit {len(fns)} fonction(s) : {', '.join(f['name'] for f in fns[:5])}")
        if cls: parts.append(f"crée {len(cls)} classe(s) : {', '.join(c['name'] for c in cls[:3])}")
        if not parts: parts.append("ne définit aucune fonction ni classe")

        summary = "Le code " + ". ".join(parts) + "."
        if calls:
            summary += f" Il appelle : {', '.join(calls[:6])}."

        return {"summary": summary, "blocks": data.get("blocks", []),
                "functions": fns, "classes": cls, "calls": calls,
                "imports": data.get("imports", [])}
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
