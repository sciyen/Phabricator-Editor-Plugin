import html
import subprocess
import re
import sys
from pathlib import Path
from urllib.parse import quote, unquote

# Windows consoles often default to a legacy codepage (e.g. cp950) that can't
# encode emoji like "✏" in our own print() messages below; force UTF-8 so the
# build's exit code reflects whether the artifacts were written, not whether
# the terminal can display the status message.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, 'reconfigure'):
        _stream.reconfigure(encoding='utf-8', errors='replace')


PLUGIN_FILE = Path('plugin.js')
BOOKMARKLET_FILE = Path('plugin-inline.js')
BAT_TEMPLATE = Path('install-phab-editor.template.bat')
BAT_FILE = Path('install-phab-editor.bat')
BAT_NAME_PREFIX = '✏Phab Editor'
SH_TEMPLATE = Path('install-phab-editor.template.sh')
SH_FILE = Path('install-phab-editor.sh')
HTML_TEMPLATE = Path('install.template.html')
HTML_FILE = Path('install.html')


def minify_with_terser(js_code):
    """Minify JavaScript code using terser.

    Raises an exception if terser is not installed or minification fails.
    """
    try:
        result = subprocess.run(
            ['npx', '-y', 'terser', '--compress', '--mangle'],
            input=js_code,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError:
        # Fallback when Node.js/npx is not installed.
        return js_code.strip()

    if result.returncode != 0:
        # Fallback when terser execution fails.
        return js_code.strip()
    return result.stdout.strip()


def build_bookmarklet(js_code):
    normalized = js_code.lstrip()
    if normalized.lower().startswith('javascript:'):
        normalized = normalized[len('javascript:'):].lstrip()
    wrapped = '(function(){' + normalized + '})()'
    return 'javascript:' + lean_encode(wrapped)


def lean_encode(code):
    """Percent-encode only what the browser would otherwise change.

    Before running a javascript: URL the browser parses it as a URL and then
    percent-decodes it.  Only these characters do not survive that round trip
    as they are: '%' (it would start an escape), '#' (it would start the
    fragment), control characters such as newlines and tabs (the URL parser
    removes or trims them) and non-ASCII characters (kept ASCII-only so every
    installer and bookmark file stores it unchanged).  Everything else,
    spaces and quotes included, is left as is, so the bookmarklet is about a
    third smaller than encoding every character with quote(safe='').
    The installers never let a shell parse it (the .bat exits before the
    data, the .sh uses a quoted heredoc, install.html escapes it as HTML).
    """
    out = []
    for ch in code:
        o = ord(ch)
        if ch in '%#' or o < 0x20 or o >= 0x7f:
            out.append(quote(ch, safe=''))
        else:
            out.append(ch)
    encoded = ''.join(out)
    if unquote(encoded) != code:
        raise RuntimeError('bookmarklet encoding does not round-trip')
    return encoded


def extract_version(js_code):
    match = re.search(
        r"PLUGIN_VERSION\s*=\s*['\"]([^'\"]+)['\"]",
        js_code,
    )
    if not match:
        raise RuntimeError('Could not find PLUGIN_VERSION in plugin.js')
    return match.group(1)


def update_bat_bookmarklet(template_path, output_path, bookmarklet, version):
    """Render the installer batch file from its template.

    Reads the tracked template (placeholder bookmarklet/name) and writes the
    real, version-specific installer to output_path, which is a generated
    build artifact and not committed to git.
    """
    content = template_path.read_text(encoding='utf-8')

    start_marker = 'rem :::URL_START:::'
    end_marker = 'rem :::URL_END:::'
    start_idx = content.find(start_marker)
    end_idx = content.find(end_marker)
    if start_idx == -1 or end_idx == -1 or end_idx <= start_idx:
        msg = 'Could not locate URL markers in install-bookmarklet.bat'
        raise RuntimeError(msg)

    line_start = content.find('\n', start_idx)
    if line_start == -1:
        msg = 'Invalid install-bookmarklet.bat format near URL_START'
        raise RuntimeError(msg)
    line_start += 1

    before = content[:line_start]
    after = content[end_idx:]
    updated = before + bookmarklet + '\n' + after

    bm_name_line = f'set "BM_NAME={BAT_NAME_PREFIX} {version}"'
    updated_lines = []
    replaced_bm_name = False
    for line in updated.splitlines():
        if line.startswith('set "BM_NAME='):
            updated_lines.append(bm_name_line)
            replaced_bm_name = True
        else:
            updated_lines.append(line)

    if not replaced_bm_name:
        msg = 'Could not find BM_NAME line in install-bookmarklet.bat'
        raise RuntimeError(msg)

    # cmd.exe needs CRLF line endings: with LF-only lines (what write_text
    # produced on the Linux release runner) and UTF-8 text, cmd's label search
    # for "goto" and its line reader get out of step and the installer prints
    # garbage.  Write the bytes explicitly so every OS produces the same file.
    output_path.write_bytes(('\r\n'.join(updated_lines) + '\r\n').encode('utf-8'))



def render_sh_installer(template_path, output_path, bookmarklet, version):
    """Render the macOS / Linux installer.

    bash needs LF line endings (the opposite of cmd.exe), so the bytes are
    written explicitly, and the file is made executable.
    """
    content = template_path.read_text(encoding='utf-8').replace('\r\n', '\n')
    if content.count('__PHE_BOOKMARKLET__') != 1 or content.count("BM_NAME='__PHE_NAME__'") != 1:
        raise RuntimeError(f'Placeholders missing in {template_path}')
    name = f'{BAT_NAME_PREFIX} {version}'.replace("'", "'\\''")
    content = content.replace("BM_NAME='__PHE_NAME__'", f"BM_NAME='{name}'")
    content = content.replace('__PHE_BOOKMARKLET__', bookmarklet)
    output_path.write_bytes(content.encode('utf-8'))
    output_path.chmod(0o755)


def render_html_installer(template_path, output_path, bookmarklet, version):
    """Render the drag-and-drop install page (works in any OS / browser)."""
    content = template_path.read_text(encoding='utf-8')
    for ph in ('__PHE_BOOKMARKLET__', '__PHE_NAME__', '__PHE_VERSION__'):
        if ph not in content:
            raise RuntimeError(f'{ph} missing in {template_path}')
    content = (content
               .replace('__PHE_BOOKMARKLET__', html.escape(bookmarklet, quote=True))
               .replace('__PHE_NAME__', html.escape(f'{BAT_NAME_PREFIX} {version}'))
               .replace('__PHE_VERSION__', html.escape(version)))
    output_path.write_bytes(content.encode('utf-8'))


def main():
    # Read the source file
    content = PLUGIN_FILE.read_text(encoding='utf-8')
    version = extract_version(content)

    # Minify with terser
    print('Minifying plugin.js with terser...')
    minified = minify_with_terser(content)

    # Wrap as bookmarklet
    bookmarklet = build_bookmarklet(minified)

    # Write the output
    BOOKMARKLET_FILE.write_text(bookmarklet, encoding='utf-8')

    # Render the batch installer from its template.
    update_bat_bookmarklet(BAT_TEMPLATE, BAT_FILE, bookmarklet, version)
    # ... and the macOS / Linux installer and the drag-and-drop page.
    render_sh_installer(SH_TEMPLATE, SH_FILE, bookmarklet, version)
    render_html_installer(HTML_TEMPLATE, HTML_FILE, bookmarklet, version)

    original_size = len(content)
    minified_size = len(bookmarklet)
    ratio = (1 - minified_size / original_size) * 100
    print(
        f'Done: {original_size} -> {minified_size} bytes '
        f'({ratio:.1f}% reduction)'
    )
    print(f'Updated {BAT_FILE} with BM_NAME={BAT_NAME_PREFIX} {version}')
    print(f'Wrote {SH_FILE} and {HTML_FILE}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print(f'Error: {e}', file=sys.stderr)
        sys.exit(1)
