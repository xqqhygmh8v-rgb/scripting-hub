// Web UI source manifest.
//
// The browser code that used to live in this single file is split by
// responsibility under web/. tools/build.py concatenates these files
// in exactly this order (one shared global scope, same execution
// order as before) and inlines the result into web-ui.ts via shell.html.
// This file itself is documentation only and is not executed.
//
//   web/bridge.js     native bridge: request ids, replies, timeouts
//   web/dom.js        DOM helpers ($, el, button, run)
//   web/state.js      shared state, save queue, URL/source lookup
//   web/source.js     source document parsing, validation, import
//   web/home.js       shelf, cards, search
//   web/detail.js     book detail, chapter list, chapter images
//   web/reader.js     reading flow, pages, progress, directory
//   web/gestures.js   tap / double-tap zoom / pinch gestures
//   web/bootstrap.js  event bindings and startup handshake
