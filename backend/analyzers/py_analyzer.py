import ast

def _name(node):
    if isinstance(node, ast.Name): return node.id
    if isinstance(node, ast.Constant): return repr(node.value)
    if isinstance(node, ast.Attribute): return f"{_name(node.value)}.{node.attr}"
    if isinstance(node, ast.Call):
        f = _name(node.func)
        args = ", ".join(_name(a) for a in node.args[:3])
        return f"{f}({args}{'…' if len(node.args)>3 else ''})"
    if isinstance(node, ast.BinOp): return f"({_name(node.left)} … {_name(node.right)})"
    if isinstance(node, ast.List):
        return "[" + ", ".join(_name(e) for e in node.elts[:3]) + ("…" if len(node.elts)>3 else "") + "]"
    if isinstance(node, ast.Dict): return "{dict}"
    if isinstance(node, ast.Subscript): return f"{_name(node.value)}[...]"
    if isinstance(node, ast.Compare): return f"comparaison({_name(node.left)})"
    if isinstance(node, ast.BoolOp):
        op = " et " if isinstance(node.op, ast.And) else " ou "
        return "(" + op.join(_name(v) for v in node.values[:2]) + ")"
    return node.__class__.__name__

def _args_summary(args):
    total = len(args.args) + len(args.kwonlyargs)
    if args.vararg: total += 1
    if args.kwarg: total += 1
    if total == 0: return "aucun argument"
    if total == 1: return "1 argument"
    return f"{total} arguments"

def analyze_python(code: str):
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return {"error": f"SyntaxError ligne {e.lineno} : {e.msg}", "phase": "parse"}

    blocks = []
    imports = []
    functions = []
    classes = []
    calls = []

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for a in node.names:
                imports.append(a.name)
        elif isinstance(node, ast.ImportFrom):
            imports.append(f"from {node.module} import " + ", ".join(a.name for a in node.names))

    for node in tree.body:
        line = node.lineno
        if isinstance(node, ast.FunctionDef):
            functions.append({
                "name": node.name, "line": line,
                "args": _args_summary(node.args),
                "has_return": any(isinstance(n, ast.Return) and n.value is not None for n in ast.walk(node)),
                "docstring": ast.get_docstring(node),
                "decorators": [ast.dump(d)[:40] for d in node.decorator_list],
            })
            blocks.append({"line": line, "type": "fonction",
                "text": f"Ligne {line} : définit la fonction « {node.name} » qui prend {_args_summary(node.args)}."})
        elif isinstance(node, ast.ClassDef):
            methods = [n.name for n in node.body if isinstance(n, ast.FunctionDef)]
            classes.append({"name": node.name, "line": line, "methods": methods})
            blocks.append({"line": line, "type": "classe",
                "text": f"Ligne {line} : définit la classe « {node.name} » avec {len(methods)} méthode(s)."})
        elif isinstance(node, ast.For):
            blocks.append({"line": line, "type": "boucle",
                "text": f"Ligne {line} : boucle sur « {_name(node.iter)} » et exécute {len(node.body)} instruction(s) par élément."})
        elif isinstance(node, ast.While):
            blocks.append({"line": line, "type": "boucle",
                "text": f"Ligne {line} : boucle « tant que {_name(node.test)} »."})
        elif isinstance(node, ast.If):
            suffix = f" avec {len(node.orelse)} branche(s) alternative(s)" if node.orelse else ""
            blocks.append({"line": line, "type": "condition",
                "text": f"Ligne {line} : vérifie si « {_name(node.test)} » et exécute le bloc correspondant{suffix}."})
        elif isinstance(node, ast.Try):
            blocks.append({"line": line, "type": "gestion-erreur",
                "text": f"Ligne {line} : essaie un bloc de code et capture les exceptions ({len(node.handlers)} handler(s))."})
        elif isinstance(node, ast.Assign):
            targets = ", ".join(_name(t) for t in node.targets)
            blocks.append({"line": line, "type": "assignation",
                "text": f"Ligne {line} : assigne une valeur à « {targets} »."})
        elif isinstance(node, ast.Return):
            blocks.append({"line": line, "type": "retour",
                "text": f"Ligne {line} : renvoie « {_name(node.value) if node.value else 'None'} »."})
        elif isinstance(node, ast.Expr) and isinstance(node.value, ast.Call):
            blocks.append({"line": line, "type": "appel",
                "text": f"Ligne {line} : appelle « {_name(node.value.func)} »."})

    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            f = _name(node.func)
            if f.split(".")[-1] in ("print", "input", "open", "len", "range", "append", "pop", "map", "filter", "sum"):
                calls.append(f)

    summary_parts = []
    if imports: summary_parts.append(f"importe {len(imports)} module(s) : {', '.join(imports[:5])}")
    if functions: summary_parts.append(f"définit {len(functions)} fonction(s) : {', '.join(f['name'] for f in functions[:5])}")
    if classes: summary_parts.append(f"crée {len(classes)} classe(s) : {', '.join(c['name'] for c in classes[:3])}")
    if not summary_parts: summary_parts.append("n'importe rien et ne définit aucune fonction ou classe")
    summary = "Le code " + ". ".join(summary_parts) + "."
    if calls:
        summary += f" Il utilise notamment : {', '.join(sorted(set(calls))[:6])}."

    blocks.sort(key=lambda b: b["line"])
    return {"summary": summary, "blocks": blocks, "imports": imports,
            "functions": functions, "classes": classes, "calls": sorted(set(calls))}
