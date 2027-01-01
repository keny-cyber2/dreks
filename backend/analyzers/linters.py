import subprocess, tempfile, json, os, shutil

def _which(cmd):
    return shutil.which(cmd) is not None

def run_pylint(code: str):
    if not _which("pylint"):
        return []
    tmp = None
    try:
        with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8") as f:
            f.write(code)
            tmp = f.name
        proc = subprocess.run(
            ["pylint", "--output-format=json", "--reports=no", "--score=no",
             "--disable=invalid-name,missing-module-docstring,missing-function-docstring,too-few-public-methods",
             tmp],
            capture_output=True, text=True, timeout=8
        )
        out = proc.stdout.strip()
        if not out:
            return []
        items = json.loads(out)
        bugs = []
        sev_map = {"error":"error","fatal":"error","warning":"warning","convention":"info","refactor":"info"}
        for it in items:
            bugs.append({
                "severity": sev_map.get(it.get("type","info"), "info"),
                "line": it.get("line", 0),
                "message": f"[pylint {it.get('message-id','')}] {it.get('message','')}",
                "fix": "Corrige selon la règle pylint."
            })
        return bugs
    except subprocess.TimeoutExpired:
        return []
    except Exception:
        return []
    finally:
        if tmp and os.path.exists(tmp):
            try: os.unlink(tmp)
            except: pass


def run_eslint(code: str):
    if not _which("eslint"):
        return []
    tmp = None
    try:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(code)
            tmp = f.name
        proc = subprocess.run(
            ["eslint", "--no-eslintrc", "--env", "es2022",
             "--parser-options", '{"ecmaVersion":2022}',
             "--rule", '{"no-undef":"warn","no-unused-vars":"warn","eqeqeq":"warn","no-constant-condition":"warn"}',
             "--format", "json", tmp],
            capture_output=True, text=True, timeout=8
        )
        out = proc.stdout.strip()
        if not out:
            return []
        data = json.loads(out)
        bugs = []
        for file_res in data:
            for m in file_res.get("messages", []):
                sev_num = m.get("severity", 1)
                bugs.append({
                    "severity": "error" if sev_num == 2 else "warning",
                    "line": m.get("line", 0),
                    "message": f"[eslint {m.get('ruleId','')}] {m.get('message','')}",
                    "fix": "Corrige selon la règle eslint."
                })
        return bugs
    except subprocess.TimeoutExpired:
        return []
    except Exception:
        return []
    finally:
        if tmp and os.path.exists(tmp):
            try: os.unlink(tmp)
            except: pass
