import re

def detect_language(code: str) -> str:
    c = code.lower()
    py_score = sum(1 for k in ["def ", "import ", "from ", "elif ", "print(", "self."] if k in c)
    js_score = sum(1 for k in ["function ", "const ", "let ", "var ", "=>", "console.log", "===", "document.", "window."] if k in c)
    if py_score > js_score:
        return "python"
    if js_score > py_score:
        return "javascript"
    return "unknown"

def tokenize(code: str):
    pattern = (
        r'"""(?:.|\n)*?"""'
        r"|'''(?:.|\n)*?'''"
        r'|"(?:\\.|[^"\\])*"'
        r"|'(?:\\.|[^'\\])*'"
        r'|`(?:\\.|[^`\\])*`'
        r'|\b\d+(?:\.\d+)?\b'
        r'|\b[A-Za-z_][A-Za-z0-9_]*\b'
        r'|==|!=|<=|>=|=>|&&|\|\||\*\*|//|<<|>>'
        r'|[^\s]'
    )
    return re.findall(pattern, code)
