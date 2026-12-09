# Phabricator Remarkup Editor Plugin

A bookmarklet injected into Phabricator Remarkup pages, providing full-screen editing with a synced live preview (Edit / Both / View), two-way Locate highlighting, undo / redo for every edit, a table editor, AutoMerge (three-way merge), a side minimap for navigation, and a built-in guided tour in English and Chinese.

## Security
- No additional packages required.
- Only injects CSS and JavaScript into the current page; removed on page refresh.
- No data is collected or sent to any third-party server. The only outgoing request beyond normal page/save traffic is a same-origin call to Phabricator's own `/api/user.whoami` conduit endpoint, used by Auto-Join to identify the current viewer.

## Usage
- **!! Important !!** Currently supports `Task Maniphest`, `Events`, `Comment Editor`, and `New Comment` only.
- **!! Important !!** For `New Comment`, you must type some text in the editor to show the preview panel before using full-screen editing mode.

## Version
- Current version: `v2.6.0`

## v2.6.0 Changes
- **Paste with formatting**: text pasted from a web page, Word, Google Docs, Outlook / Gmail, Excel or another Phabricator page keeps its formatting — headings, bold / italic / underline / strikethrough / highlight, monospace, links, bulleted / numbered / nested lists, tables, quotes, code blocks and horizontal rules are converted to Remarkup. `Ctrl-Shift-V` still pastes plain text, as does code copied from an editor such as VS Code.

