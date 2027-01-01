from flask import Flask, request, jsonify, send_from_directory
import subprocess, os, tempfile, json, time

app = Flask(__name__, static_folder="public", static_url_path="")
ROOT = os.path.expanduser("~/dreks")

@app.route("/")
def index():
    return send_from_directory(os.path.join(ROOT, "public"), "c.html")

@app.route("/run_js", methods=["POST"])
def run_js():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    if not code.strip():
        return jsonify({"error": "Code vide"}), 400
    # Écrit dans un fichier temporaire puis exécute avec node
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
        f.write(code)
        tmp = f.name
    try:
        # On exécute avec node en mode capture max
        proc = subprocess.run(
            ["node", "--check", tmp],
            capture_output=True, text=True, timeout=5
        )
        if proc.returncode != 0:
            return jsonify({
                "success": False,
                "phase": "syntax",
                "log": proc.stderr or proc.stdout,
                "stdout": "",
                "stderr": proc.stderr
            })
        proc2 = subprocess.run(
            ["node", tmp],
            capture_output=True, text=True, timeout=10
        )
        return jsonify({
            "success": proc2.returncode == 0,
            "phase": "run",
            "stdout": proc2.stdout,
            "stderr": proc2.stderr,
            "exitCode": proc2.returncode,
            "log": (proc2.stdout + "\n" + proc2.stderr).strip()
        })
    except subprocess.TimeoutExpired:
        return jsonify({
            "success": False,
            "phase": "timeout",
            "log": "⏱️ Temps dépassé (10s max). Boucle infinie ?",
            "stdout": "",
            "stderr": ""
        })
    except FileNotFoundError:
        return jsonify({
            "success": False,
            "phase": "env",
            "log": "❌ Node.js n'est pas installé. Lance: pkg install nodejs -y",
            "stdout": "",
            "stderr": ""
        })
    finally:
        try: os.unlink(tmp)
        except: pass

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5050, threaded=True)
