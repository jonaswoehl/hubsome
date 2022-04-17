/*
Inserts a piece of code into a target-block, e.g. from a particular view into the main layout
Usage:
  source: {{#insert "[blockname]"}}[code]{{/insert}}
  target: {{{insert.[blockname]}}}
*/

module.exports = function(target, block) {
  if (!this.insert) {
    this.insert = {};
  };
  this.insert[target] = block.fn(this);
  return null;
}
