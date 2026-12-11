const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');

const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

const errorHandler = (error, req, res, next) => {
  let statusCode = 500;
  let message = 'Something went wrong on our side. Please try again later.';
  let errors;

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Some of the information provided is not valid.';
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = 'The ID or value provided is not in a valid format.';
  } else if (error && error.code === 11000) {
    statusCode = 409;
    message = 'A record with that value already exists.';
  } else if (
    error instanceof jwt.JsonWebTokenError ||
    error instanceof jwt.TokenExpiredError
  ) {
    statusCode = 401;
    message = 'Your session is invalid or has expired. Please log in again.';
  }

  // Full details go to the server console only, never to the client
  if (process.env.NODE_ENV === 'development') {
    console.error(error.stack);
  }

  // Clean, user-friendly body: no stack trace, no file paths
  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && { errors }),
  });
};

module.exports = { notFound, errorHandler };