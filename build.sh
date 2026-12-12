#!/bin/sh
# Concatenate the sources into one self-contained page: index.html (the published artifact).
cd "$(dirname "$0")"
{ cat head.html; echo '<script>'; cat core.js; echo '</script>'; echo '<script>'; cat app.js; echo '</script>'; echo '</body></html>'; } > index.html
echo "built $(pwd)/index.html ($(wc -c < index.html) bytes)"
