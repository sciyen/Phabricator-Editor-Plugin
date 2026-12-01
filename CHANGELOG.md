# Changelog

> When cutting a new release, add a `## v<version>` section here (matching `PLUGIN_VERSION` in `plugin.js` exactly). The release workflow automatically pulls the matching section into the GitHub Release notes.

## v2.4.0
- **Minimap redesign**: only the main headings are shown at first (long buttons); hovering one immediately unfolds every heading up to the next main heading as shorter buttons, in document order. In page mode each comment is a main button that unfolds into the headings inside it. Tooltips show plain heading text with remarkup syntax stripped. Replaces the hierarchy panel.
- Fix: headings appeared twice in the Edit-mode minimap, and scroll sync fell back to a whole-document ratio, when the preview renders `= x =` one heading level deeper than the source.
- Fix: editor/preview scroll sync is now anchored on matching headings, so images, tables and code blocks no longer push the panes out of alignment.
- Fix: Edit-mode minimap jumps land on the right heading, including formatted (`**bold**`, `[[link|text]]`) or repeated titles; `=` lines inside code blocks are ignored.
- Fix: dragging the divider, switching view mode or resizing the window keeps the editor position and realigns the preview.
- Fix: the syntax-highlight backdrop stays aligned with the text after the editor is resized.
- **Edit / Both / View modes** (like HackMD): the Half/Full toggle is replaced by a three-way switch for editor only, editor + preview side by side, or preview only. Shortcuts `Ctrl-Alt-E` / `Ctrl-Alt-B` / `Ctrl-Alt-V`. Switching keeps the reading position, the divider position is kept for Both, and the last mode is remembered. In Edit and View the hidden pane keeps following, so the minimap still navigates.
- **Guided tour (English / 中文)**: a "？ Guide / ？ 教學" button in the toolbar starts a step-by-step walkthrough that spotlights each control with a short explanation — toolbar, view modes, Find & Replace, Locate, AutoMerge, the editor's shortcuts, undo/redo, selection helpers, divider, preview and minimap. Switch language on the card (defaults to the browser language, choice remembered); navigate with ← / → / Enter / Esc. Editor steps enter Edit Mode by themselves and the tour leaves it again afterwards; pages without an editor skip them.
- **Consistent look**: every piece of plugin UI (toolbar, buttons, switch, find bar, table editor, floating buttons, minimap tooltip, merge-conflict screen, loader) now shares one set of colours, button styles, corner radii and fonts, and follows Phabricator's light or dark theme. Toggles that are on (Syntax Highlight, Locate, view mode, table header) look different from actions; Edit Mode is the one primary button. Fixes: editor text was nearly invisible in a dark theme, the table editor's buttons were invisible in a light theme, the merge-conflict screen was always dark, and syntax-highlight heading bars were hard to read in dark mode.
- **Undo / Redo for every edit**: `Ctrl-Z` undoes and `Ctrl-Y` / `Ctrl-Shift-Z` (`Cmd` on macOS, or the right-click menu) redo any change to the editor text: typing, hotkeys (`Ctrl-B`/`Ctrl-I`), auto-pairing, Tab/Shift-Tab indent, list continuation on Enter, the `!!` button, Find & Replace, the table editor, table paste, Phabricator's own toolbar buttons and AutoMerge. Previously these script edits wiped or bypassed the browser's undo history, and typing in Edit Mode was undone one character at a time; continuous typing is now one undo step.

## v2.3.1
- **Auto-Join**: Save on a Task/Event edit form now automatically adds you to Subscribers/Invitees if you're not already on it. No-op if you're already on it, and never blocks Save if detection fails.
- **Locate**: selecting text in the preview highlights and scrolls to the matching source in the editor (toggle with "⇄ Locate"), with LaTeX-aware matching.
- **Auto Update toggle**: optionally disable live preview re-rendering and refresh manually with the floating "↻ Update" button instead.
- **Minimap hierarchy hover**: hovering a top-level minimap item reveals its sub-headings for direct navigation; edit-mode headings are now read from the editor's `=` syntax in document order.
- Fix: the minimap now stays in sync after "Show Older Changes" loads more comments, or after a Calendar event's AJAX preview refresh replaces the preview pane.
- Clicking the toolbar logo navigates to the Phabricator homepage.
- Smoother syntax-highlight backdrop scrolling via a compositor-thread animation.