## v2.5.0 Changes
- **AutoMerge in the guided tour**: four new steps explain merging — a picture of how changes on different lines are combined, then a made-up conflict screen (labelled *Example* / *示範*, nothing can be saved from it) that walks through Current / Incoming / Both, the ✓ Selected result, the All … buttons, Save and Cancel.
- **Clickable checkboxes** in the preview: `{icon square-o}` (☐) and `{icon check-square-o}` (☑) boxes can be ticked or cleared with a click in Both or View mode. The click flips that box in the source (options such as `color=red` are kept; boxes inside code are left alone), the editor's cursor stays put, and `Ctrl-Z` undoes it.
- **Day / night switch**: a sliding ☀️ / 🌙 switch left of the Guide button switches between light and dark with a short fade. In Edit Mode it themes the panes, syntax highlight, popovers and the rendered preview content (Phabricator's preview box and header, tables, code, quotes, callouts, mentions); outside Edit Mode it also switches the Phabricator page itself (its colours are flipped, photos kept as they are). The choice is remembered; right-click goes back to following the page's own theme. The guided tour has a step for it.
- **AutoMerge** could save the wrong text. Overlapping edits were paired one-to-one, so a wide edit on one side covering two separate edits on the other produced mixed text; choosing "Incoming"/"Current" in the conflict screen could silently drop unchanged lines around the conflict; choosing a deletion left a stray blank line; and a clean merge dropped the document's final newline. The merge is now a proper three-way (diff3-style) merge: overlapping changes form one region and each side of a conflict is that side's full text for the region. Saving when nobody else changed the document no longer asks for confirmation.
- the minimap in **Add comment** and **Edit comment** listed a phantom "Event Timeline" heading (a screen-reader-only heading Phabricator puts in every timeline) and, for Add comment, put every heading at the top because Phabricator keeps the preview panel hidden until there is text. Hidden headings are ignored, the preview panel is kept visible while editing, and the inline preview is taken from the editor's own container. In page mode, the draft in the comment preview is no longer listed as a comment.
- **View** mode showed an empty pane for comment editors — their preview sits inside the editor container, which View mode hides.
- minimap jumps on the page landed under the toolbar; they now stop just below it. The minimap is no longer rebuilt by the plugin's own UI changes.
- The minimap shows one button per main heading (in page mode also one per comment). The main level is the highest heading level with more than one heading: a document with a single title over several sections gets a button per section (the title keeps its own button), and so on down. Hovering a button shows a sliver of a **hierarchy panel** at the screen's right edge, centred on the button and at most half the screen tall; moving the pointer onto it slides it fully into view, listing that section's sub-headings indented by level — click one to jump, the wheel scrolls long lists. Leaving it slides it back to the right edge and then out. The buttons are right-aligned and centred under the up / down arrows.
- headings written **Markdown style** (`# Title`, `## Title` …) or **underlined** (`Title` + `====` / `----`) were not recognised — only `= Title =` was — so comments written that way showed no minimap headings and gave scroll sync no anchors. All the forms Phabricator accepts are now read.
- The view switch (Edit / Both / View) now comes before Syntax Highlight in the toolbar, and the toolbar title is a real link, so middle-click / Ctrl+click open Phabricator in a new tab.

## v2.4.1 Changes
- **One-step install on macOS and Linux**: `curl -fsSL …/install-phab-editor.sh | bash` adds (or updates) the bookmark in Chrome, Edge, Brave, Chromium and Firefox.
- **Drag-and-drop install page for any OS**: `install.html` — drag one button to the bookmarks bar, with a copy-and-paste fallback; English / 中文.
- **Fixed the Windows installer printing garbage.** Installers built by the release workflow (on Linux) had LF-only line endings, which made `cmd.exe` lose its place in the file and try to run the embedded bookmarklet and PowerShell code as commands. The installer is now always written with CRLF line endings, and its batch logic runs first and exits before the embedded data, so `cmd.exe` never reads that data.

## v2.4.0 Changes
**New**
- **Edit / Both / View modes** (like HackMD) replace the Half/Full toggle: editor only, side by side, or preview only, with `Ctrl-Alt-E` / `B` / `V` shortcuts. The reading position is kept when switching and the last mode is remembered.
- **Two-way Locate**: selecting text in the editor highlights the matching text in the preview, as well as the other way round. Matching ignores formatting, so selections crossing bold, links, table pipes or headings — or ending mid-word — are found reliably, including the right copy of repeated text.
- **Undo / Redo for every edit**: `Ctrl-Z` undoes and `Ctrl-Y` / `Ctrl-Shift-Z` redo any change to the text — typing, hotkeys, auto-pairing, Tab/Enter handling, the `!!` button, Find & Replace, the table editor, table paste, Phabricator's toolbar buttons and AutoMerge. Continuous typing is undone as one step instead of one character at a time.
- **Table auto-detect**: selecting any part of a table (even part of one cell, with the mouse or the keyboard) shows the Table Editor button for exactly the rows the selection touches.
- **Minimap redesign**: only the main headings are shown at first; hovering one immediately unfolds the headings under it as shorter buttons in document order. Tooltips show plain heading text (no remarkup syntax). This replaces the hierarchy panel.
- **Guided tour (English / 中文)**: the "？ Guide / ？ 教學" toolbar button walks through every feature step by step, highlighting each control.
- **Consistent look**: one set of colours, buttons, corner radii and fonts across the toolbar, find bar, table editor, floating buttons, minimap tooltip, merge-conflict screen and loader, following Phabricator's light/dark theme.

**Fixes**
- Editor/preview scroll sync is anchored on matching headings, so images, tables and code blocks no longer push the two panes out of alignment; it also works when Phabricator renders `= x =` one heading level deeper than the source (which previously listed every heading twice in the minimap).
- Dragging the divider, switching view mode or resizing the window keeps the editor position and realigns the preview; the syntax-highlight backdrop stays aligned with the text.
- Edit-mode minimap jumps land on the right heading, including formatted or repeated titles.
- Scrolling to a Locate match no longer stops editor → preview scroll sync until the next mouse-wheel event.
- Editor text was nearly invisible on a dark theme, table-editor buttons were invisible on a light theme, and the merge-conflict screen was always dark.
- Table rows with an empty cell (`| a || c |`) are recognised, and empty cells keep their column.

## v2.3.1 Changes
- **Auto-Join**: Save on a Task/Event edit form now automatically adds you to Subscribers/Invitees if you're not already on it.
- **Locate**: selecting text in the preview highlights and scrolls to the matching source in the editor (toggle with "⇄ Locate").
- **Auto Update toggle**: optionally disable live preview re-rendering and refresh manually instead.
- **Minimap hierarchy hover**: hovering a top-level minimap item reveals its sub-headings for direct navigation; edit-mode headings are now read from the editor's `=` syntax in document order.
- Minimap now stays in sync after "Show Older Changes" loads more comments or a Calendar event's AJAX preview refresh replaces the preview pane.
- Clicking the toolbar logo navigates to the Phabricator homepage.
- Smoother syntax-highlight backdrop scrolling via a compositor-thread animation.

## v2.2 Changes
- AutoMerge now preserves Event invitees/attendees fields on submit.
- Event preview refresh is now aligned with task behavior and keeps scroll alignment after render completion.
- Native editing behavior is preserved better in textarea contexts, including table editor interaction.
- Table editor supports `Tab` / `Shift-Tab` cell navigation.
- Added floating `!!` highlight toggle button with table-aware behavior and overlap avoidance with table editor button.
- Fixed style block structure regression affecting minimap/highlight button CSS application.

## Features

### Toolbar
- A fixed top toolbar with Logo, Edit Mode, the Edit / Both / View switch, Syntax Highlight, Find, Locate, the Auto Update switch, the AutoMerge badge, the ☀️ / 🌙 day-night switch, Guide, Cancel and Save.
- **？ Guide / ？ 教學** starts a step-by-step tour of the editor in English or Traditional Chinese.
- Click the logo to go to the Phabricator homepage (middle-click / Ctrl+click opens it in a new tab).
- **Save button** is automatically disabled when no changes have been made; enabled once content is modified.
- Edit Mode starts automatically on `/edit/` pages and when an inline-comment dialog is open; elsewhere click **Edit Mode**.
- Pressing Back from comment edit mode restores the preview page and scroll position.

### Editor
- **View modes** (like HackMD) — `✎ Edit` shows only the editor, `⇔ Both` shows editor and preview side by side, `👁 View` shows only the preview. Switch with the toolbar or `Ctrl-Alt-E` / `Ctrl-Alt-B` / `Ctrl-Alt-V`; the reading position is kept and the last mode is remembered. The hidden pane keeps following along, so the minimap still navigates in Edit and View.
- **Adjustable split pane** — drag the divider between editor and preview to resize (15%–85%)
- **Scroll sync** — editor and preview scroll positions are synchronized
- **Locate** — select text in the editor **or** in the preview and the matching text is highlighted (and scrolled into view) on the other side. Formatting is ignored when matching, so a selection that crosses `**bold**`, links or table pipes, or stops halfway through a word, still finds its counterpart. Toggle with the "⇄ Locate" button; supports LaTeX blocks
- **Auto Update toggle** — switch off live preview re-rendering on every keystroke and refresh manually with the floating "↻ Update" button instead (useful for long documents)
- **Syntax highlight backdrop** — headings, bold, lists, brackets, and other Remarkup syntax are highlighted with color blocks in the editor
- Hotkeys:
    - `Ctrl-Z`: Undo — works for every change, including those made by the plugin's buttons and hotkeys and by Phabricator's toolbar; continuous typing is one step
    - `Ctrl-Y` / `Ctrl-Shift-Z`: Redo (`Cmd` on macOS)
    - `Ctrl-B`: Bold
    - `Ctrl-I`: Italic
    - `Ctrl-S`: Save (triggers AutoMerge) while typing in the editor
    - `Ctrl-Alt-E` / `Ctrl-Alt-B` / `Ctrl-Alt-V`: Edit / Both / View mode
    - `Tab` / `Shift-Tab`: Increase / decrease indentation (2 spaces)
    - `Enter`: continues the current list item / indentation (numbered items count up)
    - Auto-pair for `(`, `[`, `{`, `` ` ``, `"`, `'` (wraps the selection when there is one)
- Find and replace (🔍 Find in the toolbar; `Enter` in the search box finds the next match):
    - Case sensitive / insensitive
    - Match whole word
    - Replace one / all
- Table Editor
    - Select any part of a table (mouse or keyboard) and a **Table Editor** button appears for exactly the rows you touched — part of one row opens that row, a selection over two rows opens those two — labelled with its size; click it to open a GUI editing window
    - Add / delete rows and columns, toggle the header row, `Tab` / `Shift-Tab` to move between cells
    - Save writes the rows back in place; `Ctrl-Z` undoes it
    - ![table editor](assets/table_editor.png)
- **Clickable checkboxes** in the preview: `{icon square-o}` (☐) and `{icon check-square-o}` (☑) boxes can be ticked or cleared with a click in Both or View mode. The click flips that box in the source (options such as `color=red` are kept; boxes inside code are left alone), the editor's cursor stays put, and `Ctrl-Z` undoes it.
- **`!!` highlight button** — select text and a floating `!!` button toggles `!!highlight!!` around it
- HTML table paste — paste an HTML table from clipboard and it is automatically converted to Remarkup table format
- Clone button — create a clone from an existing Task or Event

### AutoMerge (Three-Way Merge)
- On save, the plugin fetches the latest version from the server and performs a **three-way merge** (base vs. your changes vs. remote changes).
- **Whitespace-only differences** are automatically resolved.
- If nobody else changed the text, it is saved straight away; if both of you did but the changes don't overlap, they are merged and you confirm once.
- Overlapping changes (including one wide edit covering several of the other side's) form a single conflict, and each side shows its full text for that span, so choosing a side reproduces it exactly.
- If conflicts exist, a **conflict resolution screen** is shown (following the page's light / dark theme; your version in green, the server's in purple):
    - Accept Current (your changes), Incoming (remote changes), or Both for each conflict
    - Batch resolve with All Current, All Incoming, or All Both
    - Review the selected resolution before saving

### Auto-Join
- On the Task / Event **edit form** page, clicking Save automatically adds you to the Subscribers (Task) / Invitees (Event) field if you aren't already on it.
- No-op if you're already subscribed/invited; never blocks Save if it can't determine this (e.g. older Phabricator/Phorge versions with a different tokenizer implementation).
- Does not apply to comment editing or new comments — only the dedicated Task/Event edit form.

### Minimap / Table of Contents
- A vertical **minimap** is displayed on the right side of the screen.
- One button per **main heading** — the highest heading level that has more than one heading (a lone title over several sections gives one button per section, plus one for the title; if that level also has only one heading, the next level down is used, and so on) — in page mode also one per comment. The buttons are right-aligned and centred under the up / down arrows.
- **Sub-headings**: hovering a button shows a sliver of the hierarchy panel at the screen's right edge. Move the pointer onto it and it slides fully into view, listing that section's sub-headings indented by level — click one to jump to it; long lists scroll with the mouse wheel. The panel is centred vertically on the hovered button and is at most half the screen tall. When the pointer leaves it slides back to the right edge, then out of view.
- Headings are read in every form Phabricator accepts: `= Title =`, Markdown-style `# Title` / `## Title`, and underlined `Title` + `====` / `----`.
- Hover over a minimap item to see a **tooltip** with its plain text (remarkup syntax such as `**bold**`, `` `mono` `` or `[[link|text]]` is stripped), truncated at 20 characters with "…".
- Click a minimap item to **smooth-scroll** to the corresponding position (on the page it stops just below the toolbar).
- The **current scroll position** highlights the corresponding minimap item; when that item is folded away, its main heading is highlighted instead.
- Right-click any minimap item to **toggle a red mark**, useful for flagging important sections.
- Up/Down arrows for quick scroll-to-top / scroll-to-bottom.

### Theme
- Automatically detects the page background luminance and switches every part of the plugin's UI between light / dark colours.
- The sliding **☀️ / 🌙** switch left of the Guide button switches between light and dark by hand, with a short fade — in Edit Mode the panes and the rendered preview (tables, code, quotes, callouts, Phabricator's preview box), outside Edit Mode the Phabricator page itself (colours flipped, photos left as they are). The choice is remembered; right-click it to follow the page's theme again.
- All UI shares one set of colours, buttons, corner radii and fonts; the toolbar is always dark.

### Guided Tour
- Click **？ Guide / ？ 教學** in the toolbar for a step-by-step walkthrough: the page is dimmed and each control is highlighted in turn with a short explanation.
- Switch between **EN** and **中文** on the card at any time (defaults to the browser language and is remembered). Navigate with Next / Back / Skip or `→` / `←` / `Enter` / `Esc`.
- Editor steps enter Edit Mode by themselves and the tour leaves it again afterwards; on pages without an editor those steps are skipped.
- AutoMerge is shown with an example: a picture of how changes to different lines combine, then a made-up conflict screen to walk through choosing Current / Incoming / Both and saving. It is only a demonstration; nothing in it is saved.

### Comment Block ID
- Displays a block ID next to each timeline comment (e.g. `T1234#12345`). Click to copy to clipboard.

## Install

Pick whichever suits you — all three install the same bookmark. The installers are built fresh for every release, so always download them from the [Releases page](https://github.com/Chungchiyu/Phabricator-Editor-Plugin/releases) (the links below always point at the latest one).

| | How | Works on |
|---|---|---|
| **Drag and drop** | open `install.html`, drag one button to the bookmarks bar | any OS, any browser (Safari too) |
| **Windows one-click** | double-click `install-phab-editor.bat` | Chrome, Edge, Firefox |
| **macOS / Linux one-line** | paste one command into Terminal | Chrome, Edge, Brave, Chromium, Firefox |

### Drag and drop (any OS)
1. Download [`install.html`](https://github.com/Chungchiyu/Phabricator-Editor-Plugin/releases/latest/download/install.html) and open it in your browser.
2. Show the bookmarks bar if it is hidden (`Ctrl+Shift+B`, or `⌘+Shift+B` on macOS).
3. Drag the blue **✏Phab Editor** button onto the bookmarks bar.

If your browser won't accept the drag (some refuse very long links), use the page's **Copy bookmarklet** button, then right-click the bookmarks bar → *Add page…* and paste it as the URL. The page is in English and Chinese. When updating, delete the old bookmark first.

### Windows one-click
1. Download [`install-phab-editor.bat`](https://github.com/Chungchiyu/Phabricator-Editor-Plugin/releases/latest/download/install-phab-editor.bat). (Each release also carries a copy with the version in its name, e.g. `install-phab-editor-v2.6.0.bat` — same file.)
2. Double-click it and choose the browser: Chrome / Edge / Firefox / All.
3. Wait until it finishes; the browser is closed and reopened automatically.
4. Open Phabricator and click the installed bookmark `✏PhabEditor v2.6.0`.

Needs Python (for writing the bookmark files); without it the installer says so and skips that browser.

### macOS / Linux one-line
Paste this into Terminal:
```bash
curl -fsSL https://github.com/Chungchiyu/Phabricator-Editor-Plugin/releases/latest/download/install-phab-editor.sh | bash
```
It lists the browsers it finds (Chrome, Edge, Brave, Chromium, Firefox — including snap builds on Linux), asks which one, closes it, adds the bookmark to every profile and reopens it. Running it again with a newer version **updates the existing bookmark** instead of adding a second one.

Options (after `bash -s --` when piping, or directly with a downloaded copy):
```bash
bash install-phab-editor.sh --browser chrome --yes
```
`--browser chrome|edge|brave|chromium|firefox|all` (comma-separated for several), `--yes` (don't ask before closing browsers), `--no-restart`, `--lang en|zh`.

Needs `python3` (preinstalled on most Linux distributions; on macOS run `xcode-select --install` if it is missing). Safari is not supported by the script — use the drag-and-drop page.

## File Structure
| File | Description |
|------|-------------|
| `plugin.js` | Source code (readable) |
| `plugin-inline.js` | Minified bookmarklet (auto-generated, not committed) |
| `install-phab-editor.template.bat` | Tracked template for the installer (placeholder bookmarklet/name) |
| `install-phab-editor.bat` | Windows one-click installer with the real bookmarklet baked in (auto-generated with CRLF line endings, not committed — only published as a release asset) |
| `install-phab-editor.template.sh` | Tracked template for the macOS / Linux installer |
| `install-phab-editor.sh` | macOS / Linux installer (auto-generated with LF line endings, not committed — release asset) |
| `install.template.html` | Tracked template for the drag-and-drop install page |
| `install.html` | Drag-and-drop install page for any OS / browser (auto-generated, not committed — release asset) |
| `convert.py` | Build script: minifies `plugin.js` with [terser](https://terser.org/), wraps it as a bookmarklet (percent-encoding only `%`, `#`, control and non-ASCII characters — what the browser's URL handling would otherwise change), and renders the three installers (`.bat`, `.sh`, `install.html`) from their templates |
| `CHANGELOG.md` | User-facing changelog; one `## v<version>` section per release (used for the release notes) |
| `release_notes.py` | Builds a GitHub Release body from `CHANGELOG.md` + install instructions |
| `assets/` | Static assets (screenshots, etc.) |

## Development
1. Ensure **Python 3** and **Node.js** are installed.
2. Edit `plugin.js`.
3. Run the conversion script to generate the bookmarklet and installer:
    ```bash
    python3 convert.py
    ```
4. Test with any of the generated installers — open `install.html`, double-click `install-phab-editor.bat` (Windows), or run `bash install-phab-editor.sh` (macOS / Linux).

## Cutting a Release
A push of a `v*` tag triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which builds `plugin-inline.js` and `install-phab-editor.bat` and creates a **draft** GitHub Release with both files attached (the installer under both its versioned name and the unversioned `install-phab-editor.bat`, so the `releases/latest/download/install-phab-editor.bat` link always resolves to the newest version). The release body is auto-filled from [`CHANGELOG.md`](CHANGELOG.md) plus installation steps — see [`release_notes.py`](release_notes.py).

1. Bump `PLUGIN_VERSION` in `plugin.js` (on `main`).
2. Add a matching `## v<version>` entry to [`CHANGELOG.md`](CHANGELOG.md) (same version string as `PLUGIN_VERSION`).
3. Tag it and push the tag, e.g.:
    ```bash
    git tag v2.6.0
    git push origin v2.6.0
    ```
4. Wait for the workflow to finish, then open the **draft** release on the [Releases page](https://github.com/Chungchiyu/Phabricator-Editor-Plugin/releases), double-check the auto-filled notes, and publish it.

The workflow fails fast if the tag doesn't match `PLUGIN_VERSION` in `plugin.js`, to catch a forgotten version bump. If `CHANGELOG.md` has no matching entry, the release notes will say so instead of failing silently.
