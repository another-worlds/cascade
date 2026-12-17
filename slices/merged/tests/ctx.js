// one loaded copy of the built slice per test process (TEST mode: no DOM, no WebGL)
module.exports = require('./harness.js').load(process.env.SLICE || 'slice.js');
