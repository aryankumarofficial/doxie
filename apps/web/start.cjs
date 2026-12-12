// Next can catch instrumentation errors after opening its listener.
// Validate before loading the generated standalone server.
require("../../packages/session").sessionConfig();
require("./server.js");
