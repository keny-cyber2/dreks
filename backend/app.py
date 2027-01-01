import os, sys, subprocess, tempfile, traceback
from flask import Flask, jsonify, request, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "frontend"))
sys.path.insert(0, BASE_DIR)

from analyzers.tokenizer import detect_language
from analyzers.py_analyzer import analyze_python
from analyzers.js_analyzer import analyze_js
from analyzers.bug_detector import detect_python_bugs, detect_js_bugs
from analyzers.linters import run_pylint, run_eslint

app = Flask(__name__, static_folder=None)


@app.route("/api/analyze", methods=["POST", "OPTIONS"])
def api_analyze():
    if request.method == "OPTIONS":
        return "", 204
    try:
        data = request.get_json(silent=True) or {}
        code = data.get("code", "")
        lang = data.get("lang") or detect_language(code)

        if not code.strip():
            return jsonify({"error": "code vide"}), 400

        if lang == "python":
            analysis = analyze_python(code)
            bugs = detect_python_bugs(code)
            try: bugs += run_pylint(code)
            except Exception: pass
        elif lang == "javascript":
            analysis = analyze_js(code)
            bugs = detect_js_bugs(code)
            try: bugs += run_eslint(code)
            except Exception: pass
        else:
            return jsonify({"error": f"langage non supporté : {lang}"}), 400

        if "error" in analysis:
            return jsonify({
                "language": lang, "error": analysis["error"], "bugs": bugs,
                "summary": f"Le code contient une erreur : {analysis['error']}",
                "blocks": []
            })

        return jsonify({
            "language": lang,
            "summary": analysis["summary"],
            "blocks": analysis["blocks"],
            "bugs": bugs,
            "functions": analysis.get("functions", []),
            "classes": analysis.get("classes", []),
            "calls": analysis.get("calls", [])
        })
    except Exception as e:
        return jsonify({
            "error": str(e),
            "summary": "Erreur interne lors de l'analyse.",
            "blocks": [],
            "bugs": [],
            "trace": traceback.format_exc()[:500]
        }), 200  # 200 pour que le frontend affiche le détail


@app.route("/api/run-js", methods=["POST", "OPTIONS"])
def api_run_js():
    if request.method == "OPTIONS":
        return "", 204
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    if not code.strip():
        return jsonify({"success": False, "phase": "input", "log": "Code vide"}), 400
    tmp = None
    try:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(code)
            tmp = f.name
        chk = subprocess.run(["node", "--check", tmp], capture_output=True, text=True, timeout=5)
        if chk.returncode != 0:
            return jsonify({"success": False, "phase": "syntax", "stdout": "", "stderr": chk.stderr.strip(),
                            "log": (chk.stderr or chk.stdout).strip(), "exitCode": chk.returncode})
        run = subprocess.run(["node", tmp], capture_output=True, text=True, timeout=10)
        return jsonify({"success": run.returncode == 0, "phase": "run",
                        "stdout": run.stdout, "stderr": run.stderr,
                        "exitCode": run.returncode,
                        "log": (run.stdout + ("\n" if run.stdout and run.stderr else "") + run.stderr).strip()})
    except subprocess.TimeoutExpired:
        return jsonify({"success": False, "phase": "timeout", "stdout": "", "stderr": "", "exitCode": -1, "log": "Timeout."})
    except FileNotFoundError:
        return jsonify({"success": False, "phase": "env", "stdout": "", "stderr": "", "exitCode": -1, "log": "Node absent."})
    finally:
        if tmp and os.path.exists(tmp):
            try: os.unlink(tmp)
            except: pass


@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:path>")
def static_files(path):
    return send_from_directory(FRONTEND_DIR, path)


if __name__ == "__main__":
    print("▶ Dreks backend → http://127.0.0.1:5050", flush=True)
    app.run(host="127.0.0.1", port=5050, threaded=True)
