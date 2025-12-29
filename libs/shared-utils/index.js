'use strict';

/**
 * Runtime entrypoint for the workspace package `@transcell-backend/shared-utils`.
 * Nx builds the JS into `dist/libs/shared-utils`. Apps are built with `bundle: false`,
 * so they still `require("@transcell-backend/shared-utils")` at runtime.
 */
module.exports = require('../../dist/libs/shared-utils/index.js');


