  // Usage: {{#ifCondition invoice_status_data.id "===" 2}} ... {{else}} ... {{/ifCondition}}

module.exports = function(condition1, operator, condition2, options) {
    switch (operator) {
      case "==" :
        if (condition1 == condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case "===" :
        if (condition1 === condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case "!=" :
        if (condition1 != condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case "!==" :
        if (condition1 !== condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case "<" :
        if (condition1 < condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case "<=" :
        if (condition1 <= condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case ">" :
        if (condition1 > condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case ">=" :
        if (condition1 >= condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case "&&" :
        if (condition1 && condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      case "||" :
        if (condition1 || condition2) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        };
      default :
        return options.inverse(this);
    };
  };
