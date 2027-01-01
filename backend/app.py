import os
import subprocess
import tempfile
from flask import Flask, jsonify, request, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "frontend"))

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")

@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.route("/api/run-js", methods=["POST"])
def run_js():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    if not code.strip():
        return jsonify({"success": False, "phase": "input", "log": "Code vide"}), 400

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(code)
            tmp_path = f.name

        check = subprocess.run(["node", "--check", tmp_path], capture_output=True, text=True, timeout=5)
        if check.returncode != 0:
            return jsonify({
                "success": False, "phase": "syntax", "stdout": "",
                "stderr": check.stderr.strip(),
                "log": (check.stderr or check.stdout).strip(),
                "exitCode": check.returncode
            })

        run = subprocess.run(["node", tmp_path], capture_output=True, text=True, timeout=10)
        return jsonify({
            "success": run.returncode == 0, "phase": "run",
            "stdout": run.stdout, "stderr": run.stderr,
            "exitCode": run.returncode,
            "log": (run.stdout + ("\n" if run.stdout and run.stderr else "") + run.stderr).strip()
        })
    except subprocess.TimeoutExpired:
        return jsonify({"success": False, "phase": "timeout", "stdout": "", "stderr": "", "exitCode": -1, "log": "⏱️ Timeout (10s). Boucle infinie ?"})
    except FileNotFoundError:
        return jsonify({"success": False, "phase": "env", "stdout": "", "stderr": "", "exitCode": -1, "log": "❌ Node.js introuvable. Exécute: pkg install nodejs -y"})
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try: os.unlink(tmp_path)
            except OSError: pass

if __name__ == "__main__":
    print("▶ Dreks backend → http://127.0.0.1:5050")
    app.run(host="127.0.0.1", port=5050, threaded=True)
