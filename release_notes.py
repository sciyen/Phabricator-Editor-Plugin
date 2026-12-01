"""Build a GitHub Release body: this version's CHANGELOG.md entry plus a
fixed installation-instructions block. Used by .github/workflows/release.yml.
"""
import sys
from pathlib import Path

CHANGELOG_FILE = Path('CHANGELOG.md')

INSTALL_INSTRUCTIONS = """## Installation

Pick one — they all install the same "✏Phab Editor {version}" bookmark:

- **Any OS (drag and drop):** download `install.html`, open it, and drag the blue button onto your bookmarks bar.
- **Windows:** download `install-phab-editor.bat`, double-click it and choose Chrome / Edge / Firefox / All. \
The browser is closed and reopened automatically.
- **macOS / Linux:** paste this into Terminal and choose the browser:

  ```bash
  curl -fsSL https://github.com/Chungchiyu/Phabricator-Editor-Plugin/releases/latest/download/install-phab-editor.sh | bash
  ```

Then open Phabricator and click the bookmark. Always-latest links:
https://github.com/Chungchiyu/Phabricator-Editor-Plugin/releases/latest/download/install.html ·
https://github.com/Chungchiyu/Phabricator-Editor-Plugin/releases/latest/download/install-phab-editor.bat
"""


def extract_changelog(version):
    text = CHANGELOG_FILE.read_text(encoding='utf-8')
    heading = f'## {version}'
    start = text.find(heading)
    if start == -1:
        return None
    start = text.find('\n', start) + 1
    end = text.find('\n## ', start)
    if end == -1:
        end = len(text)
    return text[start:end].strip()


def main():
    if len(sys.argv) != 2:
        print('Usage: python release_notes.py <version>', file=sys.stderr)
        sys.exit(1)

    version = sys.argv[1]
    changelog = extract_changelog(version)
    if changelog is None:
        changelog = (
            f'_(No changelog entry found for {version} in CHANGELOG.md '
            f'-- please add one.)_'
        )

    install = INSTALL_INSTRUCTIONS.format(version=version)
    notes = f'## What\'s Changed\n\n{changelog}\n\n{install}'
    # Write raw UTF-8 bytes so this isn't at the mercy of the console's
    # locale codepage (e.g. cp950 on Windows can't encode "⇄").
    sys.stdout.buffer.write(notes.encode('utf-8'))


if __name__ == '__main__':
    main()
