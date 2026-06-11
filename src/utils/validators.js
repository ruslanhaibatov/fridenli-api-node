'use strict';

const assert400 = (condition, message) => {
  if (condition) {
    const err = new Error(message);
    err.status = 400;
    err.name = 'Bad Request';
    throw err;
  }
};

const isPositiveNumber = (val) =>
  typeof val === 'number' && isFinite(val) && val > 0;

const isValidEmail = (val) =>
  typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);

const isValidPassword = (val) =>
  typeof val === 'string' &&
  val.length >= 8 &&
  /[A-Z]/.test(val) &&
  /[a-z]/.test(val) &&
  /[0-9]/.test(val);

module.exports = { assert400, isPositiveNumber, isValidEmail, isValidPassword };
