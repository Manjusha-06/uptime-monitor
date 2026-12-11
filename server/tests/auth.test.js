process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-auth-tests';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const AppError = require('../src/utils/AppError');
const { errorHandler } = require('../src/middleware/errorHandler');
const app = require('../src/app');

describe('authentication API', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  test('registers users with a hashed password and omits the hash in response', async () => {
    jest.spyOn(User, 'findOne').mockResolvedValue(null);
    const passwordHash = await bcrypt.hash('correct-horse', 10);
    jest.spyOn(User, 'create').mockResolvedValue({
      _id: 'user-id',
      name: 'Test User',
      email: 'test@example.com',
      passwordHash,
      toObject() {
        return {
          _id: this._id,
          name: this.name,
          email: this.email,
          passwordHash: this.passwordHash,
        };
      },
    });

    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'TEST@example.com', password: 'correct-horse' });

    expect(response.status).toBe(201);
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'test@example.com' })
    );
    const savedHash = User.create.mock.calls[0][0].passwordHash;
    expect(savedHash).not.toBe('correct-horse');
    await expect(bcrypt.compare('correct-horse', savedHash)).resolves.toBe(true);
  });

  test('returns conflict for duplicate registration', async () => {
    jest.spyOn(User, 'findOne').mockResolvedValue({ _id: 'existing' });

    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'test@example.com', password: 'correct-horse' });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('Email already in use');
  });

  test('logs in with a token and returns the same generic error for a wrong password', async () => {
    const user = {
      _id: 'user-id',
      name: 'Test User',
      email: 'test@example.com',
      passwordHash: await bcrypt.hash('correct-horse', 10),
      toObject() {
        return {
          _id: this._id,
          name: this.name,
          email: this.email,
          passwordHash: this.passwordHash,
        };
      },
    };
    jest.spyOn(User, 'findOne').mockResolvedValue(user);

    const success = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'correct-horse' });
    expect(success.status).toBe(200);
    expect(success.body.user).not.toHaveProperty('passwordHash');
    expect(jwt.verify(success.body.token, process.env.JWT_SECRET)).toMatchObject({
      id: 'user-id',
    });

    const failure = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'incorrect-password' });
    expect(failure.status).toBe(401);
    expect(failure.body.message).toBe('Invalid email or password');
  });

  test('protects /me and accepts a valid token without exposing the hash', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);

    const user = {
      _id: 'user-id',
      name: 'Test User',
      email: 'test@example.com',
      select: jest.fn().mockResolvedValue({
        _id: 'user-id',
        name: 'Test User',
        email: 'test@example.com',
      }),
    };
    jest.spyOn(User, 'findById').mockReturnValue({
      select: jest.fn().mockResolvedValue(user),
    });
    const token = jwt.sign({ id: 'user-id' }, process.env.JWT_SECRET);

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  test('returns 401 for invalid tokens and users that no longer exist', async () => {
    const invalidToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid-token');
    expect(invalidToken.status).toBe(401);

    jest.spyOn(User, 'findById').mockReturnValue({
      select: jest.fn().mockResolvedValue(null),
    });
    const token = jwt.sign({ id: 'deleted-user' }, process.env.JWT_SECRET);
    const deletedUser = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(deletedUser.status).toBe(401);
  });

  test('returns structured validation errors and 404 for unknown paths', async () => {
    const invalid = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'bad', password: 'short' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toBe('Validation failed');
    expect(invalid.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'name' }),
        expect.objectContaining({ field: 'email' }),
        expect.objectContaining({ field: 'password' }),
      ])
    );

    const missing = await request(app).get('/not-a-route');
    expect(missing.status).toBe(404);
    expect(missing.body.message).toMatch(/Route not found/);
  });

  test('maps application, Mongoose, duplicate-key, JWT, and unknown errors', () => {
    const responseFor = (error) => {
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      };
      errorHandler(error, {}, res, jest.fn());
      return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
    };

    const appError = responseFor(new AppError('No access', 403));
    expect(appError.status).toBe(403);
    expect(appError.body).toEqual({ success: false, message: 'No access' });

    const mongooseError = responseFor(new mongoose.Error.ValidationError());
    expect(mongooseError.status).toBe(400);
    expect(mongooseError.body.success).toBe(false);

    const duplicate = new Error('duplicate');
    duplicate.code = 11000;
    const dup = responseFor(duplicate);
    expect(dup.status).toBe(409);
    expect(dup.body).toEqual({
      success: false,
      message: 'A record with that value already exists.',
    });

    const jwtError = responseFor(new jwt.JsonWebTokenError('bad token'));
    expect(jwtError.status).toBe(401);
    expect(jwtError.body).toEqual({
      success: false,
      message: 'Your session is invalid or has expired. Please log in again.',
    });

    const unknown = responseFor(new Error('private details'));
    expect(unknown.status).toBe(500);
    expect(unknown.body).toEqual({
      success: false,
      message: 'Something went wrong on our side. Please try again later.',
    });
    // Internal details must never reach the client
    expect(JSON.stringify(unknown.body)).not.toContain('private details');
  });

  test('fails app initialization with a clear message when JWT_SECRET is missing', () => {
    const secret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;

    try {
      expect(() => {
        jest.isolateModules(() => {
          require('../src/app');
        });
      }).toThrow('JWT_SECRET is required before starting the server');
    } finally {
      process.env.JWT_SECRET = secret;
    }
  });
});