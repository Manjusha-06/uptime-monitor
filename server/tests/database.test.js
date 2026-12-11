const mongoose = require('mongoose');
const connectDB = require('../src/config/db');

describe('connectDB', () => {
  const originalMongoUri = process.env.MONGO_URI;

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalMongoUri === undefined) {
      delete process.env.MONGO_URI;
    } else {
      process.env.MONGO_URI = originalMongoUri;
    }
  });

  test('connects using MONGO_URI and reports success', async () => {
    process.env.MONGO_URI = 'mongodb://localhost/test';
    const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});

    await connectDB();

    expect(connect).toHaveBeenCalledWith('mongodb://localhost/test');
    expect(log).toHaveBeenCalledWith('MongoDB connected');
  });

  test('logs and exits when the connection fails', async () => {
    process.env.MONGO_URI = 'mongodb://localhost/test';
    const failure = new Error('connection refused');
    jest.spyOn(mongoose, 'connect').mockRejectedValue(failure);
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const exit = jest.spyOn(process, 'exit').mockImplementation(() => {});

    await expect(connectDB()).rejects.toThrow('connection refused');

    expect(error).toHaveBeenCalledWith(
      'MongoDB connection failed: connection refused'
    );
    expect(exit).toHaveBeenCalledWith(1);
  });

  test('logs and exits when MONGO_URI is missing', async () => {
    delete process.env.MONGO_URI;
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const exit = jest.spyOn(process, 'exit').mockImplementation(() => {});

    await expect(connectDB()).rejects.toThrow('MONGO_URI is not set');

    expect(error).toHaveBeenCalledWith(
      'MongoDB connection failed: MONGO_URI is not set'
    );
    expect(exit).toHaveBeenCalledWith(1);
  });
});
