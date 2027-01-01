import ast
import re

def detect_python_bugs(code: str):
    bugs = []
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        bugs.append({"severity": "error", "line": e.lineno,
            "message": f"Erreur de syntaxe : {e.msg}",
            "fix": "Vérifie l'indentation ou la syntaxe autour de cette ligne."})
        return bugs

    # Variables non définies dans chaque fonction
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef):
            local_defined = set(a.arg for a in node.args.args)
            local_defined.update(a.arg for a in node.args.kwonlyargs)
            for sub in ast.walk(node):
                if isinstance(sub, ast.Name) and isinstance(sub.ctx, ast.Store):
                    local_defined.add(sub.id)
            for sub in ast.walk(node):
                if isinstance(sub, ast.Name) and isinstance(sub.ctx, ast.Load):
                    if sub.id not in local_defined and sub.id not in dir(__builtins__) and sub.id not in {
                        "len","range","print","int","str","float","list","dict","set","tuple",
                        "type","isinstance","enumerate","zip","map","filter","sum","min","max",
                        "abs","round","open","super","self"
                    }:
                        bugs.append({"severity": "warning", "line": sub.lineno,
                            "message": f"Variable « {sub.id} » utilisée mais jamais définie dans cette fonction.",
                            "fix": f"Définis « {sub.id} » avant son utilisation, ou vérifie l'orthographe."})

    for node in ast.walk(tree):
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Div):
            if isinstance(node.right, ast.Constant) and node.right.value == 0:
                bugs.append({"severity": "error", "line": node.lineno,
                    "message": "Division par zéro.",
                    "fix": "Ajoute une condition qui vérifie le diviseur avant la division."})

    for node in ast.walk(tree):
        if isinstance(node, ast.While):
            if isinstance(node.test, ast.Constant) and node.test.value is True:
                has_break = any(isinstance(n, ast.Break) for n in ast.walk(node))
                if not has_break:
                    bugs.append({"severity": "warning", "line": node.lineno,
                        "message": "Boucle « while True » sans « break » : elle ne s'arrête jamais.",
                        "fix": "Ajoute une condition de sortie avec « break » ou une condition dans le while."})

    def check_return(node, in_func):
        for child in ast.iter_child_nodes(node):
            next_in = in_func or isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef))
            if isinstance(child, ast.Return) and not next_in:
                bugs.append({"severity": "error", "line": child.lineno,
                    "message": "« return » utilisé en dehors d'une fonction.",
                    "fix": "Place ce return à l'intérieur d'une fonction."})
            check_return(child, next_in)
    check_return(tree, False)

    for node in ast.walk(tree):
        if isinstance(node, ast.Compare) and any(isinstance(op, ast.Eq) for op in node.ops):
            if any(isinstance(c, ast.Constant) and c.value in (None, True, False) for c in node.comparators):
                bugs.append({"severity": "info", "line": node.lineno,
                    "message": "Comparaison avec == sur None/True/False.",
                    "fix": "Utilise « is None » / « is True » plutôt que ==."})

    local_vars = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef):
            for sub in ast.walk(node):
                if isinstance(sub, ast.Name) and isinstance(sub.ctx, ast.Store):
                    local_vars.add((sub.id, sub.lineno))
    for var_name, var_line in local_vars:
        loads = sum(1 for n in ast.walk(tree)
                    if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load) and n.id == var_name)
        if loads == 0:
            bugs.append({"severity": "info", "line": var_line,
                "message": f"Variable « {var_name} » définie mais jamais utilisée.",
                "fix": "Supprime la variable ou utilise-la ailleurs."})

    return bugs


def detect_js_bugs(code: str):
    bugs = []
    lines = code.split("\n")
    for i, line in enumerate(lines, 1):
        if re.search(r"[^=!]==[^=]", line) and "===" not in line:
            bugs.append({"severity": "warning", "line": i,
                "message": "Utilisation de « == » (comparaison faible).",
                "fix": "Utilise « === » pour éviter les conversions implicites de type."})
    for i, line in enumerate(lines, 1):
        if re.match(r"\s*var\s+\w+", line):
            bugs.append({"severity": "info", "line": i,
                "message": "« var » est utilisé (portée fonctionnelle).",
                "fix": "Préfère « const » ou « let » (portée bloc)."})
    if ("while (true)" in code or "while(true)" in code) and "break" not in code:
        bugs.append({"severity": "warning", "line": 1,
            "message": "Boucle « while (true) » sans « break ».",
            "fix": "Ajoute une condition de sortie."})
    for i, line in enumerate(lines, 1):
        if "console.log" in line:
            bugs.append({"severity": "info", "line": i,
                "message": "« console.log » laissé dans le code.",
                "fix": "Retire les logs avant de passer en production."})
    if "JSON.parse" in code and "try" not in code:
        bugs.append({"severity": "warning", "line": 1,
            "message": "« JSON.parse » utilisé sans try/catch.",
            "fix": "Encadre avec try/catch pour gérer les erreurs de parsing."})
    return bugs
